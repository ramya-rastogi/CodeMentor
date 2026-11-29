using System.Text;
using System.Text.RegularExpressions;
using CodeMentor.Api.Common;
using CodeMentor.Api.Data;
using CodeMentor.Api.Dtos;
using CodeMentor.Api.Options;
using CodeMentor.Core.Engine;
using CodeMentor.Core.Execution;
using CodeMentor.Core.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CodeMentor.Api.Services;

public interface ISubmissionService
{
    Task<SubmissionDetailDto> CreateAsync(Guid studentId, SubmitCodeRequest request, CancellationToken ct);
    Task<PagedResult<SubmissionSummaryDto>> ListAsync(Guid studentId, int page, int pageSize, CancellationToken ct);
    Task<SubmissionDetailDto> GetAsync(Guid studentId, Guid submissionId, CancellationToken ct);
    Task DeleteAsync(Guid studentId, Guid submissionId, CancellationToken ct);
}

/// <summary>
/// OWNERSHIP RULE: every read/modify/delete filters on StudentId. A submission that belongs to someone
/// else is indistinguishable from one that does not exist (404), so ids cannot be probed.
/// </summary>
public sealed class SubmissionService(
    AppDbContext db, RuleEngine engine, ICodeExecutor executor, IOptions<SubmissionLimits> limits) : ISubmissionService
{
    private static readonly string[] SupportedLanguages = { "csharp" };
    private static readonly Regex TagPattern =
        new(@"^[\p{L}\p{N} .#+\-_/]{1,40}$", RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));

    private readonly SubmissionLimits _limits = limits.Value;

    public async Task<SubmissionDetailDto> CreateAsync(Guid studentId, SubmitCodeRequest request, CancellationToken ct)
    {
        var (language, source, sizeBytes, tags) = ValidateRequest(request);
        var context = new RuleContext(source, language, tags);

        if (engine.ApplicableRules(context).Count == 0)
            throw AppException.BadRequest("no_matching_rules",
                "None of the topic tags match an evaluation rule.",
                new Dictionary<string, string[]> { ["topicTags"] = new[] { $"Supported topics: {string.Join(", ", engine.SupportedTopics)}." } });

        var report = engine.Evaluate(context);
        var limitations = BuildLimitations(report, tags);

        // Seam for real execution. Today this is NotConfiguredCodeExecutor => NotExecuted, no TestResults written.
        var execution = await executor.RunAsync(new ExecutionRequest(source, Array.Empty<TestCase>()), ct);

        var submission = Mapping.ToSubmissionEntity(
            studentId, request.Title.Trim(), language, source, sizeBytes, tags, report, limitations, execution, DateTime.UtcNow);

        db.Submissions.Add(submission);
        await db.SaveChangesAsync(ct);
        return Mapping.ToDetail(submission);
    }

    public async Task<PagedResult<SubmissionSummaryDto>> ListAsync(Guid studentId, int page, int pageSize, CancellationToken ct)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.Submissions.AsNoTracking().Where(s => s.StudentId == studentId);
        var total = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(s => s.SubmittedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(s => new SubmissionSummaryDto(
                s.Id, s.Title, s.Language,
                s.Topics.OrderBy(t => t.Id).Select(t => t.Topic).ToList(),
                s.OverallScore, s.ExecutionStatus, s.SubmittedAtUtc))
            .ToListAsync(ct);

        return new PagedResult<SubmissionSummaryDto>(items, page, pageSize, total);
    }

    public async Task<SubmissionDetailDto> GetAsync(Guid studentId, Guid submissionId, CancellationToken ct)
    {
        var submission = await db.Submissions.AsNoTracking().AsSplitQuery()
            .Include(s => s.Topics)
            .Include(s => s.RuleResults).ThenInclude(r => r.Feedback)
            .Include(s => s.TestResults)
            .FirstOrDefaultAsync(s => s.Id == submissionId && s.StudentId == studentId, ct);

        return submission is null ? throw NotFound() : Mapping.ToDetail(submission);
    }

    public async Task DeleteAsync(Guid studentId, Guid submissionId, CancellationToken ct)
    {
        // Single statement scoped by owner; child rows are removed by ON DELETE CASCADE.
        var deleted = await db.Submissions
            .Where(s => s.Id == submissionId && s.StudentId == studentId)
            .ExecuteDeleteAsync(ct);

        if (deleted == 0) throw NotFound();
    }

    private (string Language, string Source, int SizeBytes, List<string> Tags) ValidateRequest(SubmitCodeRequest request)
    {
        var errors = new Dictionary<string, string[]>();

        var language = (request.Language ?? "").Trim().ToLowerInvariant();
        if (language is "c#" or "cs") language = "csharp";
        if (!SupportedLanguages.Contains(language))
            errors["language"] = new[] { $"Unsupported language. Supported: {string.Join(", ", SupportedLanguages)}." };

        var source = request.SourceCode ?? "";
        var sizeBytes = Encoding.UTF8.GetByteCount(source);
        if (string.IsNullOrWhiteSpace(source))
            errors["sourceCode"] = new[] { "Source code is required." };
        else if (sizeBytes > _limits.MaxSourceBytes)
            errors["sourceCode"] = new[] { $"Source code is {sizeBytes} bytes; the limit is {_limits.MaxSourceBytes} bytes." };

        var tags = NormalizeTags(request.TopicTags, errors);

        if (errors.Count > 0)
            throw AppException.BadRequest("validation_failed", "One or more fields are invalid.", errors);

        return (language, source, sizeBytes, tags);
    }

    private List<string> BuildLimitations(EvaluationReport report, IReadOnlyList<string> tags)
    {
        var limitations = report.Limitations.ToList();
        var unscored = tags.Where(t => !engine.Rules.Any(r => TopicNames.Equal(r.Topic, t))).ToList();
        if (unscored.Count > 0)
            limitations.Add($"Tags stored but not scored (no matching rule): {string.Join(", ", unscored)}.");
        return limitations;
    }

    private static AppException NotFound() => AppException.NotFound("submission_not_found", "Submission not found.");

    private List<string> NormalizeTags(List<string>? raw, Dictionary<string, string[]> errors)
    {
        var result = new List<string>();
        if (raw is null || raw.Count == 0)
        {
            errors["topicTags"] = new[] { "At least one topic tag is required." };
            return result;
        }
        if (raw.Count > _limits.MaxTopicTags)
        {
            errors["topicTags"] = new[] { $"At most {_limits.MaxTopicTags} topic tags are allowed." };
            return result;
        }

        foreach (var tag in raw.Select(t => (t ?? "").Trim()))
        {
            if (!TagPattern.IsMatch(tag))
            {
                errors["topicTags"] = new[] { "Each tag must be 1-40 characters: letters, digits, spaces and . # + - _ /" };
                return result;
            }

            // Canonicalise to the rule's topic name so analytics group consistently ("linq" -> "LINQ").
            var canonical = engine.Rules.FirstOrDefault(r => TopicNames.Equal(r.Topic, tag))?.Topic ?? tag;
            if (!result.Any(x => TopicNames.Equal(x, canonical))) result.Add(canonical);
        }
        return result;
    }
}

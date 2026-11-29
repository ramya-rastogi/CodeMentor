using CodeMentor.Api.Domain;
using CodeMentor.Api.Dtos;
using CodeMentor.Core.Execution;
using CodeMentor.Core.Models;

namespace CodeMentor.Api.Services;

internal static class Mapping
{
    public static Submission ToSubmissionEntity(
        Guid studentId,
        string title,
        string language,
        string sourceCode,
        int sourceSizeBytes,
        IReadOnlyList<string> tags,
        EvaluationReport report,
        IReadOnlyList<string> limitations,
        ExecutionOutcome execution,
        DateTime submittedAtUtc) => new()
    {
        Id = Guid.NewGuid(),
        StudentId = studentId,
        Title = title,
        Language = language,
        SourceCode = sourceCode,
        SourceSizeBytes = sourceSizeBytes,
        OverallScore = report.OverallScore,
        ScoringMethod = report.ScoringMethod,
        ExecutionStatus = execution.OverallStatus.ToString(),
        Limitations = string.Join("\n", limitations),
        SubmittedAtUtc = submittedAtUtc,
        Topics = tags.Select(t => new SubmissionTopic { Topic = t }).ToList(),
        RuleResults = report.Results.Select(r => new RuleResultEntity
        {
            RuleId = r.RuleId,
            Topic = r.Topic,
            Score = r.Score,
            Weight = r.Weight,
            Kind = r.Kind.ToString(),
            Summary = r.Summary,
            Errored = r.Errored,
            Feedback = r.Checks.Select(c => new FeedbackItem
            {
                CheckId = c.CheckId,
                Description = c.Description,
                Passed = c.Passed,
                PointsAwarded = c.PointsAwarded,
                MaxPoints = c.MaxPoints,
                Message = c.Feedback,
            }).ToList(),
        }).ToList(),
        TestResults = execution.Results
            .Where(r => r.Status != TestStatus.NotExecuted)
            .Select(r => new TestResultEntity { TestName = r.Name, Status = r.Status.ToString(), Message = r.Message, ExecutedAtUtc = submittedAtUtc })
            .ToList(),
    };

    public static SubmissionDetailDto ToDetail(Submission s) => new(
        s.Id, s.Title, s.Language,
        s.Topics.OrderBy(t => t.Id).Select(t => t.Topic).ToList(),
        s.OverallScore, s.ExecutionStatus, s.SubmittedAtUtc,
        s.SourceCode, s.ScoringMethod,
        s.Limitations.Split('\n', StringSplitOptions.RemoveEmptyEntries),
        s.RuleResults.OrderBy(r => r.Id).Select(r => new RuleResultDto(
            r.RuleId, r.Topic, r.Score, r.Weight, r.Kind, r.Summary, r.Errored,
            r.Feedback.OrderBy(f => f.Id)
                .Select(f => new CheckResultDto(f.CheckId, f.Description, f.Passed, f.PointsAwarded, f.MaxPoints, f.Message))
                .ToList())).ToList(),
        s.TestResults.OrderBy(t => t.Id).Select(t => new TestResultDto(t.TestName, t.Status, t.Message)).ToList());
}

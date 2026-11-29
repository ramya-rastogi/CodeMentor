using CodeMentor.Api.Data;
using CodeMentor.Core.Analytics;
using Microsoft.EntityFrameworkCore;

namespace CodeMentor.Api.Services;

public interface IAnalyticsService
{
    Task<DashboardAnalytics> GetDashboardAsync(Guid studentId, CancellationToken ct);
}

/// <summary>
/// Reads the student's persisted rows with LINQ-to-Entities (always scoped to ONE student), then
/// aggregates with LINQ in AnalyticsCalculator. No hardcoded or seeded numbers.
/// </summary>
public sealed class AnalyticsService(AppDbContext db) : IAnalyticsService
{
    public async Task<DashboardAnalytics> GetDashboardAsync(Guid studentId, CancellationToken ct)
    {
        var submissions = await db.Submissions.AsNoTracking()
            .Where(s => s.StudentId == studentId)
            .Select(s => new SubmissionPoint(s.Id, s.SubmittedAtUtc, s.OverallScore))
            .ToListAsync(ct);

        var attempts = await db.SubmissionTopics.AsNoTracking()
            .Where(t => t.Submission.StudentId == studentId)
            .Select(t => new TopicAttempt(t.SubmissionId, t.Submission.SubmittedAtUtc, t.Topic))
            .ToListAsync(ct);

        var scores = await db.RuleResults.AsNoTracking()
            .Where(r => r.Submission.StudentId == studentId && !r.Errored)
            .Select(r => new TopicScore(r.SubmissionId, r.Submission.SubmittedAtUtc, r.Topic, r.Score, !r.Summary.StartsWith("Not demonstrated:")))
            .ToListAsync(ct);

        return AnalyticsCalculator.Compute(submissions, attempts, scores);
    }
}

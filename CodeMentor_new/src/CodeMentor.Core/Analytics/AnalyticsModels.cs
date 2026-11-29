namespace CodeMentor.Core.Analytics;

// Flat, persistence-agnostic rows. The API projects EF queries (always filtered to ONE student)
// into these, then AnalyticsCalculator aggregates them with LINQ.

public sealed record SubmissionPoint(Guid SubmissionId, DateTime SubmittedAtUtc, double OverallScore);
public sealed record TopicAttempt(Guid SubmissionId, DateTime SubmittedAtUtc, string Topic);
public sealed record TopicScore(Guid SubmissionId, DateTime SubmittedAtUtc, string Topic, double Score, bool IsDemonstrated = true);

public sealed record TopicCount(string Topic, int Attempts);
public sealed record SkillScore(string Topic, double AverageScore, int Evaluations);

public enum TrendDirection { InsufficientData, Improving, Stable, Declining }

public sealed record TrendPoint(DateTime SubmittedAtUtc, double Score);

public sealed record ImprovementTrend(
    TrendDirection Direction,
    double SlopePerSubmission,
    double? FirstAverage,
    double? RecentAverage,
    IReadOnlyList<TrendPoint> Points);

public sealed record DashboardAnalytics(
    int TotalSubmissions,
    double? AverageScore,
    IReadOnlyList<TopicCount> MostAttemptedTopics,
    IReadOnlyList<SkillScore> WeakestSkills,
    ImprovementTrend Trend);

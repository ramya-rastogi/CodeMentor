namespace CodeMentor.Core.Analytics;

/// <summary>
/// LINQ aggregation over persisted submission/evaluation rows. Nothing here is hardcoded or
/// seeded: with no data it returns zero totals and a null average rather than invented numbers.
/// </summary>
public static class AnalyticsCalculator
{
    /// <summary>Minimum submissions before a trend direction is reported.</summary>
    public const int MinSubmissionsForTrend = 3;

    /// <summary>|slope| (score points per submission) above this is Improving/Declining; otherwise Stable.</summary>
    public const double TrendSlopeThreshold = 1.0;

    public static DashboardAnalytics Compute(
        IEnumerable<SubmissionPoint> submissions,
        IEnumerable<TopicAttempt> attempts,
        IEnumerable<TopicScore> topicScores,
        int topTopics = 5,
        int weakestCount = 3)
    {
        var ordered = submissions.OrderBy(s => s.SubmittedAtUtc).ThenBy(s => s.SubmissionId).ToList();

        double? average = ordered.Count == 0 ? null : Math.Round(ordered.Average(s => s.OverallScore), 2);

        // "Attempted" = number of distinct submissions tagged with the topic (case-insensitive).
        var mostAttempted = attempts
            .Where(a => !string.IsNullOrWhiteSpace(a.Topic))
            .GroupBy(a => a.Topic.Trim(), StringComparer.OrdinalIgnoreCase)
            .Select(g => new TopicCount(g.First().Topic.Trim(), g.Select(a => a.SubmissionId).Distinct().Count()))
            .OrderByDescending(t => t.Attempts)
            .ThenBy(t => t.Topic, StringComparer.OrdinalIgnoreCase)
            .Take(topTopics)
            .ToList();

        // "Weakest" = lowest average rule score per topic across evaluated (demonstrated) rules.
        var weakest = topicScores
            .Where(s => s.IsDemonstrated)
            .GroupBy(s => s.Topic.Trim(), StringComparer.OrdinalIgnoreCase)
            .Select(g => new SkillScore(g.First().Topic.Trim(), Math.Round(g.Average(s => s.Score), 2), g.Count()))
            .OrderBy(s => s.AverageScore)
            .ThenByDescending(s => s.Evaluations)
            .ThenBy(s => s.Topic, StringComparer.OrdinalIgnoreCase)
            .Take(weakestCount)
            .ToList();

        return new DashboardAnalytics(ordered.Count, average, mostAttempted, weakest, ComputeTrend(ordered));
    }

    /// <summary>
    /// Least-squares slope of overall score against submission order (oldest first).
    /// FirstAverage/RecentAverage compare the first and last min(3, n/2) submissions for display.
    /// </summary>
    public static ImprovementTrend ComputeTrend(IReadOnlyList<SubmissionPoint> orderedOldestFirst)
    {
        var points = orderedOldestFirst.Select(s => new TrendPoint(s.SubmittedAtUtc, s.OverallScore)).ToList();

        if (points.Count < MinSubmissionsForTrend)
            return new ImprovementTrend(TrendDirection.InsufficientData, 0, null, null, points);

        double meanX = (points.Count - 1) / 2.0;
        double meanY = points.Average(p => p.Score);
        double sxx = Enumerable.Range(0, points.Count).Sum(i => (i - meanX) * (i - meanX));
        double sxy = points.Select((p, i) => (i - meanX) * (p.Score - meanY)).Sum();
        double slope = Math.Round(sxy / sxx, 2);

        int window = Math.Min(3, points.Count / 2);
        double first = Math.Round(points.Take(window).Average(p => p.Score), 2);
        double recent = Math.Round(points.Skip(points.Count - window).Average(p => p.Score), 2);

        var direction = slope > TrendSlopeThreshold ? TrendDirection.Improving
                      : slope < -TrendSlopeThreshold ? TrendDirection.Declining
                      : TrendDirection.Stable;

        return new ImprovementTrend(direction, slope, first, recent, points);
    }
}

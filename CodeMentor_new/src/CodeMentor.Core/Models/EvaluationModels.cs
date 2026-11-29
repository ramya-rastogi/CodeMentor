using CodeMentor.Core.Rules;

namespace CodeMentor.Core.Models;

/// <summary>How a result was produced. Only StaticAnalysis is implemented today.</summary>
public enum EvaluationKind { StaticAnalysis = 0, TestExecution = 1 }

public sealed record RuleContext(string SourceCode, string Language, IReadOnlyCollection<string> TopicTags)
{
    /// <summary>Source with comments and string/char literal contents blanked (computed once).</summary>
    public CodeView View { get; } = new(SourceCode);

    public static RuleContext ForCode(string source, params string[] tags) => new(source, "csharp", tags);
}

public sealed record CheckOutcome(
    string CheckId, string Description, bool Passed, int PointsAwarded, int MaxPoints, string Feedback);

public sealed record RuleResult(
    string RuleId,
    string Topic,
    double Score,            // 0..100
    double Weight,
    EvaluationKind Kind,
    IReadOnlyList<CheckOutcome> Checks,
    string Summary,
    bool Errored = false);

public sealed record EvaluationReport(
    double OverallScore,
    string ScoringMethod,
    IReadOnlyList<RuleResult> Results,
    IReadOnlyList<string> Limitations);

public static class TopicNames
{
    /// <summary>"Exception Handling", "exception-handling" and "EXCEPTIONHANDLING" all normalise equal.</summary>
    public static string Normalize(string? value) =>
        new((value ?? string.Empty).Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant).ToArray());

    public static bool Equal(string? a, string? b) => Normalize(a) == Normalize(b);
}

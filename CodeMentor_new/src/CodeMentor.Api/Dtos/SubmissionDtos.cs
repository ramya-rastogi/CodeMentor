using System.ComponentModel.DataAnnotations;

namespace CodeMentor.Api.Dtos;

public sealed class SubmitCodeRequest
{
    [Required, StringLength(200, MinimumLength = 1)] public string Title { get; init; } = "";
    [Required, StringLength(20)] public string Language { get; init; } = "csharp";
    [Required] public string SourceCode { get; init; } = "";
    /// <summary>At least one topic tag. Tags matching a registered rule topic are scored; others are stored only.</summary>
    public List<string>? TopicTags { get; init; }
}

public sealed record CheckResultDto(string CheckId, string Description, bool Passed, int PointsAwarded, int MaxPoints, string Feedback);

public sealed record RuleResultDto(
    string RuleId, string Topic, double Score, double Weight, string Kind, string Summary, bool Errored,
    IReadOnlyList<CheckResultDto> Checks);

public sealed record TestResultDto(string Name, string Status, string? Message);

public sealed record SubmissionSummaryDto(
    Guid Id, string Title, string Language, IReadOnlyList<string> TopicTags,
    double OverallScore, string ExecutionStatus, DateTime SubmittedAtUtc);

public sealed record SubmissionDetailDto(
    Guid Id, string Title, string Language, IReadOnlyList<string> TopicTags,
    double OverallScore, string ExecutionStatus, DateTime SubmittedAtUtc,
    string SourceCode, string ScoringMethod, IReadOnlyList<string> Limitations,
    IReadOnlyList<RuleResultDto> RuleResults, IReadOnlyList<TestResultDto> TestResults);

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);

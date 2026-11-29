namespace CodeMentor.Api.Dtos;

public sealed record RuleInfoDto(string Id, string Topic, string Description, double Weight, string Kind);

public sealed record RulesCatalogDto(
    IReadOnlyList<RuleInfoDto> Rules,
    int MaxSourceBytes,
    int MaxTopicTags,
    IReadOnlyList<string> SupportedLanguages,
    string ScoringMethod,
    IReadOnlyList<string> Limitations);

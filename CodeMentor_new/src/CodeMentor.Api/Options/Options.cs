namespace CodeMentor.Api.Options;

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "CodeMentor.Api";
    public string Audience { get; set; } = "CodeMentor.Client";
    /// <summary>Signing key (>= 32 bytes). Provide via user-secrets or the Jwt__Key environment variable - never commit it.</summary>
    public string Key { get; set; } = "";
    public int ExpiryMinutes { get; set; } = 60;
}

public sealed class SubmissionLimits
{
    public int MaxSourceBytes { get; set; } = 50_000;
    public int MaxTopicTags { get; set; } = 10;
}

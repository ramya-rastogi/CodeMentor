namespace CodeMentor.Core.Rules;

/// <summary>Delegate used to express a single static check over sanitised code.</summary>
public delegate bool CodePredicate(CodeView code);

/// <summary>
/// One static check. If <see cref="AppliesWhen"/> is set and returns false the check is
/// skipped entirely (neither earns nor costs points) - used for anti-pattern checks so they
/// cannot hand out free points when the relevant construct is absent.
/// </summary>
public sealed record CodeCheck(
    string Id,
    string Description,
    int Points,
    CodePredicate Passes,
    string PassFeedback,
    string FailFeedback,
    CodePredicate? AppliesWhen = null,
    Func<CodeView, string>? FailFeedbackFor = null)
{
    /// <summary>Passes when the pattern IS found.</summary>
    public static CodeCheck Present(string id, string description, int points, string pattern, string pass, string fail) =>
        new(id, description, points, v => v.Has(pattern), pass, fail);

    /// <summary>Anti-pattern check: passes when the pattern is NOT found; only applies when appliesPattern matches.</summary>
    public static CodeCheck Absent(string id, string description, int points, string pattern, string appliesPattern, string pass, string fail) =>
        new(id, description, points, v => !v.Has(pattern), pass, fail, v => v.Has(appliesPattern));
}

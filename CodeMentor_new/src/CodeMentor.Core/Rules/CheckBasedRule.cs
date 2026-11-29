using CodeMentor.Core.Abstractions;
using CodeMentor.Core.Models;

namespace CodeMentor.Core.Rules;

/// <summary>
/// Convenience base for rules built from a list of <see cref="CodeCheck"/>s.
/// Rule score = 100 x points earned / points available over the checks that apply.
/// These are STATIC checks over source text - they never compile or run the code.
/// </summary>
public abstract class CheckBasedRule : IEvaluationRule
{
    public abstract string Id { get; }
    public abstract string Topic { get; }
    public abstract string Description { get; }
    public virtual double Weight => 1.0;
    protected abstract IReadOnlyList<CodeCheck> Checks { get; }

    public virtual bool AppliesTo(RuleContext context) =>
        context.TopicTags.Count == 0 || context.TopicTags.Any(t => TopicNames.Equal(t, Topic));

    public RuleResult Evaluate(RuleContext context)
    {
        var view = context.View;
        var outcomes = new List<CheckOutcome>();
        int earned = 0, available = 0;

        foreach (var check in Checks)
        {
            if (check.AppliesWhen is not null && !check.AppliesWhen(view)) continue;

            bool passed = check.Passes(view);
            int awarded = passed ? check.Points : 0;
            earned += awarded;
            available += check.Points;
            string feedback = passed
                ? check.PassFeedback
                : (check.FailFeedbackFor?.Invoke(view) ?? check.FailFeedback);
            outcomes.Add(new CheckOutcome(check.Id, check.Description, passed, awarded, check.Points, feedback));
        }

        double score = available == 0 ? 0 : Math.Round(100.0 * earned / available, 2);
        string summary = FormatSummary(earned, available, outcomes, view);
        return new RuleResult(Id, Topic, score, Weight, EvaluationKind.StaticAnalysis, outcomes, summary);
    }

    protected virtual string FormatSummary(int earned, int available, IReadOnlyList<CheckOutcome> outcomes, CodeView view) =>
        $"{earned}/{available} points; {outcomes.Count(o => o.Passed)} of {outcomes.Count} static checks passed.";

    protected IReadOnlyList<string> NotApplicableIds(IReadOnlyList<CheckOutcome> outcomes) =>
        Checks.Select(c => c.Id).Except(outcomes.Select(o => o.CheckId)).ToList();

    protected static string BuildSummary(
        string header,
        IEnumerable<string> demonstrated,
        IEnumerable<string>? notDemonstrated = null,
        IEnumerable<string>? notApplicable = null,
        IEnumerable<string>? deficiencies = null)
    {
        var parts = new List<string> { header };
        AddSection(parts, "Demonstrated", demonstrated);
        if (notDemonstrated is not null) AddSection(parts, "Not demonstrated", notDemonstrated);
        if (notApplicable is not null) AddSection(parts, "Not applicable", notApplicable);
        if (deficiencies is not null) AddSection(parts, "Deficiencies", deficiencies);
        return string.Join(" ", parts);
    }

    private static void AddSection(List<string> parts, string label, IEnumerable<string> ids)
    {
        var list = ids as IReadOnlyCollection<string> ?? ids.ToList();
        if (list.Count > 0) parts.Add($"{label}: {string.Join(", ", list)}.");
    }
}

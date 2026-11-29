using CodeMentor.Core.Models;

namespace CodeMentor.Core.Engine;

/// <summary>Delegate that turns rule results into the overall 0..100 score. Swap it to change scoring.</summary>
public delegate double ScoreAggregator(IReadOnlyList<RuleResult> results);

public static class ScoringPolicies
{
    public const string NotDemonstratedPrefix = "Not demonstrated:";

    public const string WeightedAverageDescription =
        "Rule score = 100 x points earned / points available over the static checks that apply to that rule. " +
        "Overall score = sum(rule score x rule weight) / sum(rule weight) over demonstrated rules that ran without error " +
        "(rules marked 'Not demonstrated' are excluded; if all selected rules are Not demonstrated, the numeric score defaults to 0 without implying poor proficiency), rounded to 2 decimals. " +
        "Static analysis only: the score reflects which language constructs appear in the source, not whether the program is correct.";

    public static bool IsNotDemonstrated(RuleResult result) =>
        !result.Errored &&
        result.Summary.StartsWith(NotDemonstratedPrefix, StringComparison.OrdinalIgnoreCase);

    public static double WeightedAverage(IReadOnlyList<RuleResult> results)
    {
        var evaluated = results.Where(r => !r.Errored && !IsNotDemonstrated(r)).ToList();
        double totalWeight = evaluated.Sum(r => r.Weight);
        if (evaluated.Count == 0 || totalWeight <= 0) return 0;
        return Math.Round(evaluated.Sum(r => r.Score * r.Weight) / totalWeight, 2);
    }
}

using CodeMentor.Core.Abstractions;
using CodeMentor.Core.Models;

namespace CodeMentor.Core.Engine;

/// <summary>
/// Runs independently registered rules and aggregates their results. The engine knows nothing
/// about individual rules; adding a rule means registering one more IEvaluationRule.
/// A rule that throws is isolated and reported as errored instead of failing the submission.
/// </summary>
public sealed class RuleEngine
{
    public static readonly IReadOnlyList<string> StandardLimitations = new[]
    {
        "Scores come from static text checks (pattern matching on source with comments and string contents ignored). The code was not compiled.",
        "No test cases were executed: no sandbox is configured, and student code is never run on the application server. A high score does not prove the code is correct.",
    };

    private readonly IReadOnlyList<IEvaluationRule> _rules;
    private readonly ScoreAggregator _aggregator;

    public RuleEngine(IEnumerable<IEvaluationRule> rules, ScoreAggregator? aggregator = null)
    {
        _rules = rules.OrderBy(r => r.Id, StringComparer.Ordinal).ToList();

        var dup = _rules.GroupBy(r => r.Id, StringComparer.OrdinalIgnoreCase).FirstOrDefault(g => g.Count() > 1);
        if (dup is not null) throw new ArgumentException($"Duplicate rule id '{dup.Key}'.", nameof(rules));

        var bad = _rules.FirstOrDefault(r => r.Weight <= 0 || double.IsNaN(r.Weight));
        if (bad is not null) throw new ArgumentException($"Rule '{bad.Id}' must have a weight greater than 0.", nameof(rules));

        _aggregator = aggregator ?? ScoringPolicies.WeightedAverage;
    }

    public IReadOnlyList<IEvaluationRule> Rules => _rules;

    public IReadOnlyList<string> SupportedTopics => _rules.Select(r => r.Topic).Distinct().ToList();

    public IReadOnlyList<IEvaluationRule> ApplicableRules(RuleContext context) =>
        _rules.Where(r => r.AppliesTo(context)).ToList();

    public EvaluationReport Evaluate(RuleContext context)
    {
        var results = new List<RuleResult>();

        foreach (var rule in ApplicableRules(context))
        {
            try
            {
                results.Add(rule.Evaluate(context));
            }
            catch (Exception ex) when (ex is not OutOfMemoryException)
            {
                results.Add(new RuleResult(rule.Id, rule.Topic, 0, rule.Weight, EvaluationKind.StaticAnalysis,
                    Array.Empty<CheckOutcome>(),
                    $"Rule could not be evaluated ({ex.GetType().Name}); excluded from the overall score.",
                    Errored: true));
            }
        }

        var limitations = StandardLimitations.ToList();
        var notDemonstrated = results.Where(ScoringPolicies.IsNotDemonstrated).Select(r => r.Topic).ToList();
        if (notDemonstrated.Count > 0)
        {
            bool anyDemonstrated = results.Any(r => !r.Errored && !ScoringPolicies.IsNotDemonstrated(r));
            limitations.Add(anyDemonstrated
                ? $"Excluded from overall score (not demonstrated in this snippet): {string.Join(", ", notDemonstrated)}."
                : $"None of the selected topics ({string.Join(", ", notDemonstrated)}) were demonstrated in this submission; overall numeric score defaults to 0 without implying poor proficiency.");
        }

        return new EvaluationReport(_aggregator(results), ScoringPolicies.WeightedAverageDescription, results, limitations);
    }
}

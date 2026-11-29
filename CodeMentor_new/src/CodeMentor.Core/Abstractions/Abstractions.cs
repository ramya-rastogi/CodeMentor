using CodeMentor.Core.Models;

namespace CodeMentor.Core.Abstractions;

/// <summary>
/// Generic evaluation unit: turns a context into a result. Contravariant in the context,
/// covariant in the result, so engines can be built for other domains (e.g. Java, SQL) later.
/// </summary>
public interface IRule<in TContext, out TResult>
{
    string Id { get; }
    TResult Evaluate(TContext context);
}

/// <summary>
/// A pluggable C# evaluation rule. Register a new implementation (DI or RuleDiscovery)
/// and the engine picks it up - no existing rule or engine code changes.
/// </summary>
public interface IEvaluationRule : IRule<RuleContext, RuleResult>
{
    /// <summary>Canonical topic name, e.g. "LINQ". Matched to student topic tags.</summary>
    string Topic { get; }
    string Description { get; }
    /// <summary>Relative weight in the overall score. Must be &gt; 0.</summary>
    double Weight { get; }
    /// <summary>Whether this rule should run for the given context (default: tag match).</summary>
    bool AppliesTo(RuleContext context);
}

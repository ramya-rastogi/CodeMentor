using CodeMentor.Core.Abstractions;
using CodeMentor.Core.Engine;
using CodeMentor.Core.Models;
using CodeMentor.Core.Rules;

namespace CodeMentor.Core.Tests;

/// <summary>A new rule added WITHOUT touching any existing rule or the engine.</summary>
public sealed class NamingRule : CheckBasedRule
{
    public override string Id => "naming";
    public override string Topic => "Naming";
    public override string Description => "PascalCase types.";
    protected override IReadOnlyList<CodeCheck> Checks { get; } = new[]
    {
        CodeCheck.Present("pascal-types", "Types use PascalCase", 1, @"\bclass\s+[A-Z]\w*", "ok", "lowercase type name"),
    };
}

public sealed class StubRule(string id, double score, double weight, bool throws = false, string summary = "stub") : IEvaluationRule
{
    public string Id => id;
    public string Topic => id;
    public string Description => "stub";
    public double Weight => weight;
    public bool AppliesTo(RuleContext context) => true;
    public RuleResult Evaluate(RuleContext context) =>
        throws ? throw new InvalidOperationException("boom")
               : new RuleResult(id, id, score, weight, EvaluationKind.StaticAnalysis, Array.Empty<CheckOutcome>(), summary);
}

public static class EngineTests
{
    private static RuleEngine BuiltIn() => new(RuleDiscovery.CreateRules(typeof(RuleEngine).Assembly));

    public static void All()
    {
        Console.WriteLine("Engine");

        T.Run("Discovery finds exactly the five built-in rules", () =>
        {
            var topics = BuiltIn().Rules.Select(r => r.Topic).OrderBy(x => x).ToArray();
            T.Eq("Async Programming|Collections|Exception Handling|LINQ|OOP", string.Join("|", topics), "topics");
        });
        T.Run("Tags select rules (case/format-insensitive)", () =>
        {
            var e = BuiltIn();
            var rep = e.Evaluate(new RuleContext(Samples.GoodLinq, "csharp", new[] { "linq", "exception-handling" }));
            T.Eq("exception-handling|linq", string.Join("|", rep.Results.Select(r => r.RuleId)), "rules run");
        });
        T.Run("No tags -> all rules run", () =>
            T.Eq(5, BuiltIn().Evaluate(RuleContext.ForCode(Samples.GoodLinq)).Results.Count, "rule count"));
        T.Run("Unknown tag -> no applicable rules", () =>
            T.Eq(0, BuiltIn().ApplicableRules(new RuleContext("x", "csharp", new[] { "Recursion" })).Count, "applicable"));
        T.Run("New rule plugs in without modifying existing rules", () =>
        {
            var e = new RuleEngine(RuleDiscovery.CreateRules(typeof(RuleEngine).Assembly).Append(new NamingRule()));
            var rep = e.Evaluate(RuleContext.ForCode(Samples.GoodOop));
            T.True(rep.Results.Any(r => r.RuleId == "naming"), "custom rule result missing");
            T.Eq(6, rep.Results.Count, "result count");
        });
        T.Run("Duplicate rule ids rejected", () =>
            T.Throws<ArgumentException>(() => new RuleEngine(new IEvaluationRule[] { new OopRule(), new OopRule() }), "duplicates"));
        T.Run("Non-positive weight rejected", () =>
            T.Throws<ArgumentException>(() => new RuleEngine(new IEvaluationRule[] { new StubRule("a", 50, 0) }), "weight"));
        T.Run("Scoring: weighted average (80*1 + 40*3)/4 = 50", () =>
        {
            var e = new RuleEngine(new IEvaluationRule[] { new StubRule("a", 80, 1), new StubRule("b", 40, 3) });
            T.Near(50, e.Evaluate(RuleContext.ForCode("x")).OverallScore, "overall");
        });
        T.Run("A throwing rule is isolated and excluded from the score", () =>
        {
            var e = new RuleEngine(new IEvaluationRule[] { new StubRule("a", 80, 1), new StubRule("bad", 0, 5, throws: true) });
            var rep = e.Evaluate(RuleContext.ForCode("x"));
            T.Near(80, rep.OverallScore, "overall");
            T.True(rep.Results.Single(r => r.RuleId == "bad").Errored, "bad rule should be marked errored");
        });
        T.Run("Custom ScoreAggregator delegate is honoured", () =>
        {
            var e = new RuleEngine(new IEvaluationRule[] { new StubRule("a", 80, 1), new StubRule("b", 40, 1) },
                results => results.Min(r => r.Score));
            T.Near(40, e.Evaluate(RuleContext.ForCode("x")).OverallScore, "overall");
        });
        T.Run("Report always states static-only limitation and no execution", () =>
        {
            var rep = BuiltIn().Evaluate(RuleContext.ForCode(Samples.GoodOop));
            T.True(rep.Limitations.Any(l => l.Contains("static", StringComparison.OrdinalIgnoreCase)), "static limitation missing");
            T.True(rep.Limitations.Any(l => l.Contains("No test cases were executed")), "execution limitation missing");
            T.True(rep.Results.All(r => r.Kind == EvaluationKind.StaticAnalysis), "no result may claim TestExecution");
        });
        T.Run("Executor seam reports NotExecuted (never claims a run)", () =>
        {
            var o = new Execution.NotConfiguredCodeExecutor()
                .RunAsync(new Execution.ExecutionRequest("x", new[] { new Execution.TestCase("t1", "", "") })).GetAwaiter().GetResult();
            T.True(o.OverallStatus == Execution.TestStatus.NotExecuted && o.Results.All(r => r.Status == Execution.TestStatus.NotExecuted), "must be NotExecuted");
        });

        // ---- Regression tests: OverallScore vs Not Demonstrated ----
        T.Run("Scoring: OOP 100 + Async Not Demonstrated 0 -> OverallScore 100", () =>
        {
            var rep = BuiltIn().Evaluate(new RuleContext(Samples.InterfaceOop, "csharp", new[] { "OOP", "Async Programming" }));
            var oop = rep.Results.Single(r => r.Topic == "OOP");
            var asyncRes = rep.Results.Single(r => r.Topic == "Async Programming");
            T.Near(100, oop.Score, "OOP score");
            T.Near(0, asyncRes.Score, "Async numeric score preserved");
            T.True(!asyncRes.Errored && asyncRes.Summary.StartsWith("Not demonstrated:"), "Async is Not demonstrated, not Errored");
            T.Near(100, rep.OverallScore, "OverallScore must exclude Not demonstrated Async");
            T.True(rep.Limitations.Any(l => l.Contains("Async Programming") && l.Contains("Excluded from overall score")), "limitations should explain exclusion");
        });

        T.Run("Scoring: two evaluated topics + one Not Demonstrated -> only evaluated topics contribute", () =>
        {
            var e = new RuleEngine(new IEvaluationRule[]
            {
                new StubRule("a", 80, 1),
                new StubRule("b", 40, 3),
                new StubRule("c", 0, 5, summary: "Not demonstrated: no constructs found."),
            });
            var rep = e.Evaluate(RuleContext.ForCode("x"));
            T.Near(50, rep.OverallScore, "(80*1 + 40*3)/4 = 50, ignoring Not demonstrated rule");
            T.True(!rep.Results.Single(r => r.RuleId == "c").Errored, "Not demonstrated must not be marked Errored");
        });

        T.Run("Scoring: all topics Not Demonstrated -> safe 0 without poor-proficiency claim", () =>
        {
            var rep = BuiltIn().Evaluate(new RuleContext(Samples.SyncPayroll, "csharp", new[] { "Async Programming" }));
            T.Near(0, rep.OverallScore, "safe numeric default 0");
            T.True(!rep.Results.Single().Errored, "Not demonstrated must not be marked Errored");
            T.True(rep.Limitations.Any(l => l.Contains("None of the selected topics") && l.Contains("without implying poor proficiency")),
                $"expected clear explanation in limitations: {string.Join(" | ", rep.Limitations)}");
        });

        T.Run("Scoring: genuinely evaluated topic with score 0 still contributes to OverallScore", () =>
        {
            var e = new RuleEngine(new IEvaluationRule[]
            {
                new StubRule("a", 100, 1, summary: "10/10 points; all checks passed."),
                new StubRule("b", 0, 1, summary: "0/10 points; 0 of 4 static checks passed."),
            });
            var rep = e.Evaluate(RuleContext.ForCode("x"));
            T.Near(50, rep.OverallScore, "(100 + 0)/2 = 50");
        });
    }
}

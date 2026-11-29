using CodeMentor.Core.Models;

namespace CodeMentor.Core.Rules;

public sealed class AsyncRule : CheckBasedRule
{
    private const string UsesTasks = @"\b(async|await|Task|ValueTask)\b|\w+Async\s*\(";
    private const string TaskCompositionPattern = @"\bTask\.(WhenAll|WhenAny|Run|Delay)\b|\bConfigureAwait\b";

    public override string Id => "async";
    public override string Topic => "Async Programming";
    public override string Description => "async/await, cancellation, Async naming and blocking anti-patterns (when asynchronous constructs are present).";

    protected override IReadOnlyList<CodeCheck> Checks { get; } = new[]
    {
        new CodeCheck("async-await", "Uses async and await together", 3,
            v => v.Has(@"\basync\b") && v.Has(@"\bawait\b"),
            "async/await is used.", "async and await were not both found in asynchronous code.",
            v => v.Has(UsesTasks)),

        new CodeCheck("async-naming", "Names Task-returning methods with an Async suffix", 1,
            v => v.Has(@"\b(Task|ValueTask)(<[^>]+>)?\s+\w+Async\s*\("),
            "Async naming convention followed.", "No Task-returning method with an 'Async' suffix found.",
            v => v.Has(UsesTasks)),

        new CodeCheck("cancellation", "Supports cancellation with CancellationToken", 2,
            v => v.Has(@"\bCancellationToken\b"),
            "CancellationToken is used.", "No CancellationToken found; long-running async work should accept a CancellationToken.",
            v => v.Has(UsesTasks)),

        new CodeCheck("task-composition", "Composes tasks (Task.WhenAll/WhenAny/Run/Delay) or uses ConfigureAwait", 1,
            v => v.Has(TaskCompositionPattern),
            "Task composition or ConfigureAwait found.", "No Task.WhenAll/WhenAny/Run/Delay or ConfigureAwait found.",
            v => v.Has(TaskCompositionPattern)),

        CodeCheck.Absent("no-blocking", "Does not block on tasks (.Result / .Wait())", 2,
            @"\.Result\b|\.Wait\s*\(\s*\)|\.GetAwaiter\s*\(\s*\)\s*\.GetResult\s*\(\s*\)|\bTask\.WaitAll\b", UsesTasks,
            "No blocking calls on tasks found.", "Blocking on a task (.Result/.Wait()) can deadlock; use await. (Heuristic: a property named Result also matches.)"),

        CodeCheck.Absent("no-async-void", "Avoids async void", 2,
            @"\basync\s+void\b", UsesTasks,
            "No async void methods.", "async void found; return Task instead (only event handlers should be async void)."),
    };

    protected override string FormatSummary(int earned, int available, IReadOnlyList<CheckOutcome> outcomes, CodeView view)
    {
        if (!view.Has(UsesTasks))
            return "Not demonstrated: 0/0 applicable checks; code appears synchronous (no async/await or Task constructs found). Synchronous programs do not require async/await, and no async deficiencies were detected.";

        var demonstrated = outcomes.Where(o => o.Passed).Select(o => o.CheckId).ToList();
        var deficiencies = outcomes.Where(o => !o.Passed).Select(o => o.CheckId).ToList();
        return BuildSummary(
            $"{earned}/{available} points; {demonstrated.Count} of {outcomes.Count} applicable async checks passed.",
            demonstrated,
            deficiencies: deficiencies);
    }
}

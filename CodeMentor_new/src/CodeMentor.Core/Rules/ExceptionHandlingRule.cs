using CodeMentor.Core.Models;

namespace CodeMentor.Core.Rules;

public sealed class ExceptionHandlingRule : CheckBasedRule
{
    private const string HasCatch = @"\bcatch\b";
    private const string CleanupPattern = @"\bfinally\s*\{|\busing\s*\(|\busing\s+(?:var|[\w.<>\[\]?]+)\s+\w+\s*=";
    private const string DisposablePattern =
        @"\b(StreamReader|StreamWriter|BinaryReader|BinaryWriter|FileStream|MemoryStream|BufferedStream|CryptoStream|SqlConnection|SqlCommand|SqlDataReader|HttpClient|WebClient|IDisposable|IAsyncDisposable|CancellationTokenSource|Timer|SemaphoreSlim|Mutex)\b|\bFile\.(Open|OpenRead|OpenWrite|Create)\b|\.Dispose(Async)?\s*\(";
    private const string CustomExceptionPattern = @"\bclass\s+\w+\s*:\s*(System\.)?\w*Exception\b";

    public override string Id => "exception-handling";
    public override string Topic => "Exception Handling";
    public override string Description => "try/catch, specific exception types, resource cleanup and division guards when applicable, meaningful throws and common anti-patterns.";

    protected override IReadOnlyList<CodeCheck> Checks { get; } = new[]
    {
        CodeCheck.Present("try-catch", "Uses try/catch", 3, @"\btry\s*\{[\s\S]*?\bcatch\b",
            "try/catch found.", "No try/catch block found."),

        CodeCheck.Present("specific-exception", "Catches a specific exception type", 2,
            @"\bcatch\s*\(\s*(?!(System\.)?Exception\b)[\w.]*Exception\b",
            "A specific exception type is caught.", "Only the general Exception (or nothing) is caught; catch the specific types you can handle."),

        new CodeCheck("cleanup", "Guarantees cleanup (finally or using) when disposable resources are used", 1,
            v => v.Has(CleanupPattern),
            "Cleanup is guaranteed via finally/using.",
            "Disposable resource detected without finally/using for deterministic cleanup.",
            v => v.Has(CleanupPattern) || v.Has(DisposablePattern)),

        CodeCheck.Present("meaningful-throw", "Throws a meaningful exception or guard check", 2,
            @"\bthrow\s+new\s+[\w.]*Exception\b|\bArgument(?:Null|OutOfRange)?Exception\.ThrowIf\w+\s*\(",
            "An exception is thrown with 'throw new' or guard helper.", "No 'throw new ...Exception' found; validate and signal errors explicitly."),

        new CodeCheck("custom-exception", "Defines a custom exception type when domain-specific exceptions are needed", 1,
            v => v.Has(CustomExceptionPattern),
            "A custom exception is defined.",
            "Optional: standard framework exceptions are usually sufficient unless domain-specific handling is needed.",
            v => v.Has(CustomExceptionPattern)),

        new CodeCheck("division-zero-guard", "Guards division against zero divisors", 1,
            v => string.IsNullOrEmpty(DivisionGuardAnalyzer.AnalyzeRisk(v)),
            "Division uses an evident zero guard or DivideByZeroException handler.",
            "Potential division-by-zero risk detected.",
            DivisionGuardAnalyzer.Applies,
            DivisionGuardAnalyzer.AnalyzeRisk),

        CodeCheck.Absent("no-empty-catch", "Does not swallow exceptions with an empty catch", 2,
            @"\bcatch\s*(\([^)]*\))?\s*(when\s*\([^)]*\)\s*)?\{\s*\}", HasCatch,
            "No empty catch blocks.", "Empty catch block swallows errors; log, handle or rethrow."),

        CodeCheck.Absent("no-throw-ex", "Rethrows with 'throw;' rather than 'throw ex;'", 1,
            @"\bcatch\s*\(\s*[\w.]+\s+(\w+)\s*\)[^{]*\{[\s\S]*?\bthrow\s+\1\s*;", HasCatch,
            "No 'throw ex;' rethrow found.", "'throw ex;' resets the stack trace; use 'throw;'."),
    };

    protected override string FormatSummary(int earned, int available, IReadOnlyList<CheckOutcome> outcomes, CodeView view) =>
        BuildSummary(
            $"{earned}/{available} points (Exception Handling assessment).",
            outcomes.Where(o => o.Passed).Select(o => o.CheckId),
            notApplicable: NotApplicableIds(outcomes),
            deficiencies: outcomes.Where(o => !o.Passed).Select(o => o.CheckId));
}

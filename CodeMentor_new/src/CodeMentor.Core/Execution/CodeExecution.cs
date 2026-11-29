namespace CodeMentor.Core.Execution;

// Boundary for REAL code execution / test-case evaluation.
// SECURITY: student code must never run in the API process. A real implementation must call an
// isolated sandbox (separate container/VM with no network, CPU/memory/time limits) and only
// return results through this interface. Until one exists, NotConfiguredCodeExecutor is used and
// every submission is honestly reported as "NotExecuted".

public enum TestStatus { NotExecuted, Passed, Failed, Error, Timeout }

public sealed record TestCase(string Name, string Input, string ExpectedOutput);

public sealed record TestCaseResult(string Name, TestStatus Status, string? Message);

public sealed record ExecutionRequest(string SourceCode, IReadOnlyList<TestCase> TestCases);

public sealed record ExecutionOutcome(TestStatus OverallStatus, IReadOnlyList<TestCaseResult> Results, string Note);

public interface ICodeExecutor
{
    Task<ExecutionOutcome> RunAsync(ExecutionRequest request, CancellationToken cancellationToken = default);
}

public sealed class NotConfiguredCodeExecutor : ICodeExecutor
{
    public Task<ExecutionOutcome> RunAsync(ExecutionRequest request, CancellationToken cancellationToken = default) =>
        Task.FromResult(new ExecutionOutcome(
            TestStatus.NotExecuted,
            request.TestCases.Select(t => new TestCaseResult(t.Name, TestStatus.NotExecuted, "No sandbox configured.")).ToList(),
            "Code execution is not configured; only static analysis was performed."));
}

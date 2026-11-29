namespace CodeMentor.Api.Domain;

public class Student
{
    public Guid Id { get; set; }
    public string Email { get; set; } = "";            // stored lower-cased; unique
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";     // PBKDF2 (see Core.Security)
    public DateTime CreatedAtUtc { get; set; }
    public List<Submission> Submissions { get; set; } = new();
}

public class Submission
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }                // ownership key - every query filters on this
    public Student Student { get; set; } = null!;
    public string Title { get; set; } = "";
    public string Language { get; set; } = "csharp";
    public string SourceCode { get; set; } = "";
    public int SourceSizeBytes { get; set; }
    public double OverallScore { get; set; }           // 0..100
    public string ScoringMethod { get; set; } = "";
    public string ExecutionStatus { get; set; } = "NotExecuted";
    public string Limitations { get; set; } = "";      // newline-separated
    public DateTime SubmittedAtUtc { get; set; }
    public List<SubmissionTopic> Topics { get; set; } = new();
    public List<RuleResultEntity> RuleResults { get; set; } = new();
    public List<TestResultEntity> TestResults { get; set; } = new();
}

/// <summary>A topic tag the student attached to a submission.</summary>
public class SubmissionTopic
{
    public int Id { get; set; }
    public Guid SubmissionId { get; set; }
    public Submission Submission { get; set; } = null!;
    public string Topic { get; set; } = "";
}

/// <summary>Result of one rule for one submission.</summary>
public class RuleResultEntity
{
    public int Id { get; set; }
    public Guid SubmissionId { get; set; }
    public Submission Submission { get; set; } = null!;
    public string RuleId { get; set; } = "";
    public string Topic { get; set; } = "";
    public double Score { get; set; }
    public double Weight { get; set; }
    public string Kind { get; set; } = "StaticAnalysis";
    public string Summary { get; set; } = "";
    public bool Errored { get; set; }                  // excluded from analytics when true
    public List<FeedbackItem> Feedback { get; set; } = new();
}

/// <summary>Per-check feedback produced by a rule.</summary>
public class FeedbackItem
{
    public int Id { get; set; }
    public int RuleResultId { get; set; }
    public RuleResultEntity RuleResult { get; set; } = null!;
    public string CheckId { get; set; } = "";
    public string Description { get; set; } = "";
    public bool Passed { get; set; }
    public int PointsAwarded { get; set; }
    public int MaxPoints { get; set; }
    public string Message { get; set; } = "";
}

/// <summary>Real test-case execution results. Stays empty until a sandboxed ICodeExecutor is implemented.</summary>
public class TestResultEntity
{
    public int Id { get; set; }
    public Guid SubmissionId { get; set; }
    public Submission Submission { get; set; } = null!;
    public string TestName { get; set; } = "";
    public string Status { get; set; } = "";
    public string? Message { get; set; }
    public DateTime ExecutedAtUtc { get; set; }
}

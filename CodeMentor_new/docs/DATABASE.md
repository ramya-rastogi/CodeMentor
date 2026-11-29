# Database schema (SQL Server, EF Core code-first)

Source of truth: `src/CodeMentor.Api/Domain/Entities.cs` + `Data/AppDbContext.cs`. Initial migration: `src/CodeMentor.Api/Migrations/20261126055014_InitialCreate.cs` (applied to `(localdb)\MSSQLLocalDB`).
All `DateTime` columns are UTC (a value converter marks them `Kind=Utc` when read).

| Table | Columns (type) | Keys / indexes |
|-------|----------------|----------------|
| **Students** | Id (guid) PK · Email (nvarchar 256, lower-cased) · DisplayName (100) · PasswordHash (256, PBKDF2 `v1.iter.salt.hash`) · CreatedAtUtc | **Unique** IX Email |
| **Submissions** | Id (guid) PK · StudentId FK→Students · Title (200) · **Language** (20) · SourceCode (max) · SourceSizeBytes · OverallScore (float 0–100) · ScoringMethod (max) · ExecutionStatus (30, e.g. NotExecuted) · Limitations (max, `\n`-separated) · SubmittedAtUtc | IX (StudentId, SubmittedAtUtc); FK cascade |
| **SubmissionTopics** (tags) | Id PK · SubmissionId FK · Topic (64) | IX Topic; FK cascade |
| **RuleResults** | Id PK · SubmissionId FK · RuleId (64) · Topic (64) · Score · Weight · Kind (30) · Summary (500) · Errored (bit) | IX Topic; FK cascade |
| **FeedbackItems** | Id PK · RuleResultId FK · CheckId (64) · Description (300) · Passed · PointsAwarded · MaxPoints · Message (500) | FK cascade |
| **TestResults** | Id PK · SubmissionId FK · TestName (200) · Status (30) · Message (1000) · ExecutedAtUtc | FK cascade. **Empty until a sandboxed executor exists.** |

Cascade: Students → Submissions → {SubmissionTopics, RuleResults → FeedbackItems, TestResults}. No multiple cascade paths.
Ownership: `Submissions.StudentId` is the only ownership key; every query filters on it (id comes from the JWT `sub`, never from request input).
Analytics source tables: Submissions (total/avg/trend), SubmissionTopics (most attempted), RuleResults where `Errored = 0` (weakest skills).

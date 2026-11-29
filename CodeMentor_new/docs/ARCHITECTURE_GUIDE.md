# CodeMentor AI — Architecture & Learning Guide

> **Audience:** Developers learning .NET 10, ASP.NET Core, Entity Framework Core, SQL Server, Angular 22, and TypeScript.  
> **Honest Scope:** CodeMentor evaluates submitted C# snippets using **static source-text analysis** only. Student code is **never** compiled or executed on the server (`ExecutionStatus = "NotExecuted"`).

---

## High-Level System Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (Angular 22 · http://localhost:5173)"]
    UI["Feature Pages (Dashboard, Submit, Result, History, Skills, Analytics, Profile)"]
    Guards["authGuard / guestGuard"]
    Services["AuthService / RulesService / SubmissionsService / AnalyticsService"]
    Interceptors["loadingInterceptor -> authInterceptor -> errorInterceptor"]
    ApiClient["ApiClient (unwrap ApiEnvelope)"]
    UI --> Services --> ApiClient --> Interceptors
    Guards -.-> UI
  end

  subgraph API["ASP.NET Core Web API (.NET 10 · http://localhost:5080)"]
    MW["ExceptionHandlingMiddleware + CORS + RateLimiter + JWT Auth"]
    Ctrl["Controllers (Auth, Rules, Submissions, Analytics)"]
    Svc["Services (AuthService, SubmissionService, AnalyticsService, CurrentUser)"]
    EF["AppDbContext (EF Core 10)"]
    MW --> Ctrl --> Svc --> EF
  end

  subgraph Core["CodeMentor.Core (Zero-Dependency Domain Library)"]
    RE["RuleEngine + RuleDiscovery + ScoringPolicies"]
    Rules["5 CheckBasedRules + CodeView/CodeSanitizer"]
    Exec["ICodeExecutor (NotConfiguredCodeExecutor)"]
    Calc["AnalyticsCalculator (LINQ)"]
    Hash["Pbkdf2PasswordHasher"]
    RE --> Rules
  end

  DB[("SQL Server LocalDB\n(CodeMentor DB)")]

  Interceptors -- "HTTP JSON + Bearer JWT" --> MW
  Svc --> RE
  Svc --> Exec
  Svc --> Calc
  Svc --> Hash
  EF -- "T-SQL / EF Core" --> DB
```

---

## 13-Step Walkthrough: How Everything Works

### 1. What happens when the application starts
- **Backend (`src/CodeMentor.Api/Program.cs`):**
  1. Loads configuration from `appsettings.json`, `appsettings.Development.json`, User Secrets (`codementor-api-dev`), and environment variables.
  2. Fails fast if `Jwt:Key` (< 32 UTF-8 bytes) or `ConnectionStrings:Default` is missing.
  3. Registers `AppDbContext` (SQL Server with retry-on-failure), auto-discovers all `IEvaluationRule` types via `RuleDiscovery.FindRuleTypes`, registers `RuleEngine`, `NotConfiguredCodeExecutor`, `Pbkdf2PasswordHasher`, and scoped services.
  4. Configures JWT Bearer auth, a `FallbackPolicy` requiring authentication unless `[AllowAnonymous]` is set, `"auth"` rate limiting (10 req/min/IP), CORS (`http://localhost:5173`), and Swagger.
  5. In Development (`Database:MigrateOnStartup = true`), runs `Database.MigrateAsync()` so LocalDB is always synced with `AppDbContextModelSnapshot`.
- **Frontend (`frontend/src/main.ts`, `app.config.ts`, `app.ts`):**
  1. `bootstrapApplication(App, appConfig)` mounts `<cm-root>` inside `frontend/src/index.html`.
  2. `App` injects `PageTitleService` so browser titles and topbar breadcrumbs update on navigation.
  3. `AuthService` restores any non-expired session from `sessionStorage['codementor.session']` and schedules an automatic logout timer.
  4. `app.routes.ts` checks `authGuard` / `guestGuard` and lazy-loads `AuthLayout` or `ShellLayout`.

### 2. How Angular communicates with ASP.NET Core
1. Feature components call domain services (`AuthService`, `RulesService`, `SubmissionsService`, `AnalyticsService`).
2. Those services delegate to `ApiClient` (`frontend/src/app/core/services/api-client.ts`), which prefixes `API_BASE_URL` (`http://localhost:5080`).
3. Every request flows through three functional interceptors (`frontend/src/app/core/interceptors/`):
   - `loadingInterceptor`: increments `LoadingService` to show the top progress bar.
   - `authInterceptor`: attaches `Authorization: Bearer <jwt>` only to requests targeting `API_BASE_URL`.
   - `errorInterceptor`: turns any `HttpErrorResponse` into a typed `ApiProblem`, and clears the session on `401` for protected routes.
4. Every backend JSON body uses `ApiResponse<T>` (`{ success, data, error }`); `unwrap<T>()` extracts `data` or throws `ApiProblem`.

### 3. How a student registers and logs in
- **Register (`POST /api/auth/register`):**
  1. `Register` (`frontend/src/app/features/auth/register.ts`) validates `displayName`, `email`, `password` (10+ non-whitespace chars), and `confirmPassword`.
  2. `AuthController.Register` calls `AuthService.RegisterAsync` (`src/CodeMentor.Api/Services/AuthService.cs`), which normalizes the email, hashes the password via `Pbkdf2PasswordHasher.Hash`, inserts `Student`, and returns `201 Created` with `AuthResponse`.
- **Login (`POST /api/auth/login`):**
  1. `AuthController.Login` calls `AuthService.LoginAsync`.
  2. Looks up the student by normalized email and **always** executes `hasher.Verify(password, student?.PasswordHash ?? hasher.DummyHash)` so response timing never leaks whether an email is registered.
  3. Returns `AuthResponse { token, expiresAtUtc, student }`; Angular's `AuthService` stores it in `sessionStorage` and navigates to `/dashboard`.

### 4. How JWT authentication works
1. `JwtTokenService.Create` (`src/CodeMentor.Api/Services/TokenService.cs`) signs an `HS256` token containing `sub` (`student.Id`), `email`, `jti`, and `name`.
2. On protected endpoints, ASP.NET Core validates signature, issuer, audience, and expiry with `MapInboundClaims = false` (preserving `"sub"`).
3. `CurrentUser.StudentId` (`src/CodeMentor.Api/Services/CurrentUser.cs`) reads `"sub"` strictly from the validated `HttpContext.User` claims — never from client input.
4. Missing or invalid tokens return an enveloped `401 unauthorized` JSON response via `JwtBearerEvents.OnChallenge`.

### 5. How a student submits C# code
1. `Submit` (`frontend/src/app/features/submit/submit.ts`) loads `RulesService.catalog()` (`GET /api/rules`) so topic tags, `maxSourceBytes` (`50,000`), and `maxTopicTags` (`10`) come directly from the API.
2. Live `computed()` signals track line count, UTF-8 byte length (`utf8ByteLength`), and budget percentage.
3. On submit, `SubmissionsService.create` posts `{ title, language: "csharp", sourceCode, topicTags }` to `POST /api/submissions`.

### 6. How the backend receives the submission
1. Kestrel enforces a `256 KB` hard body cap (`MaxRequestBodySize`).
2. `SubmissionsController.Create` reads `user.StudentId` and delegates to `SubmissionService.CreateAsync` (`src/CodeMentor.Api/Services/SubmissionService.cs`).
3. `SubmissionService` normalizes `language` (`c#`/`cs` → `csharp`), checks non-empty source and UTF-8 byte size, validates and canonicalizes `topicTags` (`"linq"` → `"LINQ"`), and verifies at least one rule matches (`400 no_matching_rules` otherwise).

### 7. How the rule engine analyzes the code
```mermaid
sequenceDiagram
  autonumber
  participant API as SubmissionService
  participant RE as RuleEngine
  participant CV as CodeView / CodeSanitizer
  participant Rule as CheckBasedRule
  participant Exec as NotConfiguredCodeExecutor

  API->>RE: Evaluate(RuleContext)
  Note over CV: CodeSanitizer.Strip blanks comments & string/char literals once
  RE->>RE: ApplicableRules(context) filters by TopicTags
  loop Each matching IEvaluationRule
    RE->>Rule: Evaluate(context)
    Rule->>CV: Run CodeCheck predicates (250ms regex timeout)
    Rule-->>RE: RuleResult(Score, Checks, Summary)
  end
  RE->>RE: ScoreAggregator(results) -> OverallScore
  RE-->>API: EvaluationReport
  API->>Exec: RunAsync(ExecutionRequest)
  Exec-->>API: ExecutionOutcome(NotExecuted)
```

1. `RuleContext.View` runs `CodeSanitizer.Strip` once so comments and string/char contents never earn points.
2. `RuleEngine.Evaluate` (`src/CodeMentor.Core/Engine/RuleEngine.cs`) runs all matching rules, catching any unexpected exception per rule (`Errored = true`) so one faulty rule cannot fail a submission.
3. Each `CheckBasedRule` skips checks whose `AppliesWhen` predicate returns `false`, then evaluates `Passes(view)` for applicable checks.

### 8. How scoring works
- **Per-rule score (`CheckBasedRule.Evaluate`):** `Math.Round(100.0 * earned / available, 2)` across applicable checks (`0` if `available == 0`).
- **Overall score (`ScoringPolicies.WeightedAverage`):** Weighted average of `RuleResult.Score` across rules that ran without error **and** are not marked `"Not demonstrated:"`. If all selected rules are `"Not demonstrated:"`, `OverallScore` defaults to `0` and an explanatory note is added to `Limitations`.

### 9. How feedback is generated
- Each `CodeCheck` defines `PassFeedback`, `FailFeedback`, and an optional dynamic `FailFeedbackFor(CodeView)` callback (e.g., stateless class notes in `OopRule`, division-by-zero diagnostics in `ExceptionHandlingRule`).
- Each rule's `FormatSummary` summarizes `Demonstrated`, `Not demonstrated`, `Not applicable`, and `Deficiencies`.
- Static-analysis limitations and any unscored topic tags are stored in `Submission.Limitations`.

### 10. How Entity Framework saves data into SQL Server
1. `SubmissionService` builds one object graph (`Submission` → `Topics`, `RuleResults` → `Feedback`, `TestResults`).
2. `db.Submissions.Add(submission)` + `await db.SaveChangesAsync(ct)` commits all rows inside one EF Core unit-of-work transaction.
3. `Mapping.ToDetail(submission)` converts the saved graph into `SubmissionDetailDto` (DTOs only; entities are never serialized directly).

### 11. How submission history is retrieved
- **List (`GET /api/submissions?page=1&pageSize=20`):** `SubmissionService.ListAsync` uses `AsNoTracking()`, filters `s.StudentId == studentId`, orders newest first, and projects directly to `SubmissionSummaryDto` (skipping `SourceCode` and feedback rows).
- **Detail (`GET /api/submissions/{id}`):** `SubmissionService.GetAsync` uses `AsNoTracking().AsSplitQuery()` with `.Include(...)` and filters `s.Id == submissionId && s.StudentId == studentId`, throwing `404 submission_not_found` if absent or owned by another student.

### 12. How analytics are calculated
1. `AnalyticsService.GetDashboardAsync` (`src/CodeMentor.Api/Services/AnalyticsService.cs`) runs 3 student-scoped EF queries returning flat records (`SubmissionPoint`, `TopicAttempt`, `TopicScore`).
2. `AnalyticsCalculator.Compute` (`src/CodeMentor.Core/Analytics/AnalyticsCalculator.cs`) computes in pure LINQ: total submissions, average score (`null` if empty), top 5 attempted topics, 3 lowest average demonstrated rule scores, and least-squares trend slope (`InsufficientData` when `< 3` submissions).

### 13. How Angular displays the response
- `Loadable<T>` updates reactive signals (`status`, `data`, `error`).
- Components compute view models (`SubmissionResult` groups checks into `passed`, `needs-improvement`, `not-demonstrated`; `Dashboard` and `Analytics` render `CountUp`, `TrendChart`, `ActivityChart`, and `BarList`; `SkillTracker` drives the Three.js `constellation-scene`).

---

## Database Relationships (`CodeMentor` SQL Server DB)

```mermaid
erDiagram
  Students ||--o{ Submissions : "owns (Cascade)"
  Submissions ||--o{ SubmissionTopics : "tagged with (Cascade)"
  Submissions ||--o{ RuleResults : "evaluated by (Cascade)"
  Submissions ||--o{ TestResults : "executed tests (Cascade)"
  RuleResults ||--o{ FeedbackItems : "check outcomes (Cascade)"
```

All `DateTime` columns are stored in UTC and tagged `DateTimeKind.Utc` on read via `UtcDateTimeConverter` in `AppDbContext`.

---

## Concepts to Study for HCL Training (Mapped to This Repo)

1. **Interfaces, Abstract Classes, Records & Generic Variance:** `IRule<in, out>` (`Abstractions.cs`), `CheckBasedRule.cs`, `EvaluationModels.cs`
2. **Delegates & Lambdas:** `CodePredicate` (`CodeCheck.cs`), `ScoreAggregator` (`ScoringPolicies.cs`)
3. **Reflection & Plugin Discovery:** `RuleDiscovery.cs`
4. **LINQ-to-Objects vs. LINQ-to-Entities:** `AnalyticsCalculator.cs` vs. `AnalyticsService.cs` / `SubmissionService.cs`
5. **ASP.NET Core DI, Options & Middleware:** `Program.cs`, `Options.cs`, `ExceptionHandlingMiddleware.cs`
6. **EF Core Code-First & Migrations:** `Entities.cs`, `AppDbContext.cs`, `Migrations/`
7. **PBKDF2 Hashing & JWT Ownership Security:** `Pbkdf2PasswordHasher.cs`, `TokenService.cs`, `CurrentUser.cs`
8. **Angular 22 Standalone Components, Signals & Zoneless Architecture:** `auth.service.ts`, `loadable.ts`, `dashboard.ts`, `submit.ts`
9. **RxJS, Functional Interceptors & Route Guards:** `api-client.ts`, `unwrap.ts`, `auth.interceptor.ts`, `error.interceptor.ts`, `auth.guards.ts`
10. **Reactive Forms & Custom Validators:** `register.ts`, `submit.ts`, `forms.ts`
11. **Automated Testing (.NET + Jasmine/Karma):** `tests/CodeMentor.Core.Tests/*.cs`, `core.spec.ts`, `utils.spec.ts`, `features/*.spec.ts`

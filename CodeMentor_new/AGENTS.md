# AGENTS.md — CodeMentor AI (shared source of truth)

> **Every coding agent (Claude, Google Antigravity, Copilot, …) must read this file first.**
> `CLAUDE.md` only points here. If anything conflicts, **AGENTS.md wins**.
> Last updated: 2026-11-29 · Phase 4 (Codebase simplification, architecture guide & modularization) complete (see *Phase log*).

## 0. Agent protocol (read before editing)

1. **Do not overwrite verified code.** Files in §6 are built *and* tested. Extend them by adding new files/rules; change them only with a failing test that justifies it, and keep `tests/CodeMentor.Core.Tests` green.
2. **Do not mark anything ✅ until it is built, run and tested.** Put the evidence (command + result) in the checklist.
3. Work incrementally. After each module: build → fix → test the API → verify DB rows → update docs → record gaps in §8.
4. At the end of every phase, update §5 (checklist), §7 (unverified code), §8 (issues/tasks) and §9 (phase log) so the next agent needs nothing else.
5. Never execute student code in the API process. Never claim a keyword/regex check proves correctness.
6. Secrets stay out of source (user-secrets / env vars). `appsettings*.json` hold no keys or connection strings.

## 1. What this is

HCL Hackathon project (3–4 h budget). Students submit **C#** code via a REST API; a **pluggable rule engine** evaluates it per topic (OOP, Collections, LINQ, Exception Handling, Async Programming); results and feedback are stored in **SQL Server**; a **LINQ-based dashboard** shows each student's progress. Separate **Angular** frontend in `frontend/` (Phase 2; replaced the original React plan to match the HCL .NET Full Stack curriculum).

Stack: ASP.NET Core controllers (.NET 10 / `net10.0` / C# 14) · EF Core 10.0.15 (SQL Server LocalDB `MSSQLLocalDB`) · JWT bearer (`10.0.15`) · Swagger · **Angular 22** (standalone, zoneless, signals + RxJS, Reactive Forms, Bootstrap 5 CSS, Jasmine/Karma).

## 2. Mandatory requirements (from the hackathon brief)

| ID | Requirement |
|----|-------------|
| R1 | REST API for C# code submissions with input validation and code-size limits |
| R2 | SQL Server persistence: submissions, programming language, topic tags, test results, feedback |
| R3 | Genuinely pluggable rule engine using classes, records, generics, interfaces, delegates |
| R4 | LINQ analytics: most attempted topics, average score, weak areas, improvement trend (+ total submissions) |
| R5 | Secure student-specific access: no viewing/modifying another student's submissions |

Standards: DTOs (never entities) · async/await · server-side validation · PBKDF2/JWT · ownership checks · centralized exceptions + consistent envelope · Swagger · **EF migrations** · config/secrets outside source · CORS · DI + separation of concerns.
Rule engine: common interface, independent registration, add rules without editing others, structured results, documented scoring, results+feedback stored in SQL Server, static checks clearly distinguished from execution/tests.
Frontend: separate app, API contracts first (`docs/API.md`), JWT handling, loading/success/empty/error states, **all dashboard data from backend APIs**, no seeded fake analytics in the final demo.
Priority order: 1 DB+backend · 2 auth+ownership · 3 submission API · 4 rule engine · 5 result persistence · 6 LINQ analytics · 7 Angular UI · 8 polish/optional AI. **Do not sacrifice 1–7 for 8.**

## 3. Architecture

```
src/CodeMentor.Core/        NO NuGet dependencies — compiled & tested
  Abstractions/             IRule<in TContext,out TResult>, IEvaluationRule
  Models/                   RuleContext, RuleResult, CheckOutcome, EvaluationReport (records), TopicNames
  Rules/                    CodeView + CodeSanitizer, CodeCheck (+ CodePredicate delegate), CheckBasedRule,
                            DivisionGuardAnalyzer, OopRule, CollectionsRule, LinqRule, ExceptionHandlingRule, AsyncRule
  Engine/                   RuleEngine, ScoringPolicies (ScoreAggregator delegate), RuleDiscovery
  Execution/                ICodeExecutor seam + NotConfiguredCodeExecutor (honest "NotExecuted")
  Analytics/                AnalyticsCalculator (LINQ) + records
  Security/                 Pbkdf2PasswordHasher
src/CodeMentor.Api/         ASP.NET Core — see §7 for verification status
  Controllers/ Services/ Data/ Domain/ Dtos/ Common/ Extensions/ Options/ Program.cs
tests/CodeMentor.Core.Tests/  dependency-free console runner (74 tests)
frontend/                   Angular 22 app (see frontend/README.md) — core/ shared/ layouts/ features/
scripts/smoke-test.mjs      end-to-end API check incl. ownership + analytics (needs running API + SQL Server)
scripts/contract-check.mjs  verifies a RUNNING API's response shapes match frontend/src/app/core/models/api.models.ts
docs/API.md  docs/DATABASE.md  docs/FRONTEND_API_INTEGRATION.md  docs/ARCHITECTURE_GUIDE.md  docs/screenshots/
```

Flow: `POST /api/submissions` → validate (size/language/tags) → `RuleEngine.Evaluate` (rules selected by topic tags) → `ICodeExecutor` (currently NotConfigured) → persist Submission + Topics + RuleResults + FeedbackItems (+ TestResults when an executor exists) → DTO.
Analytics: EF LINQ projects **one student's** rows → `AnalyticsCalculator.Compute` (LINQ) → dashboard.

### Adding a rule (no existing code changes)
Create a class deriving `CheckBasedRule` (or implementing `IEvaluationRule`) anywhere in Core or Api with a public parameterless constructor. `RuleDiscovery` registers it at startup; it appears in `GET /api/rules` and in scoring. Topic tags are matched to `Topic` via `TopicNames.Normalize` (case/punctuation-insensitive). See `NamingRule` in `tests/.../EngineTests.cs`.

## 4. Scoring mechanism and what is (not) being claimed

* Each rule = weighted list of **static checks** (regex over source with comments and string/char contents removed; 250 ms regex timeout).
* **Rule score** = `100 × points earned ÷ points available` over checks that *apply*. Anti-pattern checks (e.g. empty catch, `.Result`, `Count() > 0`) only apply when the relevant construct is present, so absence never earns free points.
* **Overall score** = `Σ(rule score × weight) ÷ Σ(weight)` over rules that ran without error (default weight 1.0), rounded to 2 dp. Swappable via the `ScoreAggregator` delegate.
* Only rules matching the submission's topic tags run (no tags in Core ⇒ all rules; the API requires ≥ 1 tag).
* **This is static analysis. The code is not compiled and no test cases are executed.** Every result carries `Kind = StaticAnalysis`, every report lists these limitations, and `executionStatus` is `NotExecuted`. Real execution requires an isolated sandbox behind `ICodeExecutor` (not built).

## 5. Requirement-to-implementation checklist

Legend: ✅ built + tested · 🟡 written, **not yet compiled/run** in a full environment · ⬜ not started

| ID | Item | Status | Where | Evidence / gap |
|----|------|:-----:|-------|----------------|
| R1 | Submission API with validation + size limits | ✅ | `SubmissionsController`, `SubmissionService.CreateAsync`, `SubmitCodeRequest`, Kestrel 256 KB cap, `Submissions:MaxSourceBytes` | `dotnet build CodeMentor.sln` (0 warnings, 0 errors); `node scripts/smoke-test.mjs` (32/32 PASS); live browser submit verified. |
| R2 | SQL Server persistence | ✅ | `Domain/Entities.cs`, `Data/AppDbContext.cs`, `Migrations/20261126055014_InitialCreate.cs`, `docs/DATABASE.md` | Verified against `(localdb)\MSSQLLocalDB` (`CodeMentor` DB): 6 domain tables + `__EFMigrationsHistory`, 5 CASCADE FKs, indexes verified; `dotnet ef migrations has-pending-model-changes` clean. |
| R3 | Pluggable rule engine (classes, records, generics, interfaces, delegates) | ✅ | `src/CodeMentor.Core` | 74 Core tests pass; mutation-checked. Generics: `IRule<in,out>`; delegates: `CodePredicate`, `ScoreAggregator`; records: models/analytics; custom rule plugs in w/o edits (tested). |
| R3a | Initial rules: OOP, Collections, LINQ, Exception Handling, Async | ✅ | `Core/Rules/*Rule.cs` | Good/poor/anti-pattern/comment-immunity tests. |
| R3b | Rule results + feedback stored in SQL Server | ✅ | `RuleResults`, `FeedbackItems` tables; `SubmissionService` | Verified in LocalDB (`RuleResults`, `FeedbackItems` rows created and returned via API + browser). |
| R3c | Static vs execution clearly distinguished | ✅ | `EvaluationKind`, `Limitations`, `ICodeExecutor`/`NotConfiguredCodeExecutor` | Tested in Core, smoke test, and browser UI (`TestResults` stays empty, `ExecutionStatus = NotExecuted`). Real execution ⬜. |
| R4 | LINQ analytics (total, most attempted, avg, weakest, trend) | ✅ | `Core/Analytics/AnalyticsCalculator.cs`; `Services/AnalyticsService.cs` | Calculator: 10 tests; EF queries + API verified via `smoke-test.mjs`, `contract-check.mjs`, and live Angular UI. |
| R5 | Student-specific access | ✅ | `ICurrentUser` (JWT `sub`), every query in `SubmissionService`/`AnalyticsService` filters `StudentId`; foreign id ⇒ 404 | `smoke-test.mjs` cross-user read/delete/list/dashboard checks PASS; browser cross-user URL check confirmed 404 not-found UI. |
| B | Password hashing | ✅ | `Pbkdf2PasswordHasher` (PBKDF2-SHA256, 600k iters, salt, constant-time) | 4 tests + live register/login verified. |
| B | JWT auth, fallback-authorize policy, enveloped 401/403/429 | ✅ | `Program.cs`, `TokenService.cs` | Built and verified via `smoke-test.mjs`, `contract-check.mjs`, and live browser flows. |
| B | DTOs, async, server-side validation, central exception handling, envelope | ✅ | `Dtos/`, `Common/` | Built and verified via `smoke-test.mjs` and `contract-check.mjs` (10/10). |
| B | Swagger/OpenAPI with Bearer | ✅ | `Program.cs` | `/swagger/v1/swagger.json` returned HTTP 200 on .NET 10 API. |
| B | EF migrations | ✅ | `src/CodeMentor.Api/Migrations/20261126055014_InitialCreate.cs` | Matches `AppDbContext` and LocalDB `__EFMigrationsHistory` (`10.0.15`). |
| B | Config/secrets outside source | ✅ | `appsettings*.json` empty; `Program.cs` supports `Jwt:Key`/`Jwt:SecretKey` and `ConnectionStrings:Default`/`DefaultConnection` via User Secrets / env | Verified via `dotnet user-secrets list` (`Jwt:Key`, `ConnectionStrings:Default`). |
| B | CORS | ✅ | `Program.cs` (`Cors:AllowedOrigins`, default `http://localhost:5173`) | Verified live Angular (`http://localhost:4200` via `Cors__AllowedOrigins__1`) -> API (`http://localhost:5080`) browser flow. |
| E | Angular frontend: login/register, dashboard, submit, results, history, skill tracker, analytics; loading/success/empty/error states; JWT via interceptor; guards; reactive forms | ✅ | `frontend/` | ✅ prod build (`ng build`) & 68/68 Jasmine specs (`npm run test:ci`) · ✅ `contract-check.mjs` (10/10) vs real .NET 10 API · ✅ 8-step live browser E2E against real .NET 10 API + LocalDB. |
| E1 | Frontend never trusts route guards for security | ✅ | `core/guards`, API ownership (404 for foreign ids) | Verified against real .NET 10 API in browser: student B opening A's URL receives "Submission not found". |
| E2 | Frontend states static-analysis limitation | ✅ | `StaticNotice`, "Code not executed", "No test cases were run" | Verified against real .NET 10 API in browser. |
| H8 | Optional AI feedback | ⬜ | — | Only after everything above works. |
| G | Handoff docs (AGENTS/CLAUDE/README/API/DB/status/issues) | ✅ | this repo | Keep updated each phase. |

## 6. Verified implementations — DO NOT OVERWRITE (built and tested)

Everything under `src/CodeMentor.Core/**` and `tests/CodeMentor.Core.Tests/**`.
Check with: `dotnet run --project tests/CodeMentor.Core.Tests` → expect `74 passed, 0 failed`.
Mutation check performed: disabling the sanitizer or ignoring weights makes tests fail (3 failures), so the suite is not vacuous.

**Frontend (Phase 2):** `frontend/src/app/core/**` (services, interceptors, guards, utils) and their specs are tested. Run `cd frontend && npm run test:ci` → expect 68 SUCCESS. Do not change `core/models/api.models.ts` without updating `docs/FRONTEND_API_INTEGRATION.md` and running `scripts/contract-check.mjs`. The skills-derivation rules in `core/utils/skills.ts` encode what the API does and does not return — read the comment at the top before touching it.

## 7. Unverified code — none remaining for core/API/migration/contract

All backend projects (`CodeMentor.Core`, `CodeMentor.Api`, `CodeMentor.Core.Tests`) compile cleanly on `.NET 10` (`net10.0`, C# 14) with 0 warnings and 0 errors, EF Core `10.0.15` migrations match `(localdb)\MSSQLLocalDB` (`CodeMentor`), `smoke-test.mjs` (32/32) and `contract-check.mjs` (10/10) pass, and live Angular-to-API browser flows passed.

## 8. Known issues & pending tasks (priority order)

**Environment / Tooling:**
* **T1.** The host machine's global Node.js is `v22.17.0`, whereas Angular CLI 22.3.0 requires `>=v22.22.3` (`^22.22.3 || ^24.15.0 || >=26.0.0`). Upgrade system Node.js to `v22.22.3+` or `v24.15.0+` to run `npm run build` / `npm start` / `npm run test:ci` directly without a temporary Node toolchain.
* **T2.** Port `5173` may be occupied if another local dev server is running; if serving Angular on `4200`, pass `Cors__AllowedOrigins__1=http://localhost:4200`.

**Frontend (Phase 2):**
* **F1.** ~~Run `node scripts/contract-check.mjs` and the Angular app against the real .NET 10 API~~ — done in Phase 3 (`contract-check.mjs` 10/10 + 8-step live browser E2E passed).
* **F2.** **Backend change G1 awaits owner approval** (see `docs/FRONTEND_API_INTEGRATION.md` §4): add additive `skillBreakdown` (all evaluated topics) to `DashboardAnalytics`. Until approved, the UI shows averages only for the 3 weakest topics and says so. After approval: update `core/utils/skills.ts`, remove the "partial data" note, add tests.
* **F3.** Initial bundle is ~545 kB raw / ~108 kB transferred (Bootstrap full CSS ≈ 230 kB raw); the production budget warning is raised to 650 kB. Could be trimmed with a custom Bootstrap build.
* **F4.** Karma is deprecated in Angular 22 (still supported). Migrate to Vitest when convenient; specs use Jasmine-compatible APIs.
* **F5.** Not done: per-topic trend (G2), profile page, password reset, dark mode, Playwright/Cypress e2e in the repo.
* **F6.** Accessibility was designed for (labels, aria-live toasts, focus styles, reduced-motion) but not audited with a screen reader / axe.
* **F7.** Tokens live in `sessionStorage` (XSS-readable, like any browser storage). Hardening option: backend-issued HttpOnly cookie + CSRF protection (a backend change).

**Backend:**

1. ~~**Build + fix the API**~~ — done in Phase 3 on `.NET 10` (`net10.0` / C# 14 / EF Core `10.0.15`, 0 warnings, 0 errors).
2. ~~**Initial EF migration**~~ — synced `20261126055014_InitialCreate` and verified tables/FKs/cascades in `(localdb)\MSSQLLocalDB`.
3. ~~**Run `scripts/smoke-test.mjs`**~~ — 32/32 passed in Phase 3.
4. ~~Frontend~~ — done in Phase 2 and verified end-to-end against real .NET 10 API in Phase 3.
5. Static checks are **regex heuristics**, not a syntax tree: e.g. `.Result` matches any member named `Result`; interpolated-string holes containing quotes confuse the sanitizer. Upgrade path: Roslyn (`Microsoft.CodeAnalysis.CSharp`) for AST-based checks.
6. **Real execution/test cases** not implemented (`TestResults` table exists but stays empty). Needs an isolated sandbox service behind `ICodeExecutor` — never in-process.
7. Register returns 409 for existing emails (account enumeration). Acceptable for a hackathon; mention in demo if asked.
8. Rate limiter is in-memory per instance (10 auth requests/min/IP). Running the smoke test repeatedly within a minute can hit it.
9. No refresh tokens; JWT lifetime 60 min.
10. Only C# is accepted (`language` must resolve to `csharp`); the schema stores the language to allow more later.
11. Optional: demo seeding script that submits real code through the API (do **not** insert fake analytics rows).

## 9. Phase log

* **Phase 4 (2026-11-29)** — Codebase simplification, architecture & learning phase (zero contract/schema/scoring/visual changes): synced stale docs and added `docs/ARCHITECTURE_GUIDE.md`; extracted `DivisionGuardAnalyzer.cs` from `ExceptionHandlingRule.cs`, shared `CodeView` regex helpers and `CheckBasedRule.BuildSummary`; extracted `Extensions/ServiceCollectionExtensions.cs` from `Program.cs`, split `Dtos/*.cs`, and simplified `SubmissionService.CreateAsync` + `Mapping`; split `styles.scss` into 6 `styles/_*.scss` partials; extracted `analytics-bars.ts`, `studentInitials()`, `createWebGLRenderer()`, split `ui.services.ts`, `shared/{charts,states,overlays}` barrels, and co-located feature `*.spec.ts` files. Verified: `dotnet build` 0 warnings/0 errors, `74/74` Core tests, `32/32` smoke checks, `10/10` contract checks, `68/68` Jasmine specs, `ng build` clean.
* **Phase 3 (2026-11-27)** — Upgraded `CodeMentor_new` backend to `.NET 10` (`net10.0`, C# 14), EF Core `10.0.15`, JwtBearer `10.0.15`, added `ConnectionStrings:DefaultConnection` and `Jwt:SecretKey` fallbacks in `Program.cs` (fixing CS8604), restored verified `20261126055014_InitialCreate` migration matching `(localdb)\MSSQLLocalDB`. Verified: 0-warning build, 41/41 Core tests, 32/32 smoke checks, 10/10 Angular contract checks, Swagger 200, `ng build` + 57/57 Jasmine specs (via Node `v22.22.3`), and 8-step live Angular-to-API browser E2E with LocalDB persistence verification.
* **Phase 2 (2026-11-27)** — Angular 22 frontend (`frontend/`): API integration doc with gap analysis, design system (navy sidebar/indigo accent), 8 screens, interceptors/guards/auth, 57 Jasmine specs, browser verification vs contract harness (23/23), `scripts/contract-check.mjs`, screenshots in `docs/screenshots/`. No backend files were changed. Defects found and fixed during verification: topic order, "strongest topic" logic that was too conservative, blank trend badge on unexpected enum values (the contract check exposed a harness serialisation drift).
* **Phase 1 (2026-11-16)** — Core library (rule engine, 5 rules, scoring, analytics, PBKDF2), 41 tests (+ mutation check), API layer written (auth, submissions, analytics, rules catalog, middleware, EF model), docs, smoke-test script. API not compiled with real packages (see §7). Frontend and migrations not started.

## 10. Commands
```bash
cd frontend && npm install && npm start        # http://localhost:5173 (API CORS already allows it)
cd frontend && npm run test:ci                 # Jasmine/Karma, headless
cd frontend && npm run build
node scripts/contract-check.mjs                # API shapes vs Angular models (API must be running)
```

```bash
dotnet run --project tests/CodeMentor.Core.Tests           # Core tests (no NuGet needed)
dotnet build CodeMentor.sln                                 # full build (needs NuGet)
dotnet run --project src/CodeMentor.Api                     # http://localhost:5080  (Swagger at /swagger in Development)
node scripts/smoke-test.mjs                                 # E2E against a running API
```

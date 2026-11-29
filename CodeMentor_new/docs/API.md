# API contract (v1)

Base URL (dev): `http://localhost:5080`. JSON, camelCase. Auth: `Authorization: Bearer <token>`.
Everything requires a token **except** `/health`, `/api/rules`, `/api/auth/*`.

## Envelope (every response)
```json
{ "success": true,  "data": { }, "error": null }
{ "success": false, "data": null, "error": { "code": "validation_failed", "message": "…", "details": { "field": ["msg"] } } }
```
Error codes: `validation_failed` (400) · `no_matching_rules` (400) · `bad_request` (400/413) · `unauthorized` (401) · `invalid_credentials` (401) · `forbidden` (403) · `submission_not_found` (404) · `email_taken` (409) · `rate_limited` (429) · `server_error` (500, includes trace reference).
A submission owned by someone else returns **404** (same as non-existent).

## Auth
`POST /api/auth/register` `{ email, password (10–128), displayName (1–100) }` → **201**
`POST /api/auth/login` `{ email, password }` → **200**
```json
{ "token": "…", "expiresAtUtc": "2026-11-16T10:00:00Z", "student": { "id": "guid", "email": "…", "displayName": "…" } }
```
Auth endpoints are rate-limited (10/min/IP).

## Rules catalog (public) — `GET /api/rules`
```json
{ "rules": [ { "id": "linq", "topic": "LINQ", "description": "…", "weight": 1.0, "kind": "StaticAnalysis" } ],
  "maxSourceBytes": 50000, "maxTopicTags": 10, "supportedLanguages": ["csharp"],
  "scoringMethod": "…", "limitations": ["…"] }
```
Use it to render the topic picker and limits; do not hardcode them in the UI.

## Submissions (auth)
`POST /api/submissions` → **201** (`Location` header → GET by id)
```json
{ "title": "LINQ practice", "language": "csharp", "sourceCode": "…", "topicTags": ["LINQ", "OOP"] }
```
Rules: `title` 1–200 · `language` must resolve to `csharp` (`c#`, `cs` accepted) · `sourceCode` non-empty and ≤ `maxSourceBytes` (UTF-8 bytes) · 1–10 tags, each 1–40 chars of letters/digits/space/`.#+-_/`. Tags matching a rule topic (case/punctuation-insensitive) are canonicalised (`linq` → `LINQ`) and scored; other tags are stored but not scored (noted in `limitations`). If **no** tag matches a rule → 400 `no_matching_rules`.

`GET /api/submissions?page=1&pageSize=20` (pageSize 1–100, newest first) → `PagedResult<SubmissionSummary>`
`GET /api/submissions/{id}` → `SubmissionDetail`
`DELETE /api/submissions/{id}` → `{ "success": true, "data": null }`

```ts
SubmissionSummary { id, title, language, topicTags: string[], overallScore: number /*0-100*/,
                    executionStatus: "NotExecuted", submittedAtUtc }
SubmissionDetail  = SubmissionSummary & { sourceCode, scoringMethod, limitations: string[],
                    ruleResults: RuleResult[], testResults: TestResult[] /* empty until a sandbox exists */ }
RuleResult  { ruleId, topic, score /*0-100*/, weight, kind: "StaticAnalysis", summary, errored, checks: Check[] }
Check       { checkId, description, passed, pointsAwarded, maxPoints, feedback }
TestResult  { name, status, message }
PagedResult<T> { items: T[], page, pageSize, totalCount }
```
**UI requirement:** always show `limitations` / a “static analysis — code was not run” notice next to scores.

## Analytics (auth) — `GET /api/analytics/dashboard`
Computed with LINQ from the caller's stored data only.
```ts
{ totalSubmissions: number,
  averageScore: number | null,                       // null when there are no submissions
  mostAttemptedTopics: { topic, attempts }[],        // top 5, distinct submissions per tag
  weakestSkills: { topic, averageScore, evaluations }[],   // 3 lowest avg rule scores
  trend: { direction: "InsufficientData"|"Improving"|"Stable"|"Declining",
           slopePerSubmission: number,               // least-squares slope of overall score vs submission order
           firstAverage: number|null, recentAverage: number|null,
           points: { submittedAtUtc, score }[] } }   // oldest → newest
```
Trend needs ≥ 3 submissions; |slope| > 1.0 point/submission ⇒ Improving/Declining, otherwise Stable.

## Health — `GET /health` → `{ "status": "ok" }`

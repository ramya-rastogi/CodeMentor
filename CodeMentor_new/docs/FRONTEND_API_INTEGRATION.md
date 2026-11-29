# Frontend ⇄ API integration (Angular)

**Sources inspected:** `src/CodeMentor.Api/Controllers/*.cs`, `Dtos/Dtos.cs`, `Common/*`, `Program.cs`, `src/CodeMentor.Core/Analytics/*`, `docs/API.md`.
**Verified against a live API?** Only against a contract harness that uses the real DTO types and the real Core engine (see §5). Your repo was migrated to .NET 10 after this code was written, so **run `node scripts/contract-check.mjs` against your running API** — it fails loudly on any field that differs.
Base URL (dev): `http://localhost:5080` → `frontend/src/environments/*.ts`.

## 1. Endpoint map

All responses use the envelope `{ success, data, error }`. Auth = `Authorization: Bearer <jwt>`.

| Feature | Endpoint | Method | Request DTO | Response DTO (`data`) | Auth |
|---|---|---|---|---|---|
| Register | `/api/auth/register` | POST | `RegisterRequest { email, password (10–128), displayName (1–100) }` | `AuthResponse { token, expiresAtUtc, student { id, email, displayName } }` (201) | none (rate-limited 10/min/IP) |
| Login | `/api/auth/login` | POST | `LoginRequest { email, password }` | `AuthResponse` (200) | none (rate-limited) |
| Current student | — *(no endpoint)* | — | — | `student` comes from the login/register response and is kept with the session | — |
| Rules catalog | `/api/rules` | GET | — | `RulesCatalogDto { rules[{id,topic,description,weight,kind}], maxSourceBytes, maxTopicTags, supportedLanguages[], scoringMethod, limitations[] }` | none |
| Create submission | `/api/submissions` | POST | `SubmitCodeRequest { title (1–200), language, sourceCode, topicTags[] }` | `SubmissionDetailDto` (201) | required |
| List submissions | `/api/submissions?page=&pageSize=` | GET | query: `page` ≥1, `pageSize` 1–100 | `PagedResult<SubmissionSummaryDto> { items[], page, pageSize, totalCount }` | required |
| Submission detail | `/api/submissions/{id}` | GET | — | `SubmissionDetailDto` (404 if not yours) | required |
| Delete submission | `/api/submissions/{id}` | DELETE | — | `data: null`, `success: true` (404 if not yours) | required |
| Analytics | `/api/analytics/dashboard` | GET | — | `DashboardAnalytics` | required |
| Health | `/health` | GET | — | `{ status }` (not enveloped; unused by the UI) | none |

```
SubmissionSummaryDto { id, title, language, topicTags[], overallScore, executionStatus, submittedAtUtc }
SubmissionDetailDto  = SubmissionSummaryDto + { sourceCode, scoringMethod, limitations[], ruleResults[], testResults[] }
RuleResultDto { ruleId, topic, score, weight, kind, summary, errored, checks[] }
CheckResultDto { checkId, description, passed, pointsAwarded, maxPoints, feedback }
TestResultDto { name, status, message|null }                      // always [] today (no code execution)
DashboardAnalytics { totalSubmissions, averageScore|null, mostAttemptedTopics[{topic,attempts}] (top 5),
                     weakestSkills[{topic,averageScore,evaluations}] (3 LOWEST),
                     trend { direction: "InsufficientData|Improving|Stable|Declining", slopePerSubmission,
                             firstAverage|null, recentAverage|null, points[{submittedAtUtc,score}] } }
```
TypeScript mirrors: `frontend/src/app/core/models/api.models.ts`.

**Errors** (`error { code, message, details? }`): `validation_failed` 400 (field keys: PascalCase from DataAnnotations e.g. `Email`, camelCase from the service e.g. `sourceCode` — the app matches case-insensitively), `no_matching_rules` 400, `bad_request` 400/413, `unauthorized` 401, `invalid_credentials` 401, `forbidden` 403, `submission_not_found` 404, `email_taken` 409, `rate_limited` 429, `server_error` 500.

## 2. How the frontend uses it

| Concern | Implementation |
|---|---|
| Base URL | `API_BASE_URL` token ← `environment.apiBaseUrl` (no secrets in the bundle) |
| JWT | `AuthService` keeps `{token, expiresAtUtc, student}` in **sessionStorage** (survives refresh, ends with the tab — suits shared lab PCs; no refresh-token flow exists). Expiry timer + expiry check; password is never stored |
| Attach token | `authInterceptor` — only for requests to the API origin |
| Errors | `errorInterceptor` → `ApiProblem` (status, code, message, details). 401 on a protected call ⇒ clear session, `/login?reason=expired&returnUrl=…`. 401 from `/api/auth/*` is left to the form |
| Loading | `loadingInterceptor` → top progress bar; pages use skeletons + button spinners |
| Guards | `authGuard`, `guestGuard` are **UX only**; every API call is authorised by the backend (JWT + `StudentId` ownership; another student's id returns 404) |
| Limits | Size limit (UTF-8 **bytes**), topic list, max topics come from `GET /api/rules`, not hardcoded |
| Honesty | Every score view shows the static-analysis notice; `executionStatus` shown as "Code not executed"; "Test cases" says none were run |

## 3. Provided by the backend vs derived in the browser

| Shown | Source |
|---|---|
| Total submissions, average score, most-attempted, weakest topics, trend direction/slope/points, all scores, per-check feedback | **Backend** (labelled "analytics api" in the UI) |
| "Strongest topic" | **Derived** (labelled). Shown only when the API data *proves* it: `weakestSkills` has < 3 entries, or the attempted-topics list is complete and every attempted scored topic is in `weakestSkills`. Otherwise "—" — never guessed |
| "Practise next" | **Derived** (labelled): a topic with 0 attempts first, else the weakest |
| Strong / Developing / Needs work (≥80 / ≥50) | **UI presentation only** — stated on screen; not part of the score |
| "What to improve" | Failed checks' `feedback` from the API, grouped; no text invented |
| "Static review" badge | There is no review-status field; every stored submission has a static result, so this is a constant label |

## 4. Gaps and smallest backend changes — **awaiting your approval; nothing in the backend was changed**

| # | Gap | Why the UI needs it | Smallest change | Status |
|---|---|---|---|---|
| G1 | The API returns average scores only for the **3 weakest** topics (`weakestSkills`) and attempts only for the **top 5** | Skill Tracker/Dashboard want an average + attempts for **all five** topics, and a correct "strongest topic" | Add one **additive** field `skillBreakdown: SkillScore[]` (every evaluated topic) to `DashboardAnalytics` — compute it in `AnalyticsCalculator.Compute` before the `.Take(3)`, add a Core test. No schema change, no breaking change. The UI would switch to it and drop the "partial data" note | **Proposed** — UI works today with the fallback logic in `core/utils/skills.ts` |
| G2 | Trend is **overall** only, not per topic | "Improvement over time" per skill | Optional `topicTrends`. **Not recommended** for the hackathon; the UI says "overall score, not per topic" | Optional |
| G3 | No `GET /api/auth/me` | Profile after refresh | **None needed** — student is stored with the session | No change |
| G4 | CORS allows only `http://localhost:5173` | Angular's default dev port is 4200 | **None needed** — `npm start` serves on 5173. To use 4200 add it via config: `Cors__AllowedOrigins__1=http://localhost:4200` (or `appsettings`) | No change |
| G5 | `details` key casing differs (PascalCase vs camelCase) | Mapping server errors onto form fields | **None needed** — handled case-insensitively in the UI | No change |
| G6 | No "review status" field | History "Review status" column | **None needed** — see §3 | No change |

## 5. What was verified, and how

| Check | Result | Not covered |
|---|---|---|
| Angular production build (strict templates) | ✅ clean | — |
| Jasmine + Karma in headless Chromium | ✅ **57 specs pass**; 2 deliberate mutations (token sent to non-API origins; wrong "strongest") each caught by 3 specs | — |
| Browser run (headless Chromium, puppeteer) against a **contract harness** = real `CodeMentor.Core` engine/analytics + the backend's real `Dtos.cs`/`ApiResponse.cs`, in-memory storage | ✅ **23/23**: register, validation, submit, results, history, skills, analytics, ownership (404), 401 ⇒ login, wrong password, logout, delete, mobile layout, no runtime errors | The real controllers, EF Core, SQL Server and JWT validation were **not** exercised (no NuGet/SQL in the authoring sandbox). The harness is throwaway and is not in the repo |
| `scripts/contract-check.mjs` vs harness | ✅ 10/10; a deliberately renamed field is reported as MISSING/EXTRA | **You must run it against your .NET 10 API** |

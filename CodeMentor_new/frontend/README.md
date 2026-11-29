# CodeMentor — Angular frontend

Angular 22 · standalone components · TypeScript (strict) · Bootstrap 5 (CSS only) · RxJS · Reactive Forms · Jasmine/Karma. No NgRx, no chart/editor/icon libraries.

## Run
```bash
cd frontend
npm install
npm start            # http://localhost:5173  (the API's CORS already allows this origin)
```
The API must be running at `http://localhost:5080` (change `src/environments/environment.development.ts` if not).
Using port 4200 instead? Add it to the API config: `Cors__AllowedOrigins__1=http://localhost:4200`.

## Scripts
| Command | What |
|---|---|
| `npm start` | dev server on 5173 |
| `npm run build` | production build → `dist/` |
| `npm test` | Karma + Jasmine (watch, opens Chrome) |
| `npm run test:ci` | headless single run (`ChromeHeadlessCI` launcher) |
| `node ../scripts/contract-check.mjs` | verifies the running API's response shapes against `api.models.ts` |

> **Karma note:** Angular 22 still supports Karma (this project was generated with `--test-runner karma`) but marks it deprecated; new projects will default to Vitest. Specs use plain Jasmine APIs, so migrating later is mostly configuration.

## Structure
```
src/app/
  core/            (singletons, no UI)
    models/        api.models.ts  — TypeScript mirror of the real DTOs
    services/      api-client (envelope unwrapping), auth, rules, submissions, analytics, ui (loading/toast/title)
    interceptors/  auth (Bearer, API origin only), error (→ ApiProblem, 401 handling), loading
    guards/        authGuard, guestGuard (UX only)
    utils/         api-problem, unwrap, forms validators, skills derivation, score banding, loadable (signal state)
  shared/          icon, states (loading/error/empty/header/notice), score-ring, charts (trend line, bars), overlays
  layouts/         auth-layout, shell-layout (sidebar + top bar)
  features/        auth (login, register) · dashboard · submit · submissions (list, result) · skills · analytics
  testing/         fixtures shared by specs
```
State management is service-based: HTTP via `ApiClient` + RxJS, UI state in signals (`Loadable<T>` holds loading/success/error). Components are `OnPush`; the app is zoneless.

## Design decisions
* **Token storage:** `sessionStorage` (see `auth.service.ts`). **Guards are UX, not security** — the API authorises every request.
* **Honesty:** every score view carries the static-analysis notice; nothing says code was compiled/run.
* **No fake data:** empty states instead of placeholders; derived values are tagged *derived*; backend values *analytics api*.
* **Charts:** ~100 lines of inline SVG/CSS instead of a charting library (only two simple charts are needed).
* **Code input:** a styled `<textarea>` with a live byte counter (the API limits **UTF-8 bytes**). A code editor library (Monaco/CodeMirror) would add 100s of kB for little value at this stage.
* **Bundle:** ~108 kB transferred initially; Bootstrap's full CSS is most of it.

See `../docs/FRONTEND_API_INTEGRATION.md` for the endpoint map, what is backend- vs browser-derived, and the proposed (unapproved) backend change **G1**.

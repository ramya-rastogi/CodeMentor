# CodeMentor AI

Students submit C# code; a pluggable rule engine evaluates it per topic (OOP, Collections, LINQ, Exception Handling, Async Programming); results and feedback are stored in SQL Server; a LINQ analytics dashboard shows most-attempted topics, average score, weakest skills, and improvement trend. The Angular 22 frontend lives in `frontend/` inside this repository.

> **Honest scoring:** evaluation is *static analysis* (pattern checks on source text). Code is **not compiled or executed**, `ExecutionStatus` is `NotExecuted`, and `TestResults` remains empty until an isolated sandbox is implemented behind `ICodeExecutor`. See `AGENTS.md` §4.

**Status:** see `AGENTS.md` §5. Configured for local development on **.NET 10**, **SQL Server LocalDB**, and **Angular 22**.

## Prerequisites

- **.NET 10 SDK** (`10.0.x`)
- **SQL Server LocalDB** (`MSSQLLocalDB`) — or SQL Server / Docker
- **EF Core CLI (`dotnet-ef` 10.0.15)** for manual migration commands
- **Node.js compatible with Angular CLI 22.3.0**: `^22.22.3 || ^24.15.0 || >=26.0.0` (Node `< 22.22.3`, such as `v22.17.0`, will fail `ng build` / `ng serve` / `ng test`)

## 1. Run the Core unit tests (no DB required)

```powershell
dotnet run --project tests/CodeMentor.Core.Tests
# Expect: 74 passed, 0 failed
```

## 2. Configure SQL Server LocalDB & User Secrets (never commit secrets)

Start the LocalDB instance (Windows):

```powershell
sqllocaldb start MSSQLLocalDB
```

Set User Secrets for `CodeMentor.Api` (replace placeholders with your own values; do **not** put secrets in `appsettings*.json` or `frontend/`):

```powershell
cd src/CodeMentor.Api
dotnet user-secrets set "Jwt:Key" "<your-random-signing-key-at-least-32-bytes>"
dotnet user-secrets set "ConnectionStrings:Default" "Server=(localdb)\MSSQLLocalDB;Database=CodeMentor;Trusted_Connection=True;TrustServerCertificate=True"
```

> `Program.cs` also accepts `Jwt:SecretKey` and `ConnectionStrings:DefaultConnection` as fallbacks (or environment variables `Jwt__Key`, `Jwt__SecretKey`, `ConnectionStrings__Default`, `ConnectionStrings__DefaultConnection`).

## 3. Build & apply database migrations

From the repository root:

```powershell
dotnet restore CodeMentor.sln
dotnet build CodeMentor.sln
```

The initial EF Core migration (`20261126055014_InitialCreate`) is already included in `src/CodeMentor.Api/Migrations/`. Apply pending migrations to LocalDB (Development also runs `Database.MigrateAsync()` automatically at startup):

```powershell
dotnet tool install --global dotnet-ef --version 10.0.15   # once
dotnet ef database update --project src/CodeMentor.Api
```

## 4. Install frontend dependencies

```powershell
cd frontend
npm install
```

## 5. Run Backend and Frontend in separate terminals

**Terminal 1 — Backend (.NET 10 API):**

```powershell
dotnet run --project src/CodeMentor.Api --launch-profile http
```

- **API URL:** `http://localhost:5080`
- **Swagger UI (Development):** `http://localhost:5080/swagger`
- **Health endpoint:** `http://localhost:5080/health`

**Terminal 2 — Frontend (Angular 22):**

```powershell
cd frontend
npm start
```

- **Angular URL (default `npm start`):** `http://localhost:5173` (matches `Cors:AllowedOrigins` default in `appsettings.json`)

### Using Angular on `http://localhost:4200` (CORS configuration)

By default, `appsettings.json` allows `http://localhost:5173`. If you run `ng serve` on `http://localhost:4200` (or if port `5173` is already in use), allow `http://localhost:4200` in **Terminal 1** before starting the API:

```powershell
$env:Cors__AllowedOrigins__0 = "http://localhost:5173"
$env:Cors__AllowedOrigins__1 = "http://localhost:4200"
dotnet run --project src/CodeMentor.Api --launch-profile http
```

Or configure `Cors:AllowedOrigins` in `src/CodeMentor.Api/appsettings.Development.json`:

```json
{
  "Database": { "MigrateOnStartup": true },
  "Cors": { "AllowedOrigins": [ "http://localhost:5173", "http://localhost:4200" ] }
}
```

Then in **Terminal 2**:

```powershell
cd frontend
npx ng serve --port 4200
```

## 6. Verification commands

With the API running on `http://localhost:5080`:

```powershell
node scripts/smoke-test.mjs       # End-to-end API, auth, ownership & analytics checks
node scripts/contract-check.mjs   # Live API response shapes vs frontend/src/app/core/models/api.models.ts
```

Frontend build and unit tests (from `frontend/`, requires Node `>=22.22.3`):

```powershell
cd frontend
npm run build
npm run test:ci
```

## Project structure

```text
CodeMentor.sln
Directory.Build.props             # net10.0, C# 14, nullable enabled
src/
  CodeMentor.Core/                # Rule engine, 5 topic rules, LINQ analytics, PBKDF2, ICodeExecutor seam
  CodeMentor.Api/                 # ASP.NET Core controllers, EF Core (10.0.15), JWT auth, Migrations/
tests/
  CodeMentor.Core.Tests/          # 74 unit tests (no external test framework required)
frontend/                         # Angular 22 standalone app (see frontend/README.md)
scripts/                          # smoke-test.mjs, contract-check.mjs
docs/                             # API.md, DATABASE.md, FRONTEND_API_INTEGRATION.md, ARCHITECTURE_GUIDE.md
```

## Configuration reference

| Key | Purpose | Default |
|---|---|---|
| `Jwt:Key` (or `Jwt:SecretKey`) | HMAC signing key (>= 32 bytes) — **secret** | none (startup fails) |
| `ConnectionStrings:Default` (or `DefaultConnection`) | SQL Server connection string — **secret** | none (startup fails) |
| `Submissions:MaxSourceBytes` | Code size limit (bytes) | `50000` |
| `Submissions:MaxTopicTags` | Max tags per submission | `10` |
| `Cors:AllowedOrigins` | Allowed frontend origins | `["http://localhost:5173"]` |
| `Database:MigrateOnStartup` | Apply EF migrations on startup | `true` in Development |

## Docs

`AGENTS.md` (source of truth) · `docs/API.md` (contracts) · `docs/FRONTEND_API_INTEGRATION.md` (endpoint map, gaps) · `docs/DATABASE.md` (schema) · `frontend/README.md` · `CLAUDE.md`

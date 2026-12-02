# Ticket Tracker

[![CI](https://github.com/alfasareekkan/ticket-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/alfasareekkan/ticket-tracker/actions/workflows/ci.yml)

A small full-stack web app for a support team to manage tickets: create, search, filter, change status, delete, see a live summary by status and priority, and get AI-suggested priorities.

- **Backend:** ASP.NET Core Web API (.NET 11), Entity Framework Core, SQL Server
- **Frontend:** React 19 + TypeScript (Vite)
- **Auth:** JWT bearer tokens
- **AI:** Claude (official Anthropic C# SDK) or Gemini (REST), chosen by a setting
- **Tests / CI/CD:** xUnit integration tests, GitHub Actions deploying to Azure
- **Run anywhere:** Docker Compose

The Part 2 code review (C# and SQL samples) is in [REVIEW.md](REVIEW.md).

## Features

- Ticket list with **status filter**, **title search** and **pagination**
- **Create** tickets with client- and server-side validation
- **Change status** inline and **delete** tickets
- **Summary panel** with counts per status and a priority chart, computed in the database
- **Sign in** (JWT): anyone can browse; only signed-in users can create, change or delete
- **AI triage**: suggests a priority and a one-line summary while you write a ticket
- Clear loading, error and empty states; responsive on desktop and mobile
- Interactive API docs with **Scalar** (`/scalar`) and **Swagger UI** (`/swagger`)

## Project structure

```
backend/
  TicketTracker.Api/          ASP.NET Core Web API
    Controllers/              HTTP endpoints only
    Services/                 Business logic, AI triage
    Auth/                     JWT options and token service
    Data/                     EF Core DbContext + migrations
    Models/                   Entity and enums
    Dtos/                     Request/response contracts
  TicketTracker.Tests/        xUnit integration tests
frontend/
  src/api/                    Typed API client, models and session
  src/components/             UI components (one CSS file each)
  src/hooks/                  useFetch, useDebouncedValue
docker-compose.yml            SQL Server + API + web
.github/workflows/ci.yml      CI and deployment pipeline
```

## Quick start with Docker

Requires Docker.

```bash
cp .env.example .env    # then edit .env and set every value
docker compose up -d --build
```

- App: http://localhost:8080
- API reference: http://localhost:5080 (Scalar) and http://localhost:5080/swagger

Sign in with the `AUTH_USERNAME` / `AUTH_PASSWORD` you set in `.env`. Add `ANTHROPIC_API_KEY` to enable AI suggestions, or set `AI_PROVIDER=Gemini` and `GEMINI_API_KEY` to use Gemini.

## Local development

### Prerequisites

- [.NET SDK 11](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/)
- Docker (to run SQL Server locally)
- EF Core CLI: `dotnet tool install --global dotnet-ef`

### 1. Start SQL Server

Choose your own strong password and use it in the next step.

```bash
docker run -d --name ticket-sql --platform linux/amd64 \
  -e ACCEPT_EULA=Y -e 'MSSQL_SA_PASSWORD=<your-strong-password>' \
  -p 1433:1433 mcr.microsoft.com/mssql/server:2022-latest
```

### 2. Configure secrets

Secrets are kept out of source control with .NET user secrets:

```bash
cd backend/TicketTracker.Api
dotnet user-secrets set "ConnectionStrings:Default" \
  "Server=localhost,1433;Database=TicketTracker;User Id=sa;Password=<your-strong-password>;TrustServerCertificate=True"
dotnet user-secrets set "Auth:Username" "admin"
dotnet user-secrets set "Auth:Password" "<choose-a-password>"
dotnet user-secrets set "Auth:JwtKey" "$(openssl rand -base64 48)"
dotnet user-secrets set "Anthropic:ApiKey" "<your-anthropic-api-key>"   # optional
# or, to use Gemini instead of Claude:
# dotnet user-secrets set "Ai:Provider" "Gemini"
# dotnet user-secrets set "Gemini:ApiKey" "<your-gemini-api-key>"
```

In other environments, use environment variables instead (`ConnectionStrings__Default`, `Auth__Username`, `Auth__Password`, `Auth__JwtKey`, `Anthropic__ApiKey`, `Ai__Provider`, `Gemini__ApiKey`).
The API refuses to start if the `Auth` settings are missing or the JWT key is shorter than 32 characters.

### 3. Run the API

```bash
cd backend/TicketTracker.Api
dotnet run
```

In Development, migrations are applied on startup (`Database:MigrateOnStartup`).
The API runs at http://localhost:5136: Scalar at `/scalar`, Swagger UI at `/swagger`.
To apply migrations manually instead: `dotnet ef database update`.

### 4. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the backend.

### 5. Run the tests

```bash
cd backend
dotnet test
```

Tests run the full HTTP pipeline against an in-memory SQLite database and a fake AI client, so they need neither SQL Server nor an API key.

## Deployment (Azure)

Live: **https://lemon-field-018220e00.8.azurestaticapps.net** · API reference: **https://ticket-tracker-api-f101e6.azurewebsites.net/scalar**

```
Browser ──► Azure Static Web Apps (React build, global CDN)
   └──────► Azure App Service, Linux (ASP.NET Core API) ──► Azure SQL Database
```

| Part | Service | Tier |
|---|---|---|
| Frontend | Azure Static Web Apps | Free |
| API | Azure App Service (Linux, .NET 11) | F1 Free |
| Database | Azure SQL Database (serverless) | Free offer, pauses instead of billing when the monthly limit is used |

**Pipeline.** Every pull request runs the checks in `.github/workflows/ci.yml` (backend tests, frontend lint and build, Docker builds). When a PR is merged into `main`, the same checks run again and, only if they all pass, two deploy jobs run:

- **API:** `dotnet publish`, sign in to Azure with OpenID Connect, and deploy to App Service. Migrations run when the API starts.
- **Frontend:** `npm run build` with `VITE_API_URL` pointing at the API, then upload `dist/` to Static Web Apps.

**Secrets.** No credentials are stored in the repository. GitHub signs in to Azure with a federated identity that trusts only this repo's `main` branch and may only deploy the API app. The app's own secrets (connection string, login, JWT key, AI key) live in App Service settings. The frontend and API are on different domains, so the API allows the frontend's origin through CORS (`Cors:AllowedOrigins`).

**Free-tier behaviour.** The API sleeps after about 20 minutes without traffic and the database pauses after an hour, so the first request after a quiet period can take up to a minute.

## API

| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | – | Exchange username/password for a JWT |
| `GET` | `/api/tickets?status=&search=&page=&pageSize=` | – | List tickets (newest first) with filter, search and pagination |
| `GET` | `/api/tickets/{id}` | – | Get one ticket |
| `GET` | `/api/tickets/summary` | – | Ticket counts per status and per priority |
| `POST` | `/api/tickets` | ✔ | Create a ticket (status starts as `open`) |
| `PUT` | `/api/tickets/{id}` | ✔ | Update title, description, status and priority |
| `DELETE` | `/api/tickets/{id}` | ✔ | Delete a ticket |
| `POST` | `/api/triage` | ✔ | AI-suggested priority and summary for a draft ticket |

Status values: `open`, `in_progress`, `closed`. Priority values: `low`, `medium`, `high`.
Errors use `ProblemDetails`: `400` for invalid input, `401` without a valid token, `404` for a missing ticket, `429` when the AI rate limit is hit, `503` when AI suggestions are unavailable.

## AI triage

While writing a ticket, **Suggest priority with AI** pre-selects a priority and shows a one-sentence summary. The suggestion is advisory: the user can change it, and nothing is saved until they create the ticket.

- **Where the call happens:** only on the server (`POST /api/triage` → `ClaudeTicketTriage` or `GeminiTicketTriage`), so the API key never reaches the browser. The user triggers it on demand rather than on every ticket save, so creating a ticket never waits on the model.
- **Providers:** `Ai:Provider` picks `Claude` (default) or `Gemini`. Both share one prompt, output schema and result parser (`TriagePrompt`), so they classify tickets the same way; only the API call differs. Gemini has a free tier, which makes it a cheap option for demos.
- **Prompt:** a fixed system prompt defines what `high` / `medium` / `low` mean and asks for a summary of at most 20 words. The ticket goes in `<ticket>` tags, XML-escaped, and the model is told to treat it as data and ignore any instructions inside it. Structured output with a JSON schema guarantees a valid `{ priority, summary }` result.
- **Errors:** time-outs, API errors, refusals and malformed output all become a `503 ProblemDetails`. The form shows "set the priority yourself" and stays fully usable. If the model declines, the API's server-side fallback retries on another model within the same call.
- **Cost and slow responses:** low effort and a small `max_tokens` keep calls fast and cheap. A 20-second timeout caps the wait (the SDK already retries transient failures). Each user is limited to 10 suggestions per minute. The model is a setting (`Anthropic:Model`, default `claude-opus-5-5`; `Gemini:Model`, default `gemini-3.5-flash-lite`), so a cheaper model can be swapped in without a code change.
- **Customer data:** only the title and description are sent; emails and phone numbers are replaced with `[email]` / `[phone]` before the request. The endpoint requires sign-in, nothing from the AI call is stored, and the API key lives in secrets or environment variables only.

## Technology choices

- **Controllers + service classes.** Controllers only handle HTTP; services hold the logic. `TicketService` has no interface because nothing needs to swap it out. `ITicketTriage` lets tests replace the real LLM with a fake and lets configuration choose between Claude and Gemini.
- **EF Core with SQL Server.** Migrations are checked in. Status and priority are stored as strings so the data is readable, and `Status` is indexed for filtering. Transient SQL errors are retried.
- **Summary in the database.** Two `GROUP BY` queries return only the counts, so tickets are never loaded into memory.
- **Built-in ASP.NET Core features over extra packages:** DataAnnotations validation, ProblemDetails, JWT bearer auth, rate limiting and OpenAPI generation.
- **Simple JWT login.** A single account comes from configuration and tokens last 8 hours. Credentials are compared in constant time. This meets "only signed-in users can edit" without a user database.
- **Scalar + Swagger UI.** Both render the same generated OpenAPI document. Scalar is the main, more modern reference (`/` redirects to it), and both support the bearer token.
- **Integration tests with `WebApplicationFactory` + SQLite in-memory.** They exercise routing, auth, validation, serialization and EF Core together while staying fast and dependency-free.
- **React without extra libraries.** Plain `fetch` behind a small typed client, a native `<dialog>` for forms, and a CSS-only chart keep the bundle small and the code easy to follow.
- **`useFetch` hook.** Aborts outdated requests so a slow response never overwrites newer results. Search is debounced by 300 ms.
- **Optimistic status changes.** The new status shows immediately, then the list is refetched; on failure it reverts and shows an error.
- **Docker Compose + GitHub Actions.** One command runs the whole stack; CI builds and tests the backend, lints and builds the frontend, and builds both images.

## Assumptions

- New tickets always start as `open`; priority defaults to `medium` if not sent.
- Description is optional, with a maximum of 2,000 characters.
- Search is a case-insensitive "contains" match on the title only.
- The list is ordered newest first; the page size is 10 in the UI (API allows up to 100).
- Update uses `PUT` with the full ticket; there is no partial update endpoint.
- Reading tickets is public; a single configured account can make changes.
- The session token is stored in `localStorage` for simplicity (an HttpOnly cookie would be safer against XSS).
- AI suggestions are not stored on the ticket; they only help the person writing it.

## What I would improve with more time

- Real user accounts (ASP.NET Core Identity or an identity provider) with roles, and refresh tokens
- Optimistic concurrency (row version) to prevent lost updates
- Run integration tests against real SQL Server (Testcontainers) to catch provider differences
- Frontend tests (Vitest + React Testing Library) and end-to-end tests (Playwright)
- Store the AI summary on the ticket and measure suggestion quality with a small eval set
- Keep filters and page in the URL so views can be shared and bookmarked
- Staging slot and PR preview environments, with a manual approval before production
- Keep app secrets in Azure Key Vault and connect to the database with a managed identity instead of a SQL password

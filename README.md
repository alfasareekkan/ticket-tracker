# Ticket Tracker

A small full-stack web app for a support team to manage tickets: create, search, filter, change status, delete, and see a live summary by status and priority.

- **Backend:** ASP.NET Core Web API (.NET 11), Entity Framework Core, SQL Server
- **Frontend:** React 19 + TypeScript (Vite)
- **Tests:** xUnit integration tests

## Features

- Ticket list with **status filter**, **title search** and **pagination**
- **Create** tickets with client- and server-side validation
- **Change status** inline and **delete** tickets
- **Summary panel** with ticket counts per status and a priority chart, computed in the database
- Clear loading, error and empty states
- Responsive layout for desktop and mobile
- Swagger UI for exploring the API

## Project structure

```
backend/
  TicketTracker.Api/          ASP.NET Core Web API
    Controllers/              HTTP endpoints only
    Services/                 Business logic (TicketService)
    Data/                     EF Core DbContext + migrations
    Models/                   Entity and enums
    Dtos/                     Request/response contracts
  TicketTracker.Tests/        xUnit integration tests
frontend/
  src/api/                    Typed API client and models
  src/components/             UI components (one CSS file each)
  src/hooks/                  useFetch, useDebouncedValue
```

## Getting started

### Prerequisites

- [.NET SDK 11](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/)
- Docker (to run SQL Server locally)
- EF Core CLI: `dotnet tool install --global dotnet-ef`

### 1. Start SQL Server

Choose your own strong password and use it in both steps below.

```bash
docker run -d --name ticket-sql --platform linux/amd64 \
  -e ACCEPT_EULA=Y -e 'MSSQL_SA_PASSWORD=<your-strong-password>' \
  -p 1433:1433 mcr.microsoft.com/mssql/server:2022-latest
```

### 2. Configure the connection string

The connection string is kept out of source control using .NET user secrets:

```bash
cd backend/TicketTracker.Api
dotnet user-secrets set "ConnectionStrings:Default" \
  "Server=localhost,1433;Database=TicketTracker;User Id=sa;Password=<your-strong-password>;TrustServerCertificate=True"
```

In other environments, set the `ConnectionStrings__Default` environment variable instead.

### 3. Run the API

```bash
cd backend/TicketTracker.Api
dotnet run
```

In the Development environment, migrations are applied automatically on startup.
The API runs at http://localhost:5136 and Swagger UI at http://localhost:5136/swagger.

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

Tests run the full HTTP pipeline against an in-memory SQLite database, so they don't need SQL Server.

## API

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/tickets?status=&search=&page=&pageSize=` | List tickets (newest first) with filter, search and pagination |
| `GET` | `/api/tickets/{id}` | Get one ticket |
| `POST` | `/api/tickets` | Create a ticket (status starts as `open`) |
| `PUT` | `/api/tickets/{id}` | Update title, description, status and priority |
| `DELETE` | `/api/tickets/{id}` | Delete a ticket |
| `GET` | `/api/tickets/summary` | Ticket counts per status and per priority |

Status values: `open`, `in_progress`, `closed`. Priority values: `low`, `medium`, `high`.
Invalid input returns `400` with a `ProblemDetails` body; a missing ticket returns `404`.

## Technology choices

- **Controllers + a service class.** Controllers only handle HTTP; `TicketService` holds the logic. There is no service interface because nothing needs to swap it out; tests go through the real HTTP pipeline.
- **EF Core with SQL Server.** Migrations are checked in. Status and priority are stored as strings so the data is readable, and `Status` is indexed for filtering.
- **Summary in the database.** Two `GROUP BY` queries return only the counts, so tickets are never loaded into memory.
- **DataAnnotations validation + ProblemDetails.** Built into ASP.NET Core, with consistent error responses and no extra packages.
- **`DateTimeOffset` timestamps.** Times are serialized with their offset, so the browser shows correct local times.
- **Integration tests with `WebApplicationFactory` + SQLite in-memory.** They exercise routing, validation, serialization and EF Core together while staying fast and dependency-free.
- **React without extra libraries.** Plain `fetch` behind a small typed client, a native `<dialog>` for the form, and a CSS-only chart. That keeps the bundle small and the code easy to follow.
- **`useFetch` hook.** Aborts outdated requests so a slow response never overwrites newer results. Search is debounced by 300 ms.
- **Optimistic status changes.** The new status shows immediately, then the list is refetched; on failure it reverts and shows an error.

## Assumptions

- New tickets always start as `open`; priority defaults to `medium` if not sent.
- Description is optional, with a maximum of 2,000 characters.
- Search is a case-insensitive "contains" match on the title only.
- The list is ordered newest first; the page size is 10 in the UI (API allows up to 100).
- Update uses `PUT` with the full ticket; there is no partial update endpoint.
- No authentication: anyone with access to the app can edit tickets.

## What I would improve with more time

- Authentication (e.g. JWT) so only signed-in users can edit tickets
- Optimistic concurrency (row version) to prevent lost updates
- Run integration tests against real SQL Server (Testcontainers) to catch provider differences
- Frontend tests (Vitest + React Testing Library)
- Docker Compose for the full stack, a CI pipeline, and cloud deployment
- Keep filters and page in the URL so views can be shared and bookmarked

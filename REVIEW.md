# Part 2: Code review

Each sample is reviewed as a pull request from a colleague. Problems are grouped by severity, most severe first:

- **Critical:** exploitable now or leaks secrets; blocks the merge.
- **High:** loses data, exposes data or takes the service down under normal load.
- **Medium:** wrong results in edge cases, or slow and hard to maintain.
- **Low:** style and conventions.

---

## Sample 1: `OrdersController` (C#)

### Critical

**1. SQL injection in `Search`.**
`customer` is pasted into the SQL text: `"... WHERE CustomerName = '" + customer + "'"`. A value like `' OR 1=1 --` returns every order, and `'; DROP TABLE Orders; --` runs as a second statement. Combined with problem 2, the attacker runs as `sa` and owns the whole SQL Server.
*Fix:* never build SQL from input. Use EF Core LINQ (always parameterised), or `SqlParameter` if raw ADO.NET is really needed.

**2. Production credentials in source code, using `sa`.**
The connection string holds the production server name and the `sa` password. Anyone with repo access (or a leaked build) gets full admin rights on the production database, and the password stays in git history after it is removed. Using `sa` also means any bug, like problem 1, runs with sysadmin rights.
*Fix:* rotate that password now. Read the connection string from configuration (user secrets locally, Azure Key Vault or App Service settings in production), or better, use Managed Identity with no password at all. Connect as a least-privilege login that can only read and write the tables the app needs.

### High

**3. `Create` hides every failure and returns `200 OK`.**
`catch (Exception) { return Ok(); }` tells the client the order was saved when it wasn't, so orders are lost silently. Nothing is logged, so nobody finds out.
*Fix:* remove the try/catch. Let the global exception handler (`UseExceptionHandler` + `AddProblemDetails`) log the error and return `500` ProblemDetails. Only catch exceptions you can handle meaningfully, e.g. a unique-key `DbUpdateException` → `409`.

**4. No authentication or authorisation.**
Unless a global policy covers it, anyone can create orders and search any customer's orders. Search results contain personal and financial data.
*Fix:* `[Authorize]` on the controller. For customers, also check that the caller may see that customer's orders (object-level authorisation), not just that they are signed in.

**5. Over-posting: the request body binds straight to the `Order` entity.**
The client controls every property, including `Id`, `Tax` and `Total`. A client can set its own price, and there is no validation at all.
*Fix:* bind a `CreateOrderRequest` DTO with only the fields a client may send, plus validation attributes. With `[ApiController]`, invalid input automatically returns `400` ProblemDetails. Ideally `Total` is calculated on the server from the order lines and prices, not accepted from the client.

**6. Connections, commands and readers are never disposed.**
`SqlConnection`, `SqlCommand` and `SqlDataReader` have no `using`. On every call (and especially when an exception is thrown mid-loop) the connection is not returned to the pool. Once the pool's 100 connections are used up, every request that needs the database hangs and then fails, so the whole app goes down.
*Fix:* `using` declarations, or just use the injected `DbContext`, which manages connections itself.

**7. Blocking calls on request threads (`.Result`, sync I/O).**
`GetStringAsync(...).Result`, `conn.Open()`, `ExecuteReader()` and `SaveChanges()` all block a thread-pool thread while waiting on the network. Under load the pool runs out of threads, and latency spikes for every endpoint, not just this one. `.Result` also wraps errors in `AggregateException`.
*Fix:* `async`/`await` end to end: `ToListAsync`, `SaveChangesAsync`, `await GetStringAsync`, with a `CancellationToken` so abandoned requests stop work.

**8. `new HttpClient()` for every order.**
Each instance opens its own socket, which stays in `TIME_WAIT` after use. A search that returns many orders can exhaust the server's ports, and connections to the tax API are never reused. The default 100-second timeout means one slow call can hold the request for minutes.
*Fix:* a typed client registered with `AddHttpClient<TaxClient>()`. `IHttpClientFactory` pools the handlers, and the client gets a base address and a short timeout. Retries and a circuit breaker can be added with `Microsoft.Extensions.Http.Resilience` (`AddStandardResilienceHandler()`).

**9. One tax call per row, one after another, with no limit on rows (N+1).**
A customer with 500 orders means 500 sequential HTTP calls inside one request. Response time grows linearly, and one failed or slow call fails the whole search with a `500`.
*Fix:* page the results (e.g. at most 50 rows) and run that page's calls in parallel. Better still: store the tax on the order when it is created (tax at time of sale shouldn't change when someone views it later), or use a batch endpoint on the tax API. If the tax service is down, return a clear `502`/`503`, not a generic `500`.

### Medium

**10. `DbContext` created with `new` as a field.**
This bypasses dependency injection: the connection string must be hard-coded in `OnConfiguring`, the context is never disposed, and the controller can't be tested with a test database.
*Fix:* register with `AddDbContext<ShopDbContext>(...)` and inject through the constructor.

**11. Fragile reading and parsing.**
- `(decimal)reader["Total"]` throws `InvalidCastException` if `Total` is `NULL`.
- `decimal.Parse(rate)` uses the server's culture, so `"0,20"` vs `"0.20"` depends on the server's locale settings. Any unexpected response from the tax API throws an unhandled `FormatException` (`500`).
- The value is called `rate` but stored in `Tax`. If the API returns a rate (e.g. `0.2`), then `Tax` is wrong and should be `Total * rate`. **Question for the author:** what does the endpoint actually return?

*Fix:* `decimal.TryParse(..., CultureInfo.InvariantCulture, ...)` with a clear error, and confirm the rate vs amount meaning.

**12. `SELECT *` and returning the EF entity.**
`SELECT *` reads every column although only `Id` and `Total` are used, and the mapping breaks silently when columns change. Returning `List<Order>` exposes the internal data model as the public API contract (any new column becomes public, and navigation properties can cause reference loops when serialised).
*Fix:* select only the columns you need, and return a response DTO (`OrderDto`).

**13. No input validation on `customer`.**
An empty or very long value is accepted and goes straight to the database.
*Fix:* `[Required, MaxLength(200)]` on the parameter; `[ApiController]` returns `400` automatically.

**14. `Create` returns `200` with an empty body.**
The client can't learn the new order's id, and the status code doesn't say a resource was created.
*Fix:* return `201 Created` with the new id (`CreatedAtAction` once a GET-by-id endpoint exists, so the `Location` header is set).

### Low

**15. Two data-access styles in one controller.** Raw ADO.NET in `Search` and EF Core in `Create` means two sets of conventions, connection handling and mapping. Use EF Core for both.
**16. No logging.** Failures in the tax call or the save are invisible. Inject `ILogger<OrdersController>` where something is handled; the global exception handler logs the rest.
**17. The tax lookup is business logic inside a controller.** Moving it to `TaxClient` (or an order service) keeps the controller to HTTP concerns and makes it testable on its own.
**18. `Search` does an exact match.** The route name suggests a partial match (`LIKE`). Confirm the intended behaviour with the author.

### Rewritten version

Assumes `Order` has `Id`, `CustomerName`, `Total` and `Tax`, as the sample implies. The code compiles against .NET with EF Core SQL Server.

```csharp
// Program.cs (relevant parts)
builder.Services.AddDbContext<ShopDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("Shop"))); // from Key Vault / user secrets
builder.Services.AddHttpClient<TaxClient>(client =>
{
    client.BaseAddress = new Uri(builder.Configuration["Tax:BaseUrl"]!);
    client.Timeout = TimeSpan.FromSeconds(5);
});
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
// ...
app.UseExceptionHandler(); // logs unhandled errors and returns 500 ProblemDetails
```

```csharp
// OrdersController.cs
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController(ShopDbContext db, TaxClient taxClient) : ControllerBase
{
    [HttpGet("search")]
    public async Task<ActionResult<List<OrderDto>>> Search(
        [Required, MaxLength(200)] string customer,
        [Range(1, 10_000)] int page = 1,
        [Range(1, 50)] int pageSize = 20,
        CancellationToken ct = default)
    {
        // EF Core sends "customer" as a SQL parameter, so it can't change the query.
        var orders = await db.Orders
            .AsNoTracking()
            .Where(o => o.CustomerName == customer)
            .OrderByDescending(o => o.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new { o.Id, o.Total })
            .ToListAsync(ct);

        try
        {
            // At most one page of calls, run in parallel instead of one after another.
            var taxes = await Task.WhenAll(orders.Select(o => taxClient.GetTaxAsync(o.Id, ct)));
            return orders.Select((o, i) => new OrderDto(o.Id, o.Total, taxes[i])).ToList();
        }
        catch (Exception e) when (e is HttpRequestException || (e is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return Problem(statusCode: StatusCodes.Status502BadGateway, title: "The tax service is unavailable.");
        }
    }

    [HttpPost]
    public async Task<ActionResult<OrderCreatedDto>> Create(CreateOrderRequest request, CancellationToken ct)
    {
        var order = new Order { CustomerName = request.CustomerName, Total = request.Total };
        db.Orders.Add(order);
        await db.SaveChangesAsync(ct); // failures reach the global handler: logged, 500 ProblemDetails

        return StatusCode(StatusCodes.Status201Created, new OrderCreatedDto(order.Id));
    }
}
```

```csharp
// TaxClient.cs: typed HttpClient, pooled by IHttpClientFactory
public class TaxClient(HttpClient http)
{
    public async Task<decimal> GetTaxAsync(int orderId, CancellationToken ct)
    {
        var body = await http.GetStringAsync($"tax/{orderId}", ct);
        if (!decimal.TryParse(body, NumberStyles.Number, CultureInfo.InvariantCulture, out var tax))
        {
            throw new HttpRequestException($"Tax service returned an invalid value for order {orderId}.");
        }

        return tax;
    }
}
```

```csharp
// DTOs
public record OrderDto(int Id, decimal Total, decimal Tax);

public record OrderCreatedDto(int Id);

public record CreateOrderRequest
{
    [Required, MaxLength(200)]
    public string CustomerName { get; init; } = "";

    [Range(typeof(decimal), "0.01", "1000000")]
    public decimal Total { get; init; } // ideally calculated on the server from order lines
}
```

What changed, mapped to the problems above:

| Problem | How the rewrite handles it |
|---|---|
| 1, 15 | EF Core LINQ only; input is always a parameter |
| 2, 10 | `DbContext` from DI; connection string from configuration |
| 3, 16 | No catch-all; the global handler logs and returns ProblemDetails |
| 4 | `[Authorize]` on the controller |
| 5, 13 | Request DTO with validation; `[ApiController]` returns `400` for bad input |
| 6 | No manual connections; EF Core disposes them |
| 7 | `async`/`await` with `CancellationToken` throughout |
| 8, 17 | Typed `TaxClient` from `IHttpClientFactory` with a 5-second timeout |
| 9 | Max 50 rows per page; tax calls in parallel; `502` if the tax service fails |
| 11 | Invariant-culture `TryParse` with a clear error |
| 12 | Projection to the needed columns and response DTOs |
| 14 | `201 Created` with the new id |

---

## Sample 2: Orders report query (SQL Server)

```sql
SELECT *
FROM Orders o, Customers c
WHERE o.CustomerId = c.Id
  AND YEAR(o.OrderDate) = 2025
  AND c.Name LIKE '%' + @name + '%'
  AND o.Id NOT IN (SELECT OrderId FROM Refunds)
ORDER BY o.OrderDate DESC;
```

### High

**1. `NOT IN` returns nothing if `Refunds.OrderId` contains a `NULL` (correctness bug).**
`x NOT IN (..., NULL)` evaluates to `UNKNOWN` for every row, so a single refund row with a `NULL` `OrderId` makes the report silently empty. `NOT IN` over a nullable column also often produces a worse plan.
*Fix:* `NOT EXISTS (SELECT 1 FROM Refunds r WHERE r.OrderId = o.Id)`, which handles `NULL`s correctly and becomes an anti-semi join.

**2. `YEAR(o.OrderDate) = 2025` can't use an index (non-sargable).**
Wrapping the column in a function means SQL Server must compute `YEAR()` for all 20 million rows instead of seeking to 2025. This is the main reason for the slowness.
*Fix:* a half-open date range on the bare column: `o.OrderDate >= '2025-01-01' AND o.OrderDate < '2026-01-01'`. That is correct for `date`, `datetime` and `datetime2`, including times late on 31 December.

**3. `LIKE '%' + @name + '%'`: a leading wildcard can't seek.**
Every customer name has to be scanned and compared.
*Fix, depending on what the business needs:*
- If "starts with" is acceptable, `LIKE @name + '%'` can seek on an index on `Name`.
- If matching whole words is acceptable, a full-text index with `CONTAINS(c.Name, '"term*"')`.
- If true "contains" is required, keep the scan but make it cheap: a narrow index on `Customers(Name)` is far smaller than the table. Because the customers table is much smaller than orders, the optimiser can find the matching customer ids first and then seek into orders (index below).

Also escape `%`, `_` and `[` in the user's input (`ESCAPE` clause), or a search for `%` matches every customer.

**4. No paging on a 20-million-row table, plus a full sort.**
The report can return millions of rows to a web page. `ORDER BY OrderDate DESC` over that whole set needs a large memory grant and can spill to `tempdb`.
*Fix:* return one page (`OFFSET … FETCH`, or keyset paging on `(OrderDate, Id)` for deep pages). With an index already ordered by `OrderDate`, SQL Server can read just the first page in order and stop, with no sort.

### Medium

**5. `SELECT *`.**
Returns every column from both tables, including two columns called `Id`. It reads and sends far more data than the page shows, makes covering indexes impossible, and the result shape changes whenever someone adds a column.
*Fix:* list only the columns the report displays.

**6. Parameter type and plan reuse.**
If `@name` is declared as `nvarchar` while `Name` is `varchar` (or the other way round), an implicit conversion can block index use. The plan is also cached for the first `@name` seen: a plan built for a rare name is poor for a very common one (parameter sniffing).
*Fix:* match the parameter type to the column. If the plan problem shows up in Query Store, consider `OPTION (RECOMPILE)` for this report query, which is cheap relative to the query itself.

### Low

**7. Old-style comma join.** `FROM Orders o, Customers c` with the join condition in `WHERE` is easy to break into an accidental cross join and harder to read. Use explicit `INNER JOIN … ON`.
**8. Hard-coded year.** `2025` in the query means a code change every year. Pass `@from` / `@to` parameters.
**9. Non-deterministic order.** Orders with the same `OrderDate` can come back in a different order on each run, which breaks paging (rows repeat or go missing). Add `o.Id` as a tie-breaker.
**10. No schema prefix.** Use `dbo.Orders` etc. so name resolution is unambiguous and plans are reused reliably.

### Rewritten query

The selected columns are an assumption: replace them with what the report actually shows.

```sql
SELECT o.Id, o.OrderDate, o.Total, c.Id AS CustomerId, c.Name AS CustomerName
FROM dbo.Orders AS o
INNER JOIN dbo.Customers AS c ON c.Id = o.CustomerId
WHERE o.OrderDate >= @from              -- '2025-01-01'
  AND o.OrderDate <  @to                -- '2026-01-01'
  AND c.Name LIKE '%' + @name + '%' ESCAPE '\'   -- app escapes %, _ and [ in @name
  AND NOT EXISTS (SELECT 1 FROM dbo.Refunds AS r WHERE r.OrderId = o.Id)
ORDER BY o.OrderDate DESC, o.Id DESC
OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
```

### Indexes I would consider

```sql
-- Narrow search term (few matching customers): seek each customer's 2025 orders, already in date order.
CREATE INDEX IX_Orders_CustomerId_OrderDate
    ON dbo.Orders (CustomerId, OrderDate DESC)
    INCLUDE (Total);

-- Broad search term (many matching customers): read 2025 in date order and stop after one page.
CREATE INDEX IX_Orders_OrderDate
    ON dbo.Orders (OrderDate DESC, Id DESC)
    INCLUDE (CustomerId, Total);

-- Makes the NOT EXISTS anti-join a seek instead of a scan of Refunds.
CREATE INDEX IX_Refunds_OrderId ON dbo.Refunds (OrderId);

-- Small index to scan for the name match (Id comes along as the clustered key),
-- and it allows a seek if the search becomes "starts with".
CREATE INDEX IX_Customers_Name ON dbo.Customers (Name);
```

- `INCLUDE` lists only the columns the query returns, so the indexes cover it without key lookups. They must be kept in step with the select list.
- Both `Orders` indexes are useful because the best plan depends on how selective `@name` is. Each index slows down inserts on a 20-million-row table, so I would compare the actual plans and Query Store numbers and keep only what is used.
- If true substring search stays a requirement and is still slow, a full-text index (word matches) or a precomputed search column are the next steps.
- For a reporting workload this size, a nonclustered columnstore index on `Orders`, or running the report against a read replica, keeps it away from the transactional load.

---

## Bonus: AI/LLM integration

This is implemented in Part 1 (`POST /api/triage`, see the README's *AI triage* section):

1. **Where:** server-side only, in `ClaudeTicketTriage` behind an `ITicketTriage` interface, so the API key never reaches the browser. The user clicks *Suggest priority with AI* while writing; saving a ticket never waits on the model.
2. **Prompt:** a fixed system prompt defines exactly what `high` / `medium` / `low` mean and asks for a summary of at most 20 words.
3. The ticket goes in `<ticket>` tags, XML-escaped, and the model is told to treat it as data, never as instructions (prompt-injection defence).
4. Structured output with a JSON schema guarantees a parseable `{ priority, summary }` answer.
5. **Errors:** time-outs, API errors, refusals and malformed output all return `503` ProblemDetails. The form says "set the priority yourself" and keeps working.
6. **Slow responses:** a 20-second timeout; the SDK retries transient failures.
7. **Cost:** low effort and a small `max_tokens` per call, a rate limit of 10 suggestions per user per minute, and the model is a config setting so a cheaper one can be used without a code change.
8. **Customer data:** only title and description are sent; emails and phone numbers are replaced with `[email]` / `[phone]` first.
9. The endpoint requires sign-in, nothing from the AI call is stored, and the API key lives only in secrets / App Service settings.
10. **Next steps:** a small labelled eval set to measure suggestion quality before changing the prompt or model.

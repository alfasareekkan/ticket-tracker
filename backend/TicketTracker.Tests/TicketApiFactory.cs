using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using TicketTracker.Api.Data;

namespace TicketTracker.Tests;

// Runs the real API pipeline against an in-memory SQLite database, so tests need no SQL Server.
public class TicketApiFactory : WebApplicationFactory<Program>
{
    public const string TestUsername = "tester";
    public const string TestPassword = "test-password";
    public const string AllowedOrigin = "https://app.example.com";

    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        _connection.Open();
        builder.UseEnvironment("Testing");
        builder.UseSetting("Auth:Username", TestUsername);
        builder.UseSetting("Auth:Password", TestPassword);
        builder.UseSetting("Auth:JwtKey", "test-signing-key-that-is-at-least-32-chars");
        builder.UseSetting("Cors:AllowedOrigins:0", AllowedOrigin);
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options => options.UseSqlite(_connection));
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);
        using var scope = host.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreated();
        return host;
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        _connection.Dispose();
    }
}

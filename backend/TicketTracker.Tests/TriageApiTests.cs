using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using TicketTracker.Api.Dtos;
using TicketTracker.Api.Models;
using TicketTracker.Api.Services;

namespace TicketTracker.Tests;

public class TriageApiTests : IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) }
    };

    private readonly TicketApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Suggest_WithoutToken_Returns401()
    {
        var response = await _factory.CreateClient().PostAsJsonAsync("/api/triage", new TriageRequest { Title = "Login fails" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Suggest_ReturnsPriorityAndSummary()
    {
        using var factory = _factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<ITicketTriage>();
            services.AddSingleton<ITicketTriage, FakeTicketTriage>();
        }));
        var client = factory.CreateAuthenticatedClient();

        var response = await client.PostAsJsonAsync("/api/triage", new TriageRequest { Title = "Login fails" });

        response.EnsureSuccessStatusCode();
        var suggestion = await response.Content.ReadFromJsonAsync<TriageResponse>(Json);
        Assert.Equal(TicketPriority.High, suggestion!.Priority);
        Assert.Equal("Summary of: Login fails", suggestion.Summary);
    }

    [Fact]
    public async Task Suggest_WithoutApiKey_Returns503ProblemDetails()
    {
        var response = await _factory.CreateAuthenticatedClient().PostAsJsonAsync("/api/triage", new TriageRequest { Title = "Login fails" });

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public void Redact_RemovesEmailsAndPhoneNumbers()
    {
        var redacted = ClaudeTicketTriage.Redact("Contact jane.doe@example.com or +1 (555) 123-4567 about order 42");

        Assert.Equal("Contact [email] or [phone] about order 42", redacted);
    }
}

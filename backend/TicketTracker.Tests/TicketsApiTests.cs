using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using TicketTracker.Api.Dtos;
using TicketTracker.Api.Models;

namespace TicketTracker.Tests;

public class TicketsApiTests : IDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) }
    };

    private readonly TicketApiFactory _factory = new();
    private readonly HttpClient _client;

    public TicketsApiTests() => _client = _factory.CreateAuthenticatedClient();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Create_ValidTicket_Returns201AndOpenTicket()
    {
        var response = await _client.PostAsJsonAsync("/api/tickets",
            new CreateTicketRequest { Title = "  Login page broken  ", Priority = TicketPriority.High }, Json);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var ticket = await response.Content.ReadFromJsonAsync<TicketResponse>(Json);
        Assert.NotNull(ticket);
        Assert.Equal("Login page broken", ticket.Title);
        Assert.Equal(TicketStatus.Open, ticket.Status);
        Assert.Equal(TicketPriority.High, ticket.Priority);
        Assert.Equal($"/api/tickets/{ticket.Id}", response.Headers.Location?.AbsolutePath);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Create_BlankTitle_Returns400ProblemDetails(string title)
    {
        var response = await _client.PostAsJsonAsync("/api/tickets", new CreateTicketRequest { Title = title }, Json);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.NotNull(problem);
        Assert.Contains("Title", problem.Errors.Keys);
    }

    [Fact]
    public async Task Create_TitleOver120Chars_Returns400()
    {
        var response = await _client.PostAsJsonAsync("/api/tickets",
            new CreateTicketRequest { Title = new string('a', 121) }, Json);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Create_WithoutToken_Returns401()
    {
        var anonymous = _factory.CreateClient();

        var response = await anonymous.PostAsJsonAsync("/api/tickets", new CreateTicketRequest { Title = "No auth" }, Json);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task List_WithoutToken_IsAllowed()
    {
        var anonymous = _factory.CreateClient();

        var response = await anonymous.GetAsync("/api/tickets");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Login_ValidCredentials_ReturnsWorkingToken()
    {
        var anonymous = _factory.CreateClient();

        var login = await anonymous.PostAsJsonAsync("/api/auth/login",
            new LoginRequest { Username = TicketApiFactory.TestUsername, Password = TicketApiFactory.TestPassword });
        login.EnsureSuccessStatusCode();
        var session = await login.Content.ReadFromJsonAsync<LoginResponse>(Json);
        anonymous.DefaultRequestHeaders.Authorization = new("Bearer", session!.Token);

        var create = await anonymous.PostAsJsonAsync("/api/tickets", new CreateTicketRequest { Title = "With auth" }, Json);
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
    }

    [Fact]
    public async Task Login_WrongPassword_Returns401()
    {
        var response = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest { Username = TicketApiFactory.TestUsername, Password = "wrong" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Get_MissingTicket_Returns404()
    {
        var response = await _client.GetAsync("/api/tickets/999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task List_FiltersByStatusAndSearch()
    {
        await CreateTicketAsync("Login bug");
        var inProgress = await CreateTicketAsync("Login timeout");
        await CreateTicketAsync("Payment bug");
        await SetStatusAsync(inProgress, TicketStatus.InProgress);

        var page = await _client.GetFromJsonAsync<PagedResponse<TicketResponse>>(
            "/api/tickets?status=open&search=Login", Json);

        Assert.NotNull(page);
        var ticket = Assert.Single(page.Items);
        Assert.Equal("Login bug", ticket.Title);
        Assert.Equal(1, page.TotalCount);
    }

    [Fact]
    public async Task List_PaginatesNewestFirst()
    {
        await CreateTicketAsync("First");
        await CreateTicketAsync("Second");
        await CreateTicketAsync("Third");

        var page = await _client.GetFromJsonAsync<PagedResponse<TicketResponse>>(
            "/api/tickets?page=2&pageSize=2", Json);

        Assert.NotNull(page);
        Assert.Equal(3, page.TotalCount);
        Assert.Equal("First", Assert.Single(page.Items).Title);
    }

    [Fact]
    public async Task Summary_CountsTicketsPerStatusAndPriority()
    {
        await CreateTicketAsync("A", TicketPriority.High);
        await CreateTicketAsync("B", TicketPriority.High);
        var closed = await CreateTicketAsync("C", TicketPriority.Low);
        await SetStatusAsync(closed, TicketStatus.Closed);

        var summary = await _client.GetFromJsonAsync<TicketSummaryResponse>("/api/tickets/summary", Json);

        Assert.NotNull(summary);
        Assert.Equal(3, summary.Total);
        Assert.Equal(2, summary.ByStatus[TicketStatus.Open]);
        Assert.Equal(0, summary.ByStatus[TicketStatus.InProgress]);
        Assert.Equal(1, summary.ByStatus[TicketStatus.Closed]);
        Assert.Equal(2, summary.ByPriority[TicketPriority.High]);
        Assert.Equal(0, summary.ByPriority[TicketPriority.Medium]);
    }

    [Fact]
    public async Task Delete_RemovesTicket()
    {
        var ticket = await CreateTicketAsync("To delete");

        var response = await _client.DeleteAsync($"/api/tickets/{ticket.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/tickets/{ticket.Id}")).StatusCode);
    }

    private async Task<TicketResponse> CreateTicketAsync(string title, TicketPriority priority = TicketPriority.Medium)
    {
        var response = await _client.PostAsJsonAsync("/api/tickets",
            new CreateTicketRequest { Title = title, Priority = priority }, Json);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<TicketResponse>(Json))!;
    }

    private async Task SetStatusAsync(TicketResponse ticket, TicketStatus status)
    {
        var request = new UpdateTicketRequest
        {
            Title = ticket.Title,
            Description = ticket.Description,
            Status = status,
            Priority = ticket.Priority
        };
        var response = await _client.PutAsJsonAsync($"/api/tickets/{ticket.Id}", request, Json);
        response.EnsureSuccessStatusCode();
    }
}

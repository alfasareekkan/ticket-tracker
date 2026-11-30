using System.Net.Http.Headers;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using TicketTracker.Api.Auth;

namespace TicketTracker.Tests;

public static class FactoryExtensions
{
    // A client that sends a valid bearer token for the test user.
    public static HttpClient CreateAuthenticatedClient(this WebApplicationFactory<Program> factory)
    {
        var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<TokenService>().CreateToken(TicketApiFactory.TestUsername).Token;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }
}

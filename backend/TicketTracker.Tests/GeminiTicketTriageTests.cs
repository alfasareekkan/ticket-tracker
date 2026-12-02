using System.Net;
using System.Text;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using TicketTracker.Api.Dtos;
using TicketTracker.Api.Models;
using TicketTracker.Api.Services;

namespace TicketTracker.Tests;

public class GeminiTicketTriageTests
{
    [Fact]
    public async Task Suggest_SendsKeyAndParsesTheJsonAnswer()
    {
        var handler = new StubHandler("""
            {"candidates":[{"content":{"parts":[{"text":"{\"priority\":\"high\",\"summary\":\" Checkout is down. \"}"}]}}]}
            """);

        var suggestion = await CreateTriage(handler).SuggestAsync(new TriageRequest { Title = "Checkout fails" }, CancellationToken.None);

        Assert.Equal(TicketPriority.High, suggestion.Priority);
        Assert.Equal("Checkout is down.", suggestion.Summary);
        Assert.Equal("test-key", handler.Request!.Headers.GetValues("x-goog-api-key").Single());
        Assert.EndsWith("/models/test-model:generateContent", handler.Request.RequestUri!.AbsolutePath);
    }

    [Fact]
    public async Task Suggest_WhenPromptIsBlocked_ThrowsUnavailable()
    {
        var handler = new StubHandler("""{"promptFeedback":{"blockReason":"SAFETY"}}""");

        await Assert.ThrowsAsync<TriageUnavailableException>(() =>
            CreateTriage(handler).SuggestAsync(new TriageRequest { Title = "Checkout fails" }, CancellationToken.None));
    }

    [Fact]
    public async Task Suggest_WhenApiErrors_ThrowsUnavailable()
    {
        var handler = new StubHandler("""{"error":{"code":429}}""", HttpStatusCode.TooManyRequests);

        await Assert.ThrowsAsync<TriageUnavailableException>(() =>
            CreateTriage(handler).SuggestAsync(new TriageRequest { Title = "Checkout fails" }, CancellationToken.None));
    }

    [Fact]
    public void ProviderSetting_SelectsGemini()
    {
        using var baseFactory = new TicketApiFactory();
        using var factory = baseFactory.WithWebHostBuilder(builder => builder.UseSetting("Ai:Provider", "Gemini"));

        Assert.IsType<GeminiTicketTriage>(factory.Services.GetRequiredService<ITicketTriage>());
    }

    private static GeminiTicketTriage CreateTriage(StubHandler handler) =>
        new(new HttpClient(handler), Options.Create(new GeminiOptions { ApiKey = "test-key", Model = "test-model" }));

    private class StubHandler(string body, HttpStatusCode status = HttpStatusCode.OK) : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Request = request;
            return Task.FromResult(new HttpResponseMessage(status)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            });
        }
    }
}

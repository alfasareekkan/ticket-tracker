using System.Text.Json;
using Microsoft.Extensions.Options;
using TicketTracker.Api.Dtos;

namespace TicketTracker.Api.Services;

// Suggests a priority and a one-line summary for a ticket using Gemini's REST API.
public class GeminiTicketTriage(HttpClient http, IOptions<GeminiOptions> options) : ITicketTriage
{
    private const string BaseUrl = "https://generativelanguage.googleapis.com/v1beta/models/";

    public async Task<TriageResponse> SuggestAsync(TriageRequest request, CancellationToken ct)
    {
        var settings = options.Value;
        if (string.IsNullOrWhiteSpace(settings.ApiKey))
        {
            throw new TriageUnavailableException("AI suggestions are not configured on this server.");
        }

        // Cap the wait so a slow model never holds up the person creating the ticket.
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(settings.TimeoutSeconds));

        try
        {
            using var message = new HttpRequestMessage(HttpMethod.Post, $"{BaseUrl}{settings.Model}:generateContent")
            {
                Content = JsonContent.Create(new
                {
                    systemInstruction = new { parts = new[] { new { text = TriagePrompt.System } } },
                    contents = new[] { new { role = "user", parts = new[] { new { text = TriagePrompt.Ticket(request) } } } },
                    generationConfig = new
                    {
                        maxOutputTokens = 1024,
                        responseMimeType = "application/json",
                        responseJsonSchema = TriagePrompt.OutputSchema
                    }
                })
            };
            message.Headers.Add("x-goog-api-key", settings.ApiKey);

            using var response = await http.SendAsync(message, timeout.Token);
            response.EnsureSuccessStatusCode();
            var body = await response.Content.ReadFromJsonAsync<GenerateContentResponse>(timeout.Token);

            // A blocked prompt comes back with no candidates; a blocked answer has no text.
            var text = string.Concat(body?.Candidates?.FirstOrDefault()?.Content?.Parts?.Select(p => p.Text) ?? []);
            if (string.IsNullOrWhiteSpace(text))
            {
                throw new TriageUnavailableException("The AI declined to classify this ticket.");
            }

            return TriagePrompt.ParseResult(text);
        }
        catch (Exception e) when (e is HttpRequestException or JsonException
                                  || (e is OperationCanceledException && !ct.IsCancellationRequested))
        {
            throw new TriageUnavailableException("AI suggestions are unavailable right now. Set the priority yourself.", e);
        }
    }

    private record GenerateContentResponse(List<Candidate>? Candidates);

    private record Candidate(CandidateContent? Content);

    private record CandidateContent(List<Part>? Parts);

    private record Part(string? Text);
}

using System.Text.Json;
using Anthropic;
using Anthropic.Exceptions;
using Anthropic.Models.Beta;
using Anthropic.Models.Beta.Messages;
using Microsoft.Extensions.Options;
using TicketTracker.Api.Dtos;

namespace TicketTracker.Api.Services;

// Suggests a priority and a one-line summary for a ticket using Claude.
public class ClaudeTicketTriage(IOptions<AnthropicOptions> options) : ITicketTriage
{
    private readonly AnthropicClient? _client = string.IsNullOrWhiteSpace(options.Value.ApiKey)
        ? null
        : new AnthropicClient { ApiKey = options.Value.ApiKey };

    public async Task<TriageResponse> SuggestAsync(TriageRequest request, CancellationToken ct)
    {
        if (_client is null)
        {
            throw new TriageUnavailableException("AI suggestions are not configured on this server.");
        }

        // Cap the wait so a slow model never holds up the person creating the ticket.
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.Value.TimeoutSeconds));

        try
        {
            var response = await _client.Beta.Messages.Create(new MessageCreateParams
            {
                Model = options.Value.Model,
                MaxTokens = 1024,
                // If a safety classifier declines, the API retries on a fallback model in the same call.
                Betas = [AnthropicBeta.ServerSideFallback2026_07_01],
                Fallbacks = new Default(),
                System = TriagePrompt.System,
                OutputConfig = new BetaOutputConfig
                {
                    Effort = Effort.Low,
                    Format = new BetaJsonOutputFormat { Schema = TriagePrompt.OutputSchema }
                },
                Messages = [new BetaUserMessageParam { Content = TriagePrompt.Ticket(request) }]
            }, timeout.Token);

            if (response.StopReason == BetaStopReason.Refusal)
            {
                throw new TriageUnavailableException("The AI declined to classify this ticket.");
            }

            var json = response.Content.Select(b => b.Value).OfType<BetaTextBlock>().First().Text;
            return TriagePrompt.ParseResult(json);
        }
        catch (Exception e) when (e is AnthropicException or JsonException or InvalidOperationException
                                  || (e is OperationCanceledException && !ct.IsCancellationRequested))
        {
            throw new TriageUnavailableException("AI suggestions are unavailable right now. Set the priority yourself.", e);
        }
    }
}

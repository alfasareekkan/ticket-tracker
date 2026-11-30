namespace TicketTracker.Api.Services;

// Bound from the "Anthropic" configuration section. The API key comes from user secrets or an
// environment variable (Anthropic__ApiKey); without it, AI suggestions report as unavailable.
public class AnthropicOptions
{
    public string ApiKey { get; set; } = "";

    public string Model { get; set; } = "claude-opus-5-5";

    public int TimeoutSeconds { get; set; } = 20;
}

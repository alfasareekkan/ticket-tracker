namespace TicketTracker.Api.Services;

// Bound from the "Gemini" configuration section. The API key comes from user secrets or an
// environment variable (Gemini__ApiKey); without it, AI suggestions report as unavailable.
public class GeminiOptions
{
    public string ApiKey { get; set; } = "";

    public string Model { get; set; } = "gemini-3.5-flash-lite";

    public int TimeoutSeconds { get; set; } = 20;
}

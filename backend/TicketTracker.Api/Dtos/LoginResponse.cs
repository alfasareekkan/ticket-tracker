namespace TicketTracker.Api.Dtos;

public record LoginResponse(string Token, string Username, DateTimeOffset ExpiresAt);

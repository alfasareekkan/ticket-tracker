using System.ComponentModel.DataAnnotations;

namespace TicketTracker.Api.Dtos;

public record LoginRequest
{
    [Required, MaxLength(100)]
    public string Username { get; init; } = "";

    [Required, MaxLength(200)]
    public string Password { get; init; } = "";
}

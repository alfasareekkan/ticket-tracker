using System.ComponentModel.DataAnnotations;

namespace TicketTracker.Api.Dtos;

public record TriageRequest
{
    [Required, MaxLength(120)]
    public string Title { get; init; } = "";

    [MaxLength(2000)]
    public string? Description { get; init; }
}

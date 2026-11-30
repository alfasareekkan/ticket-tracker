using System.ComponentModel.DataAnnotations;
using TicketTracker.Api.Models;

namespace TicketTracker.Api.Dtos;

public record CreateTicketRequest
{
    [Required, MaxLength(120)]
    public string Title { get; init; } = "";

    [MaxLength(2000)]
    public string? Description { get; init; }

    public TicketPriority Priority { get; init; } = TicketPriority.Medium;
}

using System.ComponentModel.DataAnnotations;
using TicketTracker.Api.Models;

namespace TicketTracker.Api.Dtos;

public record UpdateTicketRequest
{
    [Required, MaxLength(120)]
    public string Title { get; init; } = "";

    [MaxLength(2000)]
    public string? Description { get; init; }

    [Required]
    public TicketStatus? Status { get; init; }

    [Required]
    public TicketPriority? Priority { get; init; }
}

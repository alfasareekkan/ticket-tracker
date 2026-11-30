using System.ComponentModel.DataAnnotations;
using TicketTracker.Api.Models;

namespace TicketTracker.Api.Dtos;

public record TicketQuery
{
    public TicketStatus? Status { get; init; }

    [MaxLength(120)]
    public string? Search { get; init; }

    [Range(1, 100_000)]
    public int Page { get; init; } = 1;

    [Range(1, 100)]
    public int PageSize { get; init; } = 10;
}

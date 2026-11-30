using TicketTracker.Api.Models;

namespace TicketTracker.Api.Dtos;

public record TicketSummaryResponse(
    int Total,
    IReadOnlyDictionary<TicketStatus, int> ByStatus,
    IReadOnlyDictionary<TicketPriority, int> ByPriority);

using TicketTracker.Api.Models;

namespace TicketTracker.Api.Dtos;

public record TriageResponse(TicketPriority Priority, string Summary);

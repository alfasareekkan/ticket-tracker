using Microsoft.EntityFrameworkCore;
using TicketTracker.Api.Data;
using TicketTracker.Api.Dtos;
using TicketTracker.Api.Models;

namespace TicketTracker.Api.Services;

public class TicketService(AppDbContext db)
{
    public async Task<PagedResponse<TicketResponse>> ListAsync(TicketQuery query, CancellationToken ct)
    {
        var tickets = db.Tickets.AsNoTracking();

        if (query.Status is { } status)
        {
            tickets = tickets.Where(t => t.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim();
            tickets = tickets.Where(t => t.Title.Contains(search));
        }

        var totalCount = await tickets.CountAsync(ct);
        var items = await tickets
            .OrderByDescending(t => t.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(t => TicketResponse.From(t))
            .ToListAsync(ct);

        return new PagedResponse<TicketResponse>(items, query.Page, query.PageSize, totalCount);
    }

    public async Task<TicketResponse?> GetAsync(int id, CancellationToken ct)
    {
        var ticket = await db.Tickets.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id, ct);
        return ticket is null ? null : TicketResponse.From(ticket);
    }

    public async Task<TicketResponse> CreateAsync(CreateTicketRequest request, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var ticket = new Ticket
        {
            Title = request.Title.Trim(),
            Description = request.Description,
            Status = TicketStatus.Open,
            Priority = request.Priority,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.Tickets.Add(ticket);
        await db.SaveChangesAsync(ct);
        return TicketResponse.From(ticket);
    }

    public async Task<TicketResponse?> UpdateAsync(int id, UpdateTicketRequest request, CancellationToken ct)
    {
        var ticket = await db.Tickets.FindAsync([id], ct);
        if (ticket is null)
        {
            return null;
        }

        ticket.Title = request.Title.Trim();
        ticket.Description = request.Description;
        ticket.Status = request.Status!.Value;
        ticket.Priority = request.Priority!.Value;
        ticket.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(ct);
        return TicketResponse.From(ticket);
    }

    public async Task<bool> DeleteAsync(int id, CancellationToken ct)
    {
        var deleted = await db.Tickets.Where(t => t.Id == id).ExecuteDeleteAsync(ct);
        return deleted > 0;
    }

    // Both counts are GROUP BY queries, so only the aggregates leave the database.
    public async Task<TicketSummaryResponse> GetSummaryAsync(CancellationToken ct)
    {
        var byStatus = await db.Tickets
            .GroupBy(t => t.Status)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.Key, g => g.Count, ct);

        var byPriority = await db.Tickets
            .GroupBy(t => t.Priority)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.Key, g => g.Count, ct);

        return new TicketSummaryResponse(
            byStatus.Values.Sum(),
            Enum.GetValues<TicketStatus>().ToDictionary(s => s, s => byStatus.GetValueOrDefault(s)),
            Enum.GetValues<TicketPriority>().ToDictionary(p => p, p => byPriority.GetValueOrDefault(p)));
    }
}

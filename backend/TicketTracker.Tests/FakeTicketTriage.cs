using TicketTracker.Api.Dtos;
using TicketTracker.Api.Models;
using TicketTracker.Api.Services;

namespace TicketTracker.Tests;

public class FakeTicketTriage : ITicketTriage
{
    public Task<TriageResponse> SuggestAsync(TriageRequest request, CancellationToken ct) =>
        Task.FromResult(new TriageResponse(TicketPriority.High, $"Summary of: {request.Title}"));
}

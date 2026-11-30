using TicketTracker.Api.Dtos;

namespace TicketTracker.Api.Services;

// An interface so tests can swap in a fake instead of calling the real LLM.
public interface ITicketTriage
{
    Task<TriageResponse> SuggestAsync(TriageRequest request, CancellationToken ct);
}

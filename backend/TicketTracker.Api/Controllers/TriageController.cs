using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TicketTracker.Api.Dtos;
using TicketTracker.Api.Services;

namespace TicketTracker.Api.Controllers;

[ApiController]
[Route("api/triage")]
[Authorize]
public class TriageController(ITicketTriage triage, ILogger<TriageController> logger) : ControllerBase
{
    public const string RateLimitPolicy = "triage";

    // Suggests a priority and summary for a ticket that is being written. Advisory only:
    // nothing is saved, and the user decides whether to use the suggestion.
    [HttpPost]
    [EnableRateLimiting(RateLimitPolicy)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<TriageResponse>> Suggest(TriageRequest request, CancellationToken ct)
    {
        try
        {
            return await triage.SuggestAsync(request, ct);
        }
        catch (TriageUnavailableException e)
        {
            logger.LogWarning(e, "Ticket triage failed");
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: e.Message);
        }
    }
}

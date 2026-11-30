using Microsoft.AspNetCore.Mvc;
using TicketTracker.Api.Auth;
using TicketTracker.Api.Dtos;

namespace TicketTracker.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(TokenService tokens) : ControllerBase
{
    [HttpPost("login")]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public ActionResult<LoginResponse> Login(LoginRequest request)
    {
        if (!tokens.IsValidLogin(request.Username, request.Password))
        {
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Invalid username or password.");
        }

        return tokens.CreateToken(request.Username);
    }
}

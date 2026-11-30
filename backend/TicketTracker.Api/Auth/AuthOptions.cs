using System.ComponentModel.DataAnnotations;

namespace TicketTracker.Api.Auth;

// Bound from the "Auth" configuration section (user secrets or environment variables, never source control).
public class AuthOptions
{
    [Required]
    public string Username { get; set; } = "";

    [Required]
    public string Password { get; set; } = "";

    // HMAC-SHA256 needs a key of at least 256 bits.
    [Required, MinLength(32)]
    public string JwtKey { get; set; } = "";

    [Range(1, 1440)]
    public int TokenLifetimeMinutes { get; set; } = 480;
}

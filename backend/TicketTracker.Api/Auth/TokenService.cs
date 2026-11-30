using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using TicketTracker.Api.Dtos;

namespace TicketTracker.Api.Auth;

public class TokenService(IOptions<AuthOptions> options)
{
    private const string Issuer = "TicketTracker";

    public bool IsValidLogin(string username, string password)
    {
        var auth = options.Value;
        // Fixed-time comparison so response timing doesn't reveal how much of a value matched.
        return FixedTimeEquals(username, auth.Username) & FixedTimeEquals(password, auth.Password);
    }

    public LoginResponse CreateToken(string username)
    {
        var auth = options.Value;
        var expiresAt = DateTimeOffset.UtcNow.AddMinutes(auth.TokenLifetimeMinutes);
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = Issuer,
            Subject = new ClaimsIdentity([new Claim(JwtRegisteredClaimNames.Sub, username)]),
            Expires = expiresAt.UtcDateTime,
            SigningCredentials = new SigningCredentials(SigningKey(auth), SecurityAlgorithms.HmacSha256)
        });

        return new LoginResponse(token, username, expiresAt);
    }

    public static TokenValidationParameters ValidationParameters(AuthOptions auth) => new()
    {
        ValidIssuer = Issuer,
        ValidAudience = Issuer,
        IssuerSigningKey = SigningKey(auth),
        NameClaimType = JwtRegisteredClaimNames.Sub
    };

    private static SymmetricSecurityKey SigningKey(AuthOptions auth) => new(Encoding.UTF8.GetBytes(auth.JwtKey));

    private static bool FixedTimeEquals(string a, string b) =>
        CryptographicOperations.FixedTimeEquals(SHA256.HashData(Encoding.UTF8.GetBytes(a)), SHA256.HashData(Encoding.UTF8.GetBytes(b)));
}

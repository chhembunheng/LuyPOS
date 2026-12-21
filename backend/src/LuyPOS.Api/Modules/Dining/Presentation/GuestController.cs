using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LuyPOS.Api.Modules.Dining.Presentation;

[ApiController]
[Route("api/guest")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class GuestController(GuestAccessService guests) : ControllerBase
{
    private const string QrTokenPattern = "^[A-Za-z0-9_-]{32}$";

    [AllowAnonymous]
    [HttpGet("tables/{token}")]
    public Task<GuestLanding> Lookup([RegularExpression(QrTokenPattern)] string token, CancellationToken ct) =>
        guests.LookupAsync(token, ct);

    [AllowAnonymous]
    [EnableRateLimiting("guest-join")]
    [HttpPost("tables/{token}/join")]
    public async Task<ActionResult<GuestJoinResponse>> Join([RegularExpression(QrTokenPattern)] string token,
        GuestJoinRequest request, CancellationToken ct)
    {
        var result = await guests.JoinAsync(token, request.Pin, ct);
        if (result.Admission is { } admission)
            return StatusCode(StatusCodes.Status201Created, admission);
        if (result.Failure == GuestJoinFailure.TooManyAttempts)
            Response.Headers.RetryAfter = "60";

        return result.Failure switch
        {
            GuestJoinFailure.TableUnavailable => Problem(statusCode: 404, title: "This table QR code is unavailable."),
            GuestJoinFailure.InvalidPin => Problem(statusCode: 401, title: "That PIN is incorrect."),
            GuestJoinFailure.TooManyAttempts => Problem(statusCode: 429, title: "Too many attempts. Wait a minute and try again."),
            GuestJoinFailure.GuestLimit => Problem(statusCode: 409, title: "This table has reached its guest limit."),
            _ => Problem(statusCode: 409, title: "Ask a staff member to open the table or issue a fresh PIN.")
        };
    }

    [Authorize(AuthenticationSchemes = GuestAuthenticationHandler.SchemeName)]
    [HttpGet("session")]
    public GuestSessionResponse Session() => CurrentGuest.View;

    [Authorize(AuthenticationSchemes = GuestAuthenticationHandler.SchemeName)]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await guests.LogoutAsync(CurrentGuest.GuestId, ct);
        return NoContent();
    }

    private AuthenticatedGuest CurrentGuest => HttpContext.Features.Get<AuthenticatedGuest>()!;
}

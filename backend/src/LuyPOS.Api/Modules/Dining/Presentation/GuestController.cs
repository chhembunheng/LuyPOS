using System.ComponentModel.DataAnnotations;
using System.Net.Http.Headers;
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
    [HttpPost("seatings/{token}/join")]
    public async Task<ActionResult<GuestJoinResponse>> Join([RegularExpression(QrTokenPattern)] string token, CancellationToken ct)
    {
        var current = AuthenticationHeaderValue.TryParse(Request.Headers.Authorization, out var supplied) &&
            string.Equals(supplied.Scheme, "Guest", StringComparison.OrdinalIgnoreCase) ? supplied.Parameter : null;
        var result = await guests.JoinAsync(token, current, ct);
        if (result.Admission is { } admission)
            return StatusCode(StatusCodes.Status201Created, admission);

        return result.Failure == GuestJoinFailure.GuestLimit
            ? Problem(statusCode: 409, title: "This table has reached its guest limit.")
            : Problem(statusCode: 404, title: "This ordering QR has expired. Ask your server for the current code.");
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

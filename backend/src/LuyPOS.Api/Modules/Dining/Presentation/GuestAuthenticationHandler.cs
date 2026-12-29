using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using LuyPOS.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace LuyPOS.Api.Modules.Dining.Presentation;

public sealed class GuestAuthenticationHandler(IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger, UrlEncoder encoder, GuestAccessService guests, BranchScope branches, LuyPosDbContext db)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "TableGuest";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!AuthenticationHeaderValue.TryParse(Request.Headers.Authorization, out var supplied) ||
            !string.Equals(supplied.Scheme, "Guest", StringComparison.OrdinalIgnoreCase) || supplied.Parameter is null)
            return AuthenticateResult.NoResult();

        if (!await branches.ScopeGuestAsync(supplied.Parameter, Context.RequestAborted))
            return AuthenticateResult.Fail("The guest session has ended.");
        var guest = await guests.AuthenticateAsync(supplied.Parameter, Context.RequestAborted);
        if (guest is null)
            return AuthenticateResult.Fail("The guest session has ended.");

        Context.Features.Set<AuthenticatedGuest>(guest);
        var identity = new ClaimsIdentity(
            [new("guest_id", guest.GuestId.ToString(CultureInfo.InvariantCulture)),
             new("table_session_id", guest.SessionId.ToString(CultureInfo.InvariantCulture)),
             new("branch_id", db.ActiveBranchId.ToString(CultureInfo.InvariantCulture))], SchemeName);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName));
    }
}

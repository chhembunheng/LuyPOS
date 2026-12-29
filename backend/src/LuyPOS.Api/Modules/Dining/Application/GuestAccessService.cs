using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Shared.Application;

namespace LuyPOS.Api.Modules.Dining.Application;

public enum GuestJoinFailure { JoiningClosed, GuestLimit }

public sealed record GuestJoinResult(GuestJoinResponse? Admission, GuestJoinFailure? Failure)
{
    public static GuestJoinResult Denied(GuestJoinFailure failure) => new(null, failure);
}

public sealed class GuestAccessService(IDiningRepository repository, IDiningCredentials credentials, TimeProvider clock)
{
    public async Task<GuestLanding> LookupAsync(string token, CancellationToken ct)
    {
        var table = await repository.PublicTableAsync(token, ct) ?? throw new NotFoundException("This table QR code is unavailable.");
        var restaurant = await repository.RestaurantAsync(ct);
        return new GuestLanding(restaurant.NameEn, restaurant.NameKh, restaurant.LogoUrl, restaurant.DefaultLanguage,
            table.Number, table.DisplayName, table.Area.Name, table.Area.NameKh, restaurant.EnabledLanguages);
    }

    public Task<GuestJoinResult> JoinAsync(string token, string? currentCredential, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var now = Now;
            var session = await repository.OrderingSessionAsync(token, now, ct);
            if (session is null || !session.AllowsJoining(now))
                return GuestJoinResult.Denied(GuestJoinFailure.JoiningClosed);

            if (IsGuestCredential(currentCredential))
            {
                var hash = credentials.HashGuestCredential(currentCredential!);
                var current = session.Guests.SingleOrDefault(x => x.TokenHash == hash);
                if (current is not null)
                    return new GuestJoinResult(new GuestJoinResponse(currentCredential!, GuestView(session, current)), null);
            }

            if (session.Guests.Count >= TableSession.MaxGuestCredentials)
                return GuestJoinResult.Denied(GuestJoinFailure.GuestLimit);

            var tokenValue = credentials.CreateGuestCredential();
            var guest = new TableSessionGuest
            {
                Session = session, TokenHash = credentials.HashGuestCredential(tokenValue), ExpiresAt = session.ExpiresAt
            };
            session.Guests.Add(guest);
            await repository.SaveAsync(ct);
            return new GuestJoinResult(new GuestJoinResponse(tokenValue, GuestView(session, guest)), null);
        }, ct);

    public async Task<AuthenticatedGuest?> AuthenticateAsync(string credential, CancellationToken ct)
    {
        if (!IsGuestCredential(credential))
            return null;
        var guest = await repository.GuestAsync(credentials.HashGuestCredential(credential), Now, ct);
        return guest is null ? null : new AuthenticatedGuest(guest.Id, guest.TableSessionId, GuestView(guest.Session, guest));
    }

    public Task LogoutAsync(long guestId, CancellationToken ct) => repository.WriteAsync(async () =>
    {
        await repository.RevokeGuestAsync(guestId, Now, ct);
        return true;
    }, ct);

    private static bool IsGuestCredential(string? value) => value is { Length: 64 } && value.All(Uri.IsHexDigit);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private static GuestSessionResponse GuestView(TableSession session, TableSessionGuest guest) =>
        new(session.Table!.Number, session.Table.DisplayName, session.Table.Area.Name, session.Status.ToString(),
            guest.ExpiresAt < session.ExpiresAt ? guest.ExpiresAt : session.ExpiresAt);
}

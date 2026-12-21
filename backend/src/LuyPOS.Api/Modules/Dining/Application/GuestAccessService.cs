using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Shared.Application;

namespace LuyPOS.Api.Modules.Dining.Application;

public enum GuestJoinFailure { TableUnavailable, JoiningClosed, InvalidPin, TooManyAttempts, GuestLimit }

public sealed record GuestJoinResult(GuestJoinResponse? Admission, GuestJoinFailure? Failure)
{
    public static GuestJoinResult Denied(GuestJoinFailure failure) => new(null, failure);
}

public sealed class GuestAccessService(IDiningRepository repository, IDiningCredentials credentials, TimeProvider clock)
{
    public async Task<GuestLanding> LookupAsync(string token, CancellationToken ct)
    {
        var now = Now;
        var table = await repository.PublicTableAsync(token, false, now, ct) ?? throw new NotFoundException("This table QR code is unavailable.");
        var restaurant = await repository.RestaurantAsync(ct);
        return new GuestLanding(restaurant.NameEn, restaurant.NameKh, restaurant.LogoUrl, restaurant.DefaultLanguage,
            table.Number, table.DisplayName, table.Area.Name, table.Area.NameKh, table.ActiveSession?.AllowsJoining(now) == true, restaurant.EnabledLanguages);
    }

    public Task<GuestJoinResult> JoinAsync(string token, string pin, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var now = Now;
            var table = await repository.PublicTableAsync(token, true, now, ct);
            if (table is null)
                return GuestJoinResult.Denied(GuestJoinFailure.TableUnavailable);
            if (table.ActiveSession is not { } session || !session.AllowsJoining(now))
                return GuestJoinResult.Denied(GuestJoinFailure.JoiningClosed);
            if (session.IsPinLimited(now))
                return GuestJoinResult.Denied(GuestJoinFailure.TooManyAttempts);
            if (!credentials.VerifyPin(session.PinSalt, pin, session.PinHash))
            {
                session.RecordPinFailure(now);
                await repository.SaveAsync(ct);
                return GuestJoinResult.Denied(GuestJoinFailure.InvalidPin);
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
        if (credential.Length != 64 || credential.Any(x => !Uri.IsHexDigit(x)))
            return null;
        var guest = await repository.GuestAsync(credentials.HashGuestCredential(credential), Now, ct);
        return guest is null ? null : new AuthenticatedGuest(guest.Id, guest.TableSessionId, GuestView(guest.Session, guest));
    }

    public Task LogoutAsync(long guestId, CancellationToken ct) => repository.WriteAsync(async () =>
    {
        await repository.RevokeGuestAsync(guestId, Now, ct);
        return true;
    }, ct);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private static GuestSessionResponse GuestView(TableSession session, TableSessionGuest guest) =>
        new(session.Table.Number, session.Table.DisplayName, session.Table.Area.Name, session.Status.ToString(),
            guest.ExpiresAt < session.ExpiresAt ? guest.ExpiresAt : session.ExpiresAt);
}

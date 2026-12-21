using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Dining.Domain;

public enum TableSessionStatus { OPEN, BILL_REQUESTED, CLOSED, CANCELLED }

public sealed class TableSession : AuditableEntity
{
    public const int MaxPinFailures = 8;
    public const int MaxGuestCredentials = 100;
    public static readonly TimeSpan PinLifetime = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan PinAttemptWindow = TimeSpan.FromMinutes(1);

    public long TableId { get; set; }
    public RestaurantTable Table { get; set; } = null!;
    public long OpenedByUserId { get; set; }
    public long? ClosedByUserId { get; set; }
    public long? MergedIntoSessionId { get; set; }
    public TableSessionStatus Status { get; set; } = TableSessionStatus.OPEN;
    public DateTime OpenedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public Guid PinSalt { get; set; }
    public byte[] PinHash { get; set; } = [];
    public DateTime PinExpiresAt { get; set; }
    public DateTime? PinWindowStartedAt { get; set; }
    public int FailedPins { get; set; }
    public ICollection<TableSessionGuest> Guests { get; set; } = [];

    public bool IsActive => Status is TableSessionStatus.OPEN or TableSessionStatus.BILL_REQUESTED;
    public bool GrantsGuestAccess(DateTime now) => IsActive && ExpiresAt > now;
    public bool AllowsJoining(DateTime now) => Status == TableSessionStatus.OPEN && ExpiresAt > now && PinExpiresAt > now;
    public bool IsPinLimited(DateTime now) =>
        PinWindowStartedAt is { } started && now - started < PinAttemptWindow && FailedPins >= MaxPinFailures;

    public void SetPin(Guid salt, byte[] hash, DateTime now)
    {
        PinSalt = salt;
        PinHash = hash;
        PinExpiresAt = ExpiresAt < now + PinLifetime ? ExpiresAt : now + PinLifetime;
        FailedPins = 0;
        PinWindowStartedAt = null;
    }

    public void RecordPinFailure(DateTime now)
    {
        if (PinWindowStartedAt is null || now - PinWindowStartedAt.Value >= PinAttemptWindow)
        {
            PinWindowStartedAt = now;
            FailedPins = 0;
        }
        FailedPins++;
    }

    public void Finish(TableSessionStatus outcome, DateTime now, long actorId)
    {
        Status = outcome;
        ClosedAt = now;
        ClosedByUserId = actorId;
        Table.IdleState = IdleTableState.CLEANING;
    }
}

public sealed class TableSessionGuest : AuditableEntity
{
    public Guid CartKey { get; set; }
    public long TableSessionId { get; set; }
    public TableSession Session { get; set; } = null!;
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}

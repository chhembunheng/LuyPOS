using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Dining.Domain;

public enum TableSessionStatus { OPEN, BILL_REQUESTED, CLOSED, CANCELLED }

public sealed class TableSession : AuditableEntity
{
    public const int MaxGuestCredentials = 100;

    public long TableId { get; set; }
    public RestaurantTable Table { get; set; } = null!;
    public long OpenedByUserId { get; set; }
    public long? ClosedByUserId { get; set; }
    public long? MergedIntoSessionId { get; set; }
    public TableSessionStatus Status { get; set; } = TableSessionStatus.OPEN;
    public DateTime OpenedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public string? OrderingToken { get; set; }
    public ICollection<TableSessionGuest> Guests { get; set; } = [];

    public bool IsActive => Status is TableSessionStatus.OPEN or TableSessionStatus.BILL_REQUESTED;
    public bool GrantsGuestAccess(DateTime now) => IsActive && ExpiresAt > now;
    public bool AllowsJoining(DateTime now) => Status == TableSessionStatus.OPEN && ExpiresAt > now && OrderingToken is not null;

    public void Finish(TableSessionStatus outcome, DateTime now, long actorId)
    {
        Status = outcome;
        ClosedAt = now;
        ClosedByUserId = actorId;
        OrderingToken = null;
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

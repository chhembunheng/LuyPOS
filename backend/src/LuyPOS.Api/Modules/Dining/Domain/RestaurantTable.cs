using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Dining.Domain;

public enum IdleTableState { AVAILABLE, CLEANING, OUT_OF_SERVICE }
public enum TableState { AVAILABLE, OCCUPIED, BILL_REQUESTED, CLEANING, OUT_OF_SERVICE }

public sealed class RestaurantTable : AuditableEntity
{
    public long DiningAreaId { get; set; }
    public DiningArea Area { get; set; } = null!;
    public string Number { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public int SeatCapacity { get; set; }
    public bool IsActive { get; set; } = true;
    public IdleTableState IdleState { get; set; } = IdleTableState.AVAILABLE;
    public ICollection<TableQrCode> QrCodes { get; set; } = [];
    public ICollection<TableSession> Sessions { get; set; } = [];

    public TableSession? ActiveSession => Sessions.SingleOrDefault(x => x.IsActive);

    public TableState State => ActiveSession?.Status switch
    {
        TableSessionStatus.OPEN => TableState.OCCUPIED,
        TableSessionStatus.BILL_REQUESTED => TableState.BILL_REQUESTED,
        _ when !IsActive || !Area.IsActive => TableState.OUT_OF_SERVICE,
        _ => Enum.Parse<TableState>(IdleState.ToString())
    };
}

public sealed class TableQrCode : AuditableEntity
{
    public long TableId { get; set; }
    public RestaurantTable Table { get; set; } = null!;
    public string PublicToken { get; set; } = "";
    public DateTime? RevokedAt { get; set; }
}

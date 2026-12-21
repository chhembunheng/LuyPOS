using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace LuyPOS.Api.Modules.Inventory.Application;

public class InventoryQuery
{
    [StringLength(100)] public string? Search { get; set; }
    [Range(1, 1000000)] public int Page { get; set; } = 1;
    [Range(1, 100)] public int PageSize { get; set; } = 24;
}

public sealed class StockQuery : InventoryQuery
{
    public bool LowStock { get; set; }
    public bool IncludeInactive { get; set; }
}

public sealed class MovementQuery : InventoryQuery
{
    [Range(1, long.MaxValue)] public long? ProductId { get; set; }
    [RegularExpression("^(OPENING|PURCHASE|SALE|RETURN|ADJUSTMENT|DAMAGE|EXPIRED)$")] public string? Kind { get; set; }
}

public sealed class SupplierQuery : InventoryQuery
{
    public bool IncludeInactive { get; set; }
}

public sealed class PurchaseQuery : InventoryQuery
{
    [Range(1, long.MaxValue)] public long? SupplierId { get; set; }
    [RegularExpression("^(DRAFT|RECEIVED|CANCELLED)$")] public string? Status { get; set; }
}

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record StockChangeRequest(Guid RequestKey, [Range(1, long.MaxValue)] long ProductId,
    [RegularExpression("^(ADJUSTMENT|DAMAGE|EXPIRED)$"), Required] string Kind, int QuantityChange,
    [Required, StringLength(300)] string Reason);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record SupplierRequest(
    [Required, RegularExpression("^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$")] string Code, [Required, StringLength(140)] string Name,
    [StringLength(120)] string? Contact, [EmailAddress, StringLength(254)] string? Email,
    [StringLength(40)] string? Phone, [StringLength(300)] string? Address, bool IsActive = true);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record PurchaseLineRequest([Range(1, long.MaxValue)] long ProductId, [Range(1, int.MaxValue)] int Quantity, decimal UnitCost);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record PurchaseRequest(Guid RequestKey, [Range(1, long.MaxValue)] long SupplierId,
    [StringLength(100)] string? Reference, DateOnly PurchaseDate, [StringLength(500)] string? Notes,
    [Required, MinLength(1), MaxLength(100)] PurchaseLineRequest[] Items, [Range(1, int.MaxValue)] int? Revision = null);

public sealed record PurchaseActionRequest([Range(1, int.MaxValue)] int Revision, [StringLength(300)] string? Reason = null);

public sealed record InventoryPage<T>(T[] Items, int Page, int PageSize, int Total);
public sealed record StockRow(long Id, string Sku, string Name, string? NameKh, bool IsActive, int QuantityOnHand,
    int ReorderLevel, long Reserved, long Available, bool LowStock, decimal? UnitCost, decimal? Value);
public sealed record StockPage(StockRow[] Items, int Page, int PageSize, int Total, int LowStockCount,
    string Currency, decimal? TrackedValue, int? UncostedCount);
public sealed record MovementView(long Id, long ProductId, string Sku, string ProductName, string Kind, int QuantityChange,
    int BalanceAfter, string? Reason, long? OrderId, long? OrderItemId, long? PurchaseId, long? EmployeeId, string? Employee, DateTime? CreatedAt);
public sealed record StockChangeResult(MovementView Movement, bool Replayed);
public sealed record SupplierView(long Id, string Code, string Name, string? Contact, string? Email, string? Phone, string? Address, bool IsActive);
public sealed record PurchaseListItem(long Id, string Number, long SupplierId, string SupplierName, string? Reference,
    DateOnly PurchaseDate, string Status, string Currency, decimal Total, DateTime? ReceivedAt);
public sealed record PurchaseLineView(long Id, long ProductId, string Sku, string ProductName, int Quantity, decimal UnitCost, decimal Total);
public sealed record PurchaseSupplierOption(long Id, string Code, string Name);
public sealed record PurchaseProductOption(long Id, string Sku, string Name);
public sealed record PurchaseProductOptions(PurchaseProductOption[] Items, int Page, int PageSize, int Total, string Currency);
public sealed record PurchaseView(long Id, string Number, long SupplierId, string SupplierCode, string SupplierName, string? Reference,
    DateOnly PurchaseDate, string? Notes, string Currency, decimal Total, string Status, int Revision,
    long CreatedByUserId, DateTime? CreatedAt, long? ReceivedByUserId, DateTime? ReceivedAt, long? CancelledByUserId,
    DateTime? CancelledAt, string? CancellationReason, PurchaseLineView[] Items);


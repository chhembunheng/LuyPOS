using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Inventory.Domain;

public enum PurchaseStatus { DRAFT, RECEIVED, CANCELLED }

public sealed class Supplier : AuditableEntity
{
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string? Contact { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class Purchase : AuditableEntity
{
    public long SupplierId { get; set; }
    public string SupplierCode { get; set; } = "";
    public string SupplierName { get; set; } = "";
    public long CreatedByUserId { get; set; }
    public Guid RequestKey { get; set; }
    public string RequestFingerprint { get; set; } = "";
    public string Currency { get; set; } = "";
    public string? Reference { get; set; }
    public DateOnly PurchaseDate { get; set; }
    public string? Notes { get; set; }
    public PurchaseStatus Status { get; set; }
    public decimal Total { get; set; }
    public int Revision { get; set; } = 1;
    public DateTime? ReceivedAt { get; set; }
    public long? ReceivedByUserId { get; set; }
    public DateTime? CancelledAt { get; set; }
    public long? CancelledByUserId { get; set; }
    public string? CancellationReason { get; set; }
    public ICollection<PurchaseItem> Items { get; set; } = [];

    public void CheckDraft(int revision)
    {
        if (Status != PurchaseStatus.DRAFT)
            throw new ConflictException("Only draft purchases can be changed.");
        if (revision != Revision)
            throw new ConflictException("This purchase changed. Reload it before continuing.");
    }

    public void Receive(long employee, DateTime now)
    {
        Status = PurchaseStatus.RECEIVED;
        ReceivedAt = now;
        ReceivedByUserId = employee;
        Revision++;
    }

    public void Cancel(long employee, DateTime now, string reason)
    {
        Status = PurchaseStatus.CANCELLED;
        CancelledAt = now;
        CancelledByUserId = employee;
        CancellationReason = reason;
        Revision++;
    }
}

public sealed class PurchaseItem : AuditableEntity
{
    public long PurchaseId { get; set; }
    public long ProductId { get; set; }
    public string Sku { get; set; } = "";
    public string ProductName { get; set; } = "";
    public int Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public decimal Total { get; set; }

    public decimal AverageCost(Product product) => product.QuantityOnHand == 0 || product.CostPrice == 0
        ? UnitCost
        : decimal.Round((product.QuantityOnHand * product.CostPrice + Quantity * UnitCost) /
            ((long)product.QuantityOnHand + Quantity), 2, MidpointRounding.AwayFromZero);
}


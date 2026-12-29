using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Inventory.Domain;

public enum StockMovementKind { OPENING, PURCHASE, SALE, RETURN, ADJUSTMENT, DAMAGE, EXPIRED }

public sealed class StockMovement : AuditableEntity
{
    public long ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string Sku { get; set; } = "";
    public string ProductName { get; set; } = "";
    public long? OrderId { get; set; }
    public long? OrderItemId { get; set; }
    public long? PurchaseItemId { get; set; }
    public long? EmployeeId { get; set; }
    public Guid? RequestKey { get; set; }
    public string? Reason { get; set; }
    public StockMovementKind Kind { get; set; }
    public int QuantityChange { get; set; }
    public int BalanceAfter { get; set; }

    public static StockMovement Apply(Product product, StockMovementKind kind, int change, long? employeeId)
    {
        if (product.StockTrackingMode != StockTrackingMode.DIRECT)
            throw new ConflictException($"{product.Name} does not use DIRECT stock tracking.");
        var next = (long)product.QuantityOnHand + change;
        if (next is < 0 or > int.MaxValue)
            throw new ConflictException($"The stock change for {product.Name} would leave an invalid balance.");
        product.QuantityOnHand = (int)next;
        return Record(product, kind, change, employeeId);
    }

    public static StockMovement Opening(Product product, long employeeId) =>
        Record(product, StockMovementKind.OPENING, product.QuantityOnHand, employeeId);

    private static StockMovement Record(Product product, StockMovementKind kind, int change, long? employeeId) => new()
    {
        Product = product, ProductId = product.Id, ProductName = product.Name, Sku = product.Sku,
        EmployeeId = employeeId, Kind = kind, QuantityChange = change, BalanceAfter = product.QuantityOnHand
    };
}


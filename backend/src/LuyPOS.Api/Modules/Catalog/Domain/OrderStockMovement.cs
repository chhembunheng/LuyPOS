using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Catalog.Domain;

public enum OrderStockMovementKind { SALE, RETURN }

public sealed class OrderStockMovement : AuditableEntity
{
    public long ProductId { get; set; }
    public long OrderId { get; set; }
    public long? OrderItemId { get; set; }
    public long EmployeeId { get; set; }
    public OrderStockMovementKind Kind { get; set; }
    public int QuantityChange { get; set; }
    public int BalanceAfter { get; set; }
}

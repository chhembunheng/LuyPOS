using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Ordering.Domain;

public sealed class OrderTransition : AuditableEntity
{
    public long OrderId { get; set; }
    public long? OrderItemId { get; set; }
    public long? EmployeeId { get; set; }
    public OrderStatus Status { get; set; }
    public string? Reason { get; set; }
}

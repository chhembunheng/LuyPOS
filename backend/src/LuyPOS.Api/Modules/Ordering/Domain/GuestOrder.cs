using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Ordering.Domain;

public enum OrderStatus { PENDING, CONFIRMED, PREPARING, READY, SERVED, COMPLETED, REJECTED, CANCELLED }
public enum OrderSource { QR_CODE, STAFF_POS }

public sealed class GuestOrder : AuditableEntity
{
    public long TableSessionId { get; set; }
    public long? GuestId { get; set; }
    public long? EnteredByUserId { get; set; }
    public string TableNumber { get; set; } = "";
    public Guid IdempotencyKey { get; set; }
    public string RequestFingerprint { get; set; } = "";
    public OrderSource Source { get; set; } = OrderSource.QR_CODE;
    public OrderStatus Status { get; set; }
    public string Currency { get; set; } = "";
    public decimal UsdToKhrRate { get; set; }
    public decimal TaxPercent { get; set; }
    public decimal ServiceChargePercent { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Tax { get; set; }
    public decimal ServiceCharge { get; set; }
    public decimal Total { get; set; }
    public decimal? AdjustedSubtotal { get; set; }
    public decimal? AdjustedTax { get; set; }
    public decimal? AdjustedServiceCharge { get; set; }
    public decimal? AdjustedTotal { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? RejectedAt { get; set; }
    public long? RejectedByUserId { get; set; }
    public ICollection<OrderItem> Items { get; set; } = [];
    public ICollection<OrderTransition> Transitions { get; set; } = [];

    public void Confirm(long? actor, DateTime now)
    {
        if (Status != OrderStatus.PENDING)
            throw new ConflictException("Only pending orders can be confirmed.");
        Status = OrderStatus.CONFIRMED;
        ConfirmedAt = now;
        Record(Status, actor);
        foreach (var item in Items.Where(x => x.Status == OrderStatus.PENDING))
        {
            item.Status = Status;
            if (item.Id != 0) Record(Status, actor, item.Id);
        }
    }

    public void Advance(OrderItem item, OrderStatus next, long actor, DateTime now)
    {
        if (item.Status == next)
            return;
        var allowed = next switch
        {
            OrderStatus.PREPARING => item.Status == OrderStatus.CONFIRMED,
            OrderStatus.READY => item.Status is OrderStatus.CONFIRMED or OrderStatus.PREPARING,
            OrderStatus.SERVED => item.Status == OrderStatus.READY,
            _ => false
        };
        if (!allowed)
            throw new ConflictException($"Cannot move an item from {item.Status} to {next}.");
        item.Status = next;
        if (next == OrderStatus.PREPARING) item.PreparingAt = now;
        if (next == OrderStatus.READY) item.ReadyAt = now;
        if (next == OrderStatus.SERVED) item.ServedAt = now;
        Record(next, actor, item.Id);
    }

    public void CancelItem(OrderItem item, long actor, string reason)
    {
        if (item.Status == OrderStatus.CANCELLED)
            return;
        if (item.Status is OrderStatus.SERVED or OrderStatus.REJECTED or OrderStatus.COMPLETED)
            throw new ConflictException("Served or ended items cannot be cancelled.");
        item.Status = OrderStatus.CANCELLED;
        item.CancellationReason = reason;
        Record(item.Status, actor, item.Id, reason);
    }

    public void RefreshProgress(long actor)
    {
        var remaining = Items.Where(x => x.Status != OrderStatus.CANCELLED).ToArray();
        var next = remaining.Length == 0 ? OrderStatus.CANCELLED :
            remaining.All(x => x.Status == OrderStatus.SERVED) ? OrderStatus.SERVED :
            remaining.All(x => x.Status is OrderStatus.READY or OrderStatus.SERVED) ? OrderStatus.READY :
            remaining.Any(x => x.Status is OrderStatus.PREPARING or OrderStatus.READY or OrderStatus.SERVED) ? OrderStatus.PREPARING :
            remaining[0].Status;
        if (Status != next)
        {
            Status = next;
            Record(next, actor);
        }
        if (remaining.Length != Items.Count)
        {
            var amounts = PricingRules.Calculate(new PricingTerms(Currency, UsdToKhrRate, TaxPercent, ServiceChargePercent),
                remaining.Sum(item => item.LineTotal));
            AdjustedSubtotal = amounts.Subtotal;
            AdjustedTax = amounts.Tax;
            AdjustedServiceCharge = amounts.ServiceCharge;
            AdjustedTotal = amounts.Total;
        }
    }

    public void Record(OrderStatus status, long? actor, long? itemId = null, string? reason = null) =>
        Transitions.Add(new OrderTransition { Status = status, EmployeeId = actor, OrderItemId = itemId, Reason = reason });

    public void Reject(long employeeId, string reason, DateTime now)
    {
        if (Status != OrderStatus.PENDING)
            throw new ConflictException("Only pending orders can be rejected.");

        Status = OrderStatus.REJECTED;
        RejectionReason = reason;
        RejectedAt = now;
        RejectedByUserId = employeeId;
        Record(Status, employeeId, reason: reason);
        foreach (var item in Items.Where(x => x.Status == OrderStatus.PENDING))
        {
            item.Status = OrderStatus.REJECTED;
            Record(Status, employeeId, item.Id, reason);
        }
    }
}

public sealed class OrderItem : AuditableEntity
{
    public long OrderId { get; set; }
    public long ProductId { get; set; }
    public long? VariantId { get; set; }
    public long? StationId { get; set; }
    public OrderStatus Status { get; set; }
    public int? PreparationMinutes { get; set; }
    public DateTime? PreparingAt { get; set; }
    public DateTime? ReadyAt { get; set; }
    public DateTime? ServedAt { get; set; }
    public string? CancellationReason { get; set; }
    public StockTrackingMode StockMode { get; set; }
    public string Name { get; set; } = "";
    public string? NameKh { get; set; }
    public string? VariantName { get; set; }
    public string? VariantNameKh { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal? UnitCost { get; set; }
    public decimal ChargedUnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal LineTotal { get; set; }
    public string? Instructions { get; set; }
    public ICollection<OrderItemModifier> Modifiers { get; set; } = [];
}

public sealed class OrderItemModifier : AuditableEntity
{
    public long OrderItemId { get; set; }
    public long ModifierId { get; set; }
    public string Name { get; set; } = "";
    public string? NameKh { get; set; }
    public decimal AdditionalPrice { get; set; }
}

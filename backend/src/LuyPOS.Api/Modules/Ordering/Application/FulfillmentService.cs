using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

public sealed class FulfillmentService(IDiningRepository dining, IOrderRepository orders, IFulfillmentRepository operations,
    IWorkspaceUpdates updates, TimeProvider clock)
{
    public Task<OrderSummary> ConfirmAsync(long id, long actor, CancellationToken ct) => ChangeAsync(id, async order =>
    {
        if (order.Status is OrderStatus.CONFIRMED or OrderStatus.PREPARING or OrderStatus.READY or OrderStatus.SERVED or OrderStatus.COMPLETED)
            return false;
        if (order.Status != OrderStatus.PENDING)
            throw new ConflictException("Only pending orders can be confirmed.");
        await operations.LockStockAsync(ct);
        await operations.RouteAsync(order, ct);
        var lines = order.Items.Where(x => x.StockMode == StockTrackingMode.DIRECT && x.Status == OrderStatus.PENDING)
            .GroupBy(x => x.ProductId).ToArray();
        var products = await operations.ProductsAsync(lines.Select(x => x.Key).ToArray(), ct);
        foreach (var group in lines)
        {
            var quantity = group.Sum(x => x.Quantity);
            var product = products[group.Key];
            if (product.QuantityOnHand < quantity)
                throw new ConflictException($"There is not enough stock for {product.Name}.");
            product.QuantityOnHand -= quantity;
            operations.RecordMovement(new OrderStockMovement { OrderId = id, ProductId = product.Id, EmployeeId = actor,
                Kind = OrderStockMovementKind.SALE, QuantityChange = -quantity, BalanceAfter = product.QuantityOnHand });
        }
        order.Confirm(actor, Now);
        return true;
    }, ct);

    public Task<OrderSummary> CancelAsync(long id, long? itemId, string reason, long actor, CancellationToken ct) =>
        ChangeAsync(id, async order =>
        {
            if (order.Status == OrderStatus.CANCELLED) return false;
            if (order.Status is OrderStatus.REJECTED or OrderStatus.COMPLETED)
                throw new ConflictException("This order has already ended.");

            var lines = itemId is { } single ? [RequireItem(order, single)] : order.Items.ToArray();
            var restore = lines.Where(x => order.ConfirmedAt.HasValue && x.StockMode == StockTrackingMode.DIRECT &&
                x.Status == OrderStatus.CONFIRMED).ToArray();

            foreach (var line in lines)
                order.CancelItem(line, actor, reason.Trim());
            if (restore.Length > 0)
            {
                await operations.LockStockAsync(ct);
                var products = await operations.ProductsAsync(restore.Select(x => x.ProductId).Distinct().ToArray(), ct);
                foreach (var line in restore)
                {
                    var product = products[line.ProductId];
                    if (product.QuantityOnHand > int.MaxValue - line.Quantity)
                        throw new ConflictException("The stock balance cannot accept this return.");
                    product.QuantityOnHand += line.Quantity;
                    operations.RecordMovement(new OrderStockMovement { OrderId = id, OrderItemId = line.Id,
                        ProductId = product.Id, EmployeeId = actor, Kind = OrderStockMovementKind.RETURN,
                        QuantityChange = line.Quantity, BalanceAfter = product.QuantityOnHand });
                }
            }
            order.RefreshProgress(actor);
            return true;
        }, ct);

    public Task<OrderSummary> ServeAsync(long id, long itemId, long actor, CancellationToken ct) => ChangeAsync(id, order =>
    {
        order.Advance(RequireItem(order, itemId), OrderStatus.SERVED, actor, Now);
        order.RefreshProgress(actor);
        return Task.FromResult(true);
    }, ct);

    public async Task<PreparationQueue> QueueAsync(bool bar, EmployeeSession employee, CancellationToken ct)
    {
        EnsureGrant(employee, bar, "view");
        var stations = await StationsAsync(employee, bar, ct);
        var items = await operations.QueueAsync(stations.Select(x => x.Id).ToArray(), false, ct);
        return new PreparationQueue(stations, items, Now);
    }

    public Task<QueueItem[]> ReadyAsync(CancellationToken ct) => operations.QueueAsync(null, true, ct);

    public async Task<OrderSummary> StationItemAsync(bool bar, long stationId, long itemId, string action,
        EmployeeSession employee, CancellationToken ct)
    {
        var id = await operations.ItemOrderAsync(itemId, ct) ?? throw new NotFoundException("Order item was not found.");
        return await ChangeAsync(id, async order =>
        {
            await EnsureStationAsync(stationId, bar, action, employee, ct);
            var line = RequireItem(order, itemId);
            if (line.StationId != stationId)
                throw new NotFoundException("Order item was not found at this station.");
            order.Advance(line, action == "prepare" ? OrderStatus.PREPARING : OrderStatus.READY, employee.Id, Now);
            order.RefreshProgress(employee.Id);
            return true;
        }, ct);
    }

    public Task<OrderSummary> TicketReadyAsync(bool bar, long stationId, long orderId, EmployeeSession employee, CancellationToken ct) =>
        ChangeAsync(orderId, async order =>
        {
            await EnsureStationAsync(stationId, bar, "ready", employee, ct);
            var lines = order.Items.Where(x => x.StationId == stationId &&
                x.Status is OrderStatus.CONFIRMED or OrderStatus.PREPARING).ToArray();
            foreach (var line in lines)
                order.Advance(line, OrderStatus.READY, employee.Id, Now);
            order.RefreshProgress(employee.Id);
            return lines.Length != 0;
        }, ct);

    public async Task<OrderHistoryEntry[]> HistoryAsync(long id, CancellationToken ct)
    {
        await FindAsync(id, ct);
        return await operations.HistoryAsync(id, ct);
    }

    private async Task<OrderSummary> ChangeAsync(long id, Func<GuestOrder, Task<bool>> action, CancellationToken ct)
    {
        var (summary, change) = await dining.WriteAsync(async () =>
        {
            var order = await FindAsync(id, ct);
            var changed = await action(order);
            if (changed) await orders.SaveAsync(ct);
            return (GuestOrderingService.ToSummary(order), changed ? UpdateFor(order) : null);
        }, ct);
        if (change is not null) await updates.PublishAsync(change);
        return summary;
    }

    internal static WorkspaceChange UpdateFor(GuestOrder order) => new(order.TableSessionId,
        order.Items.Select(x => x.StationId).OfType<long>().Distinct().ToArray(), Orders: true, Tables: true);

    private Task<QueueStation[]> StationsAsync(EmployeeSession employee, bool bar, CancellationToken ct) =>
        operations.StationsAsync(employee.Role == PermissionCatalog.Owner ? null : employee.Id, bar, ct);

    private async Task EnsureStationAsync(long id, bool bar, string action, EmployeeSession employee, CancellationToken ct)
    {
        EnsureGrant(employee, bar, "view");
        EnsureGrant(employee, bar, action);
        if (!(await StationsAsync(employee, bar, ct)).Any(x => x.Id == id))
            throw new ForbiddenException();
    }

    private static void EnsureGrant(EmployeeSession employee, bool bar, string action)
    {
        if (!employee.Permissions.Contains($"{(bar ? "bar" : "kitchen")}.{action}"))
            throw new ForbiddenException();
    }

    private async Task<GuestOrder> FindAsync(long id, CancellationToken ct) =>
        await orders.FindAsync(id, ct) ?? throw new NotFoundException("Order was not found.");

    private static OrderItem RequireItem(GuestOrder order, long id) =>
        order.Items.SingleOrDefault(x => x.Id == id) ?? throw new NotFoundException("Order item was not found.");

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
}

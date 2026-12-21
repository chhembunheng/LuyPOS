using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Ordering.Infrastructure;

public sealed class FulfillmentRepository(LuyPosDbContext db) : IFulfillmentRepository
{
    public async Task LockStockAsync(CancellationToken ct) =>
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 2)", ct);

    public Task<Dictionary<long, Product>> ProductsAsync(long[] ids, CancellationToken ct) =>
        db.Products.Where(x => ids.Contains(x.Id)).ToDictionaryAsync(x => x.Id, ct);

    public async Task RouteAsync(GuestOrder order, CancellationToken ct)
    {
        var ids = order.Items.Select(x => x.StationId).OfType<long>().Distinct().ToArray();
        var eligible = await db.Set<PreparationStation>().AsNoTracking()
            .Where(x => x.IsActive && x.DeletedAt == null && (ids.Contains(x.Id) || x.Kind == StationKind.KITCHEN))
            .OrderBy(x => x.DisplayOrder).ThenBy(x => x.Id).ToListAsync(ct);
        var active = eligible.Select(x => x.Id).ToHashSet();
        var kitchen = eligible.FirstOrDefault(x => x.Kind == StationKind.KITCHEN)?.Id;
        var lines = order.Items.Where(x => x.Status != OrderStatus.CANCELLED).ToArray();
        foreach (var line in lines)
        {
            if (line.StationId.HasValue && !active.Contains(line.StationId.Value))
                throw new ConflictException($"The preparation station for {line.Name} is unavailable.");
        }
        if (kitchen is null && lines.Any(x => x.StationId is null))
            throw new ConflictException("Configure an active kitchen station for unrouted items.");
        foreach (var line in lines)
            line.StationId ??= kitchen;
    }

    public void RecordMovement(OrderStockMovement movement) => db.Add(movement);

    public Task<QueueStation[]> StationsAsync(long? employeeId, bool bar, CancellationToken ct) => db.Set<PreparationStation>().AsNoTracking()
        .Where(x => x.DeletedAt == null && x.IsActive && (x.Kind == StationKind.BAR) == bar &&
            (!employeeId.HasValue || x.Staff.Any(link => link.UserId == employeeId && link.DeletedAt == null)))
        .OrderBy(x => x.DisplayOrder).ThenBy(x => x.Id)
        .Select(x => new QueueStation(x.Id, x.Name, x.Kind.ToString())).ToArrayAsync(ct);

    public async Task<QueueItem[]> QueueAsync(long[]? stationIds, bool readyOnly, CancellationToken ct)
    {
        var rows = await (from item in db.Set<OrderItem>().AsNoTracking()
                          join order in db.Set<GuestOrder>() on item.OrderId equals order.Id
                          join session in db.Set<TableSession>() on order.TableSessionId equals session.Id
                          where item.DeletedAt == null && order.DeletedAt == null &&
                              (stationIds == null || item.StationId != null && stationIds.Contains(item.StationId.Value)) &&
                              (item.Status == OrderStatus.READY || !readyOnly &&
                                  (item.Status == OrderStatus.CONFIRMED || item.Status == OrderStatus.PREPARING))
                          orderby order.Id, item.Id
                          select new
                          {
                              Item = item, Number = session.Table.Number, OrderedAt = order.CreatedAt,
                              Modifiers = item.Modifiers.OrderBy(m => m.Id).Select(m => m.Name).ToArray()
                          }).ToArrayAsync(ct);
        return rows.Select(x => new QueueItem(x.Item.Id, x.Item.OrderId, x.Item.StationId ?? 0, $"#{x.Item.OrderId:D6}",
            x.Number, x.Item.Name, x.Item.NameKh, x.Item.VariantName, x.Item.Quantity, x.Item.Status.ToString(),
            x.Item.Instructions, x.Modifiers, x.OrderedAt ?? DateTime.UnixEpoch, x.Item.PreparingAt, x.Item.PreparationMinutes)).ToArray();
    }

    public Task<long?> ItemOrderAsync(long itemId, CancellationToken ct) => db.Set<OrderItem>().Where(x => x.Id == itemId && x.DeletedAt == null)
        .Select(x => (long?)x.OrderId).SingleOrDefaultAsync(ct);

    public Task<OrderHistoryEntry[]> HistoryAsync(long orderId, CancellationToken ct) => db.Set<OrderTransition>().AsNoTracking()
        .Where(x => x.OrderId == orderId && x.DeletedAt == null).OrderBy(x => x.Id)
        .Select(x => new OrderHistoryEntry(x.OrderItemId, x.EmployeeId, x.Status.ToString(), x.CreatedAt, x.Reason)).ToArrayAsync(ct);
}

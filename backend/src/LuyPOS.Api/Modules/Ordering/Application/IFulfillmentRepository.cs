using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

public interface IFulfillmentRepository
{
    Task LockStockAsync(CancellationToken ct);
    Task<Dictionary<long, Product>> ProductsAsync(long[] ids, CancellationToken ct);
    Task RouteAsync(GuestOrder order, CancellationToken ct);
    void RecordMovement(OrderStockMovement movement);
    Task<QueueStation[]> StationsAsync(long? employeeId, bool bar, CancellationToken ct);
    Task<QueueItem[]> QueueAsync(long[]? stationIds, bool readyOnly, CancellationToken ct);
    Task<long?> ItemOrderAsync(long itemId, CancellationToken ct);
    Task<OrderHistoryEntry[]> HistoryAsync(long orderId, CancellationToken ct);
}

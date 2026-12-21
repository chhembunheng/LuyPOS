using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

public interface IFulfillmentRepository
{
    Task RouteAsync(GuestOrder order, CancellationToken ct);
    Task<QueueStation[]> StationsAsync(long? employeeId, bool bar, CancellationToken ct);
    Task<QueueItem[]> QueueAsync(long[]? stationIds, bool readyOnly, CancellationToken ct);
    Task<long?> ItemOrderAsync(long itemId, CancellationToken ct);
    Task<OrderHistoryEntry[]> HistoryAsync(long orderId, CancellationToken ct);
}

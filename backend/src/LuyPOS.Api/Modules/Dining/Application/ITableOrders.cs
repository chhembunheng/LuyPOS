namespace LuyPOS.Api.Modules.Dining.Application;

public interface ITableOrders
{
    Task EnsureCanCloseAsync(long sessionId, CancellationToken ct);
    Task MergeAsync(long sourceId, long targetId, CancellationToken ct);
    Task<long[]> StationsAsync(long sessionId, CancellationToken ct);
}

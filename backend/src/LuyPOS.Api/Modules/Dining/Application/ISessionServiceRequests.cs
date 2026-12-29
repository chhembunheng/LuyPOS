using LuyPOS.Api.Modules.Dining.Domain;

namespace LuyPOS.Api.Modules.Dining.Application;

public interface ISessionServiceRequests
{
    Task RecordBillAsync(TableSessionGuest guest, CancellationToken ct);
    Task CancelBillAsync(long sessionId, CancellationToken ct);
    Task CloseAsync(long sessionId, long actor, CancellationToken ct);
    Task MergeAsync(long sourceId, long destinationId, long actor, CancellationToken ct);
}

using LuyPOS.Api.Modules.ServiceDesk.Domain;

namespace LuyPOS.Api.Modules.ServiceDesk.Application;

public interface IServiceDeskRepository
{
    Task<ServiceRequest?> FindAsync(long id, CancellationToken ct);
    Task<ServiceRequest?> RecentAsync(long sessionId, ServiceKind kind, DateTime cutoff, CancellationToken ct);
    Task<ServiceView[]> ListAsync(long? guestId, long? sessionId, CancellationToken ct);
    void Add(ServiceRequest request);
    Task SaveAsync(CancellationToken ct);
}

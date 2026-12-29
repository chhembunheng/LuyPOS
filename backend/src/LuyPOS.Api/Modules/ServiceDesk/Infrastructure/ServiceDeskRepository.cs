using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.ServiceDesk.Application;
using LuyPOS.Api.Modules.ServiceDesk.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.ServiceDesk.Infrastructure;

public sealed class ServiceDeskRepository(LuyPosDbContext db, TimeProvider clock) : IServiceDeskRepository, ISessionServiceRequests
{
    public Task<ServiceRequest?> FindAsync(long id, CancellationToken ct) => Requests.SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<ServiceRequest?> RecentAsync(long sessionId, ServiceKind kind, DateTime cutoff, CancellationToken ct) =>
        Requests.Where(x => x.TableSessionId == sessionId && x.Kind == kind &&
            (x.Status == ServiceStatus.PENDING || x.Status == ServiceStatus.ACKNOWLEDGED || x.FinishedAt > cutoff))
            .OrderByDescending(x => x.Id).FirstOrDefaultAsync(ct);

    public async Task<ServiceView[]> ListAsync(long? guestId, long? sessionId, CancellationToken ct)
    {
        var requests = Requests.AsNoTracking();
        if (guestId is { } guest)
            requests = requests.Where(x => x.GuestId == guest && x.TableSessionId == sessionId);
        else
            requests = requests.Where(x => x.Status == ServiceStatus.PENDING || x.Status == ServiceStatus.ACKNOWLEDGED);

        return await (from request in requests
                      join session in db.Set<TableSession>() on request.TableSessionId equals session.Id
                      orderby request.Id descending
                      select new ServiceView(request.Id, request.Kind.ToString(), request.Status.ToString(), request.Note,
                          session.Table!.Number, request.CreatedAt,
                          guestId == null ? db.Users.Where(u => u.Id == request.AcknowledgedByUserId).Select(u => u.Name).FirstOrDefault() : null,
                          guestId == null ? db.Users.Where(u => u.Id == request.HandledByUserId).Select(u => u.Name).FirstOrDefault() : null))
            .Take(guestId.HasValue ? 30 : 250).ToArrayAsync(ct);
    }

    public void Add(ServiceRequest request) => db.Add(request);
    public Task SaveAsync(CancellationToken ct) => db.SaveChangesAsync(ct);

    public async Task RecordBillAsync(TableSessionGuest guest, CancellationToken ct)
    {
        if (!await Pending(guest.TableSessionId).AnyAsync(x => x.Kind == ServiceKind.BILL, ct))
            Add(new ServiceRequest { TableSessionId = guest.TableSessionId, GuestId = guest.Id, Kind = ServiceKind.BILL });
    }

    public async Task CancelBillAsync(long sessionId, CancellationToken ct)
    {
        var requests = await Pending(sessionId).Where(x => x.Kind == ServiceKind.BILL).ToArrayAsync(ct);
        foreach (var request in requests)
            request.Finish(ServiceStatus.CANCELLED, null, clock.GetUtcNow().UtcDateTime);
    }

    public async Task CloseAsync(long sessionId, long actor, CancellationToken ct)
    {
        var pending = await Pending(sessionId).ToArrayAsync(ct);
        foreach (var request in pending)
            request.Finish(ServiceStatus.CANCELLED, actor, clock.GetUtcNow().UtcDateTime);
    }

    public async Task MergeAsync(long sourceId, long destinationId, long actor, CancellationToken ct)
    {
        var targetKinds = await Pending(destinationId).Select(x => x.Kind).ToListAsync(ct);
        var source = await Requests.Where(x => x.TableSessionId == sourceId).ToArrayAsync(ct);
        foreach (var request in source)
        {
            if (request.Status is ServiceStatus.PENDING or ServiceStatus.ACKNOWLEDGED && targetKinds.Contains(request.Kind))
                request.Finish(ServiceStatus.CANCELLED, actor, clock.GetUtcNow().UtcDateTime);
            request.TableSessionId = destinationId;
        }
    }

    private IQueryable<ServiceRequest> Requests => db.Set<ServiceRequest>().Where(x => x.DeletedAt == null);
    private IQueryable<ServiceRequest> Pending(long sessionId) => Requests.Where(x => x.TableSessionId == sessionId &&
        (x.Status == ServiceStatus.PENDING || x.Status == ServiceStatus.ACKNOWLEDGED));
}

using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.ServiceDesk.Domain;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.ServiceDesk.Application;

public sealed class ServiceDeskService(IDiningRepository dining, IServiceDeskRepository repository, IWorkspaceUpdates updates, TimeProvider clock, ITableSettlement settlement)
{
    public Task<ServiceView[]> QueueAsync(CancellationToken ct) => repository.ListAsync(null, null, ct);

    public async Task<ServiceView[]> MyRequestsAsync(long guestId, CancellationToken ct)
    {
        var guest = await RequireGuestAsync(guestId, ct);
        return await repository.ListAsync(guestId, guest.TableSessionId, ct);
    }

    public async Task<ServiceReceipt> CreateAsync(long guestId, CreateServiceRequest request, CancellationToken ct)
    {
        if (!Enum.TryParse<ServiceKind>(request.Kind, out var kind) || kind.ToString() != request.Kind || kind == ServiceKind.BILL)
            throw new RequestValidationException(["Choose a service request type. Use Request bill from the table bill page."]);
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        if (kind == ServiceKind.OTHER && note == null) throw new RequestValidationException(["Describe what you need."]);

        var (receipt, sessionId) = await dining.WriteAsync(async () =>
        {
            var guest = await RequireGuestAsync(guestId, ct);
            var prior = await repository.RecentAsync(guest.TableSessionId, kind, Now.AddSeconds(-30), ct);
            if (prior != null) return (new ServiceReceipt(kind.ToString(), prior.Status.ToString(), true), guest.TableSessionId);
            repository.Add(new ServiceRequest { TableSessionId = guest.TableSessionId, GuestId = guestId, Kind = kind, Note = note });
            await repository.SaveAsync(ct);
            return (new ServiceReceipt(kind.ToString(), ServiceStatus.PENDING.ToString(), false), guest.TableSessionId);
        }, ct);
        if (!receipt.AlreadyRequested) await updates.PublishAsync(new WorkspaceChange(sessionId, Service: true));
        return receipt;
    }

    public async Task ChangeAsync(long id, ServiceStatus status, long actor, bool isOwner, CancellationToken ct)
    {
        var sessionId = await dining.WriteAsync(async () =>
        {
            var request = await repository.FindAsync(id, ct) ?? throw new NotFoundException("Service request was not found.");
            if (request.Status == status && status != ServiceStatus.ACKNOWLEDGED) return request.TableSessionId;
            if (status == ServiceStatus.ACKNOWLEDGED) request.Acknowledge(actor, Now);
            else
            {
                if (status == ServiceStatus.COMPLETED && !isOwner && request.AcknowledgedByUserId != actor)
                    throw new ForbiddenException();
                request.Finish(status, actor, Now, isOwner);
                if (status == ServiceStatus.CANCELLED && request.Kind == ServiceKind.BILL &&
                    await settlement.SummaryAsync(request.TableSessionId, ct) is null)
                {
                    var session = await dining.SessionAsync(request.TableSessionId, Now, ct);
                    if (session?.Status == TableSessionStatus.BILL_REQUESTED)
                        session.Status = TableSessionStatus.OPEN;
                }
            }

            await repository.SaveAsync(ct);
            return request.TableSessionId;
        }, ct);
        await updates.PublishAsync(new WorkspaceChange(sessionId, Service: true, Tables: true));
    }

    private async Task<TableSessionGuest> RequireGuestAsync(long guestId, CancellationToken ct) =>
        await dining.ActiveGuestAsync(guestId, Now, ct) ?? throw new UnauthorizedAccessException();

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
}

using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.ServiceDesk.Domain;

public enum ServiceKind { CALL_WAITER, WATER, ICE, TISSUE, UTENSILS, BILL, OTHER }
public enum ServiceStatus { PENDING, ACKNOWLEDGED, COMPLETED, CANCELLED }

public sealed class ServiceRequest : AuditableEntity
{
    public long TableSessionId { get; set; }
    public long GuestId { get; set; }
    public ServiceKind Kind { get; set; }
    public ServiceStatus Status { get; set; }
    public string? Note { get; set; }
    public long? AcknowledgedByUserId { get; set; }
    public long? HandledByUserId { get; set; }
    public DateTime? AcknowledgedAt { get; set; }
    public DateTime? FinishedAt { get; set; }

    public void Acknowledge(long actor, DateTime now)
    {
        if (Status == ServiceStatus.ACKNOWLEDGED && AcknowledgedByUserId == actor) return;
        if (Status != ServiceStatus.PENDING) throw new ConflictException("This service request is already assigned or finished.");
        Status = ServiceStatus.ACKNOWLEDGED;
        AcknowledgedByUserId = actor;
        AcknowledgedAt = now;
    }

    public void Finish(ServiceStatus status, long? actor, DateTime now, bool allowUnacknowledged = false)
    {
        if (Status == status) return;
        if (Status is ServiceStatus.COMPLETED or ServiceStatus.CANCELLED ||
            (Status == ServiceStatus.PENDING && !allowUnacknowledged && status == ServiceStatus.COMPLETED))
            throw new ConflictException("This request cannot be finished from its current status.");
        Status = status;
        HandledByUserId = actor;
        FinishedAt = now;
    }
}

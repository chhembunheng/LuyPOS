using System.ComponentModel.DataAnnotations;

namespace LuyPOS.Api.Modules.ServiceDesk.Application;

public sealed record CreateServiceRequest([Required, StringLength(16)] string Kind, [StringLength(200)] string? Note);
public sealed record ServiceReceipt(string Kind, string Status, bool AlreadyRequested);
public sealed record ServiceView(long Id, string Kind, string Status, string? Note, string TableNumber, DateTime? CreatedAt,
    string? AcknowledgedBy, string? HandledBy);

using LuyPOS.Api.Modules.Identity.Domain.Entities;
using System.Globalization;

namespace LuyPOS.Api.Infrastructure.Persistence;

internal static class AccessChangeAudit
{
    public static AuditLog Create(long? actorId, string action, string key, long id) => new()
    {
        UserId = actorId,
        Action = action,
        Details = [new AuditLogDetail { KeyName = key, NewValue = id.ToString(CultureInfo.InvariantCulture) }]
    };
}

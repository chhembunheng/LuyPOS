using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain.Entities;

namespace LuyPOS.Api.Modules.Identity.Application;

public interface IRoleRepository
{
    Task<IEmployeeTransaction> LockAsync(CancellationToken ct);
    Task<Role[]> ListAsync(CancellationToken ct);
    Task<CapabilityNode[]> CatalogAsync(CancellationToken ct);
    Task<Role?> FindAsync(string code, CancellationToken ct);
    Task<bool> NameIsTakenAsync(string name, string? exceptCode, CancellationToken ct);
    Task<List<Permission>> PermissionsAsync(string[] codes, CancellationToken ct);
    Task EnableAsync(string[] codes, long actor, CancellationToken ct);
    void Add(Role role);
    void Audit(long actor, string action, Role role);
    Task SaveAsync(CancellationToken ct);
}

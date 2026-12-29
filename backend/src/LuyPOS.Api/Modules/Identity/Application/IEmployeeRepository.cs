using LuyPOS.Api.Modules.Identity.Domain.Entities;

namespace LuyPOS.Api.Modules.Identity.Application;

public interface IEmployeeRepository
{
    Task<IEmployeeTransaction> LockAsync(CancellationToken ct);
    Task<(List<User> Users, int Total)> ListAsync(string search, int page, int pageSize, bool allBranches, CancellationToken ct);
    Task<User?> FindAsync(long id, CancellationToken ct);
    Task<bool> IdentityInUseAsync(string name, string email, long? exceptId, CancellationToken ct);
    Task<Role?> RoleAsync(string code, CancellationToken ct);
    Task<List<Permission>> PermissionsAsync(string[] codes, CancellationToken ct);
    Task<int> ActiveOwnerCountAsync(CancellationToken ct);
    Task<bool> InCurrentBranchAsync(long id, CancellationToken ct);
    Task AssignCurrentBranchAsync(long id, CancellationToken ct);
    Task RevokeSessionsAsync(long id, CancellationToken ct);
    void Add(User user);
    void Audit(long? actorId, string action, long employeeId);
    Task SaveAsync(CancellationToken ct);
}

using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain.Entities;

namespace LuyPOS.Api.Modules.Identity.Application;

public interface IAuthRepository
{
    Task<IEmployeeTransaction> LockAsync(bool shared, CancellationToken ct);
    Task<User?> FindLoginAsync(string identifier, CancellationToken ct);
    Task<EmployeeSession?> GetEmployeeAsync(long userId, string sessionId, CancellationToken ct);
    Task AddSessionAsync(User user, string sessionId, string? ip, string? agent, CancellationToken ct);
    Task RevokeSessionAsync(long userId, string sessionId, CancellationToken ct);
    Task<User?> FindAccountAsync(long userId, string sessionId, CancellationToken ct);
    Task RevokeOtherSessionsAsync(long userId, string sessionId, CancellationToken ct);
    Task SaveAccountAsync(long userId, string action, CancellationToken ct);
}

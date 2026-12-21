using LuyPOS.Api.Modules.Identity.Application.Contracts;

namespace LuyPOS.Api.Modules.Identity.Application;

public interface IAuthService
{
    Task<UserLoginRespone> LoginAsync(UserLoginDto request, string? ip, string? agent, CancellationToken ct);
    Task LogoutAsync(long userId, string sessionId, CancellationToken ct);
}

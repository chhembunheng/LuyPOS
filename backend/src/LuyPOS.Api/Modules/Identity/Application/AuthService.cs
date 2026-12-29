using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;

namespace LuyPOS.Api.Modules.Identity.Application;

public sealed class AuthService(IAuthRepository repository, IConfiguration configuration) : IAuthService
{
    private readonly PasswordHasher<User> passwordHasher = new();

    public async Task<UserLoginRespone> LoginAsync(UserLoginDto request, string? ip, string? agent, CancellationToken ct)
    {
        await using var transaction = await repository.LockAsync(shared: true, ct);
        var user = await repository.FindLoginAsync(request.Username.Trim().ToLowerInvariant(), ct);
        if (user is null || !user.Enabled || EmployeeAccess.RoleOf(user) is null ||
            passwordHasher.VerifyHashedPassword(user, user.Password, request.Password) == PasswordVerificationResult.Failed)
            throw new UnauthorizedAccessException();

        var sessionId = Guid.NewGuid().ToString("N");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuration["AppSettings:JwtSecretKey"]!));
        var token = new JwtSecurityToken("LuyPOS", "LuyPOS.Employee",
            [new("user_id", user.Id.ToString(System.Globalization.CultureInfo.InvariantCulture)),
             new("sid", sessionId), new("token_type", "access")],
            expires: DateTime.UtcNow.AddHours(2),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        var serialized = new JwtSecurityTokenHandler().WriteToken(token);
        await repository.AddSessionAsync(user, sessionId, ip, agent, ct);
        await transaction.CommitAsync(ct);

        return new UserLoginRespone("Login successful.", true, user.Name)
        {
            Token = serialized,
            Roles = EmployeeAccess.RolesOf(user)
        };
    }

    public Task LogoutAsync(long userId, string sessionId, CancellationToken ct) =>
        repository.RevokeSessionAsync(userId, sessionId, ct);
}

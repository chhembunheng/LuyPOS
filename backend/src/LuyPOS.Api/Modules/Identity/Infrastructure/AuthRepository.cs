using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

public sealed class AuthRepository(LuyPosDbContext db) : IAuthRepository
{
    private static readonly string[] OwnerPermissionCodes = PermissionCatalog.All.ToArray();

    public Task<IEmployeeTransaction> LockAsync(bool shared, CancellationToken ct) =>
        EmployeeWriteLock.BeginAsync(db, shared, ct);

    public async Task<User?> FindLoginAsync(string identifier, CancellationToken ct)
    {
        var matches = await db.Users.AsNoTracking().Include(x => x.UserRoles).ThenInclude(x => x.Role)
            .Where(x => x.Name.ToLower() == identifier || x.Email.ToLower() == identifier)
            .Take(2).ToListAsync(ct);
        return matches.Count == 1 ? matches[0] : null;
    }

    public async Task<EmployeeSession?> GetEmployeeAsync(long userId, string sessionId, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().AsSingleQuery()
            .Include(x => x.Profile)
            .Include(x => x.UserRoles).ThenInclude(x => x.Role).ThenInclude(x => x.RolePermissions).ThenInclude(x => x.Permission)
            .Include(x => x.UserPermissions).ThenInclude(x => x.Permission)
            .SingleOrDefaultAsync(x => x.Id == userId && x.Enabled &&
                x.Sessions.Any(s => s.SessionId == sessionId && s.DeletedAt == null), ct);
        if (user is null)
            return null;

        var role = EmployeeAccess.RoleOf(user);
        if (role is null)
            return null;

        var permissions = role == PermissionCatalog.Owner
            ? await db.Permissions.Where(p => p.DeletedAt == null && OwnerPermissionCodes.Contains(p.Slug))
                .Select(p => p.Slug).OrderBy(p => p).ToArrayAsync(ct)
            : EmployeeAccess.EffectivePermissions(user);
        return new EmployeeSession(user.Id, user.Name, role, permissions, Avatar: AvatarRules.ContentType(user.Profile?.Avatar) is null ? null : user.Profile!.Avatar);
    }

    public async Task AddSessionAsync(User user, string sessionId, string? ip, string? agent, CancellationToken ct)
    {
        db.UserSessions.Add(new UserSession { UserId = user.Id, SessionId = sessionId });
        db.LoginHistories.Add(new LoginHistory
        {
            UserId = user.Id, IpAddress = ip, UserAgent = agent?[..Math.Min(agent.Length, 1000)],
            LoginAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync(ct);
    }

    public async Task RevokeSessionAsync(long userId, string sessionId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        await db.UserSessions.Where(x => x.UserId == userId && x.SessionId == sessionId && x.DeletedAt == null)
            .ExecuteUpdateAsync(x => x.SetProperty(s => s.DeletedAt, now).SetProperty(s => s.UpdatedAt, now), ct);
    }
    public Task<User?> FindAccountAsync(long userId, string sessionId, CancellationToken ct) =>
        db.Users.Include(x => x.Profile).Include(x => x.Translations.Where(t => t.DeletedAt == null && (t.Language.Code == "km" || t.Language.Code == "en"))).ThenInclude(t => t.Language)
            .Include(x => x.UserRoles).ThenInclude(x => x.Role)
            .ThenInclude(x => x.Translations.Where(t => t.DeletedAt == null && (t.Language.Code == "en" || t.Language.Code == "km"))).ThenInclude(t => t.Language)
            .SingleOrDefaultAsync(x => x.Id == userId && x.Enabled &&
                x.Sessions.Any(s => s.SessionId == sessionId && s.DeletedAt == null), ct);

    public async Task RevokeOtherSessionsAsync(long userId, string sessionId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        await db.UserSessions.Where(x => x.UserId == userId && x.SessionId != sessionId && x.DeletedAt == null)
            .ExecuteUpdateAsync(x => x.SetProperty(s => s.DeletedAt, now).SetProperty(s => s.UpdatedAt, now), ct);
        await db.RefreshTokens.Where(x => x.UserId == userId && !x.Revoked)
            .ExecuteUpdateAsync(x => x.SetProperty(t => t.Revoked, true).SetProperty(t => t.UpdatedAt, now), ct);
    }

    public Task SaveAccountAsync(long userId, string action, CancellationToken ct)
    {
        db.AuditLogs.Add(AccessChangeAudit.Create(userId, action, "employee_id", userId));
        return db.SaveChangesAsync(ct);
    }
}

internal static class EmployeeWriteLock
{
    public static async Task<IEmployeeTransaction> BeginAsync(LuyPosDbContext db, bool shared, CancellationToken ct)
    {
        var transaction = await db.Database.BeginTransactionAsync(ct);
        try
        {
            if (shared)
                await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock_shared(241017, 1)", ct);
            else
                await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 1)", ct);
            return new EmployeeTransaction(transaction);
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    private sealed class EmployeeTransaction(IDbContextTransaction transaction) : IEmployeeTransaction
    {
        public Task CommitAsync(CancellationToken cancellationToken) => transaction.CommitAsync(cancellationToken);
        public ValueTask DisposeAsync() => transaction.DisposeAsync();
    }
}

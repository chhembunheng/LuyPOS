using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

public sealed class EmployeeRepository(LuyPosDbContext db) : IEmployeeRepository
{
    public Task<IEmployeeTransaction> LockAsync(CancellationToken ct) => EmployeeWriteLock.BeginAsync(db, false, ct);

    public async Task<(List<User> Users, int Total)> ListAsync(string search, int page, int pageSize, bool allBranches, CancellationToken ct)
    {
        var filter = db.Users.AsNoTracking().Where(x => x.Name.ToLower().Contains(search) || x.Email.ToLower().Contains(search) || x.Translations.Any(t => t.DeletedAt == null && (t.FirstName.ToLower().Contains(search) || t.LastName.ToLower().Contains(search) || (t.LastName + " " + t.FirstName).ToLower().Contains(search))));
        if (!allBranches)
            filter = filter.Where(x => db.EmployeeBranches.Any(link => link.UserId == x.Id && link.BranchId == db.ActiveBranchId));
        var count = await filter.CountAsync(ct);
        var users = await WithAccess(filter).OrderBy(x => x.Name).ThenBy(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return (users, count);
    }

    public Task<User?> FindAsync(long id, CancellationToken ct) =>
        WithAccess(db.Users).SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<bool> IdentityInUseAsync(string name, string email, long? exceptId, CancellationToken ct)
    {
        var normalizedName = name.ToLowerInvariant();
        var normalizedEmail = email.ToLowerInvariant();
        return db.Users.AnyAsync(x => x.Id != exceptId &&
            (x.Name.ToLower() == normalizedName || x.Email.ToLower() == normalizedName ||
             x.Email.ToLower() == normalizedEmail || x.Name.ToLower() == normalizedEmail), ct);
    }

    public Task<Role?> RoleAsync(string code, CancellationToken ct) =>
        db.Roles.Include(x => x.Translations.Where(t => t.DeletedAt == null && (t.Language.Code == "en" || t.Language.Code == "km"))).ThenInclude(t => t.Language)
            .SingleOrDefaultAsync(x => x.Code == code && x.DeletedAt == null, ct);

    public Task<List<Permission>> PermissionsAsync(string[] codes, CancellationToken ct) =>
        db.Permissions.Where(x => x.DeletedAt == null && codes.Contains(x.Slug)).ToListAsync(ct);

    public Task<int> ActiveOwnerCountAsync(CancellationToken ct) =>
        db.Users.CountAsync(x => x.Enabled && x.UserRoles.Any(link =>
            link.DeletedAt == null && link.Role.DeletedAt == null && link.Role.Code == PermissionCatalog.Owner), ct);

    public Task<bool> InCurrentBranchAsync(long id, CancellationToken ct) =>
        db.EmployeeBranches.AnyAsync(x => x.UserId == id && x.BranchId == db.ActiveBranchId, ct);

    public async Task AssignCurrentBranchAsync(long id, CancellationToken ct)
    {
        if (!await InCurrentBranchAsync(id, ct))
            db.EmployeeBranches.Add(new EmployeeBranch { UserId = id, BranchId = db.ActiveBranchId });
    }

    public async Task RevokeSessionsAsync(long id, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        await db.UserSessions.Where(x => x.UserId == id && x.DeletedAt == null)
            .ExecuteUpdateAsync(x => x.SetProperty(s => s.DeletedAt, now).SetProperty(s => s.UpdatedAt, now), ct);
    }

    public void Add(User user) => db.Users.Add(user);

    public void Audit(long? actorId, string action, long employeeId) =>
        db.AuditLogs.Add(AccessChangeAudit.Create(actorId, action, "employee_id", employeeId));

    public Task SaveAsync(CancellationToken ct) => db.SaveChangesAsync(ct);

    private static IQueryable<User> WithAccess(IQueryable<User> query) => query
        .Include(x => x.Translations.Where(t => t.DeletedAt == null && (t.Language.Code == "km" || t.Language.Code == "en"))).ThenInclude(t => t.Language)
        .Include(x => x.UserRoles.Where(link => link.DeletedAt == null)).ThenInclude(x => x.Role)
            .ThenInclude(x => x.Translations.Where(t => t.DeletedAt == null && (t.Language.Code == "en" || t.Language.Code == "km"))).ThenInclude(t => t.Language)
        .Include(x => x.UserPermissions.Where(link => link.DeletedAt == null)).ThenInclude(x => x.Permission);
}

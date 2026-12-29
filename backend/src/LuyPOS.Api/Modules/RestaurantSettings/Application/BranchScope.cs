using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.RestaurantSettings.Application;

public sealed record BranchOption(long Id, string Code, string Name);

public sealed class BranchScope(LuyPosDbContext db, IDiningCredentials credentials)
{
    public const string Header = "X-LuyPOS-Branch";
    private bool qrScoped;

    public IQueryable<Branch> Accessible(long employeeId, string role) =>
        db.Branches.AsNoTracking().Where(branch => branch.IsActive && (role == PermissionCatalog.Owner ||
            db.EmployeeBranches.Any(link => link.UserId == employeeId && link.BranchId == branch.Id)));

    public Task<BranchOption[]> OptionsAsync(long employeeId, string role, CancellationToken ct) =>
        Accessible(employeeId, role).OrderBy(x => x.Id).Select(x => new BranchOption(x.Id, x.Code, x.Name)).ToArrayAsync(ct);

    public async Task<bool> SelectEmployeeAsync(EmployeeSession employee, string? requested, CancellationToken ct)
    {
        if (qrScoped) return true;
        var branches = Accessible(employee.Id, employee.Role);
        if (!string.IsNullOrWhiteSpace(requested))
        {
            if (!long.TryParse(requested, out var id) || !await branches.AnyAsync(x => x.Id == id, ct))
                return false;
            db.ActiveBranchId = id;
            return true;
        }
        var defaultId = await branches.OrderBy(x => x.Id).Select(x => (long?)x.Id).FirstOrDefaultAsync(ct);
        if (defaultId is null) return false;
        db.ActiveBranchId = defaultId.Value;
        return true;
    }

    public async Task<bool> CanAccessAsync(long employeeId, string role, long branchId, CancellationToken ct) =>
        await Accessible(employeeId, role).AnyAsync(x => x.Id == branchId, ct);

    public async Task ScopeQrAsync(string kind, string token, CancellationToken ct)
    {
        qrScoped = true;
        var id = kind == "tables"
            ? await db.Set<TableQrCode>().IgnoreQueryFilters().AsNoTracking()
                .Where(x => x.PublicToken == token && x.RevokedAt == null && x.DeletedAt == null)
                .Select(x => (long?)EF.Property<long>(x, "BranchId")).SingleOrDefaultAsync(ct)
            : await db.Set<TableSession>().IgnoreQueryFilters().AsNoTracking()
                .Where(x => x.OrderingToken == token && x.DeletedAt == null)
                .Select(x => (long?)EF.Property<long>(x, "BranchId")).SingleOrDefaultAsync(ct);
        db.ActiveBranchId = id.HasValue && await db.Branches.AnyAsync(x => x.Id == id && x.IsActive, ct) ? id.Value : 0;
    }

    public async Task<bool> ScopeGuestAsync(string credential, CancellationToken ct)
    {
        if (credential.Length != 64 || !credential.All(Uri.IsHexDigit)) return false;
        var hash = credentials.HashGuestCredential(credential);
        var id = await db.Set<TableSessionGuest>().IgnoreQueryFilters().AsNoTracking()
            .Where(x => x.TokenHash == hash && x.RevokedAt == null && x.DeletedAt == null)
            .Select(x => (long?)EF.Property<long>(x, "BranchId")).SingleOrDefaultAsync(ct);
        if (id is null || (qrScoped && db.ActiveBranchId != id) ||
            !await db.Branches.AnyAsync(x => x.Id == id && x.IsActive, ct)) return false;
        db.ActiveBranchId = id.Value;
        return true;
    }
}

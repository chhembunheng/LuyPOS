using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Infrastructure;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.RestaurantSettings.Application;

public sealed record BranchRequest([Required, RegularExpression("^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$")] string Code,
    [Required, StringLength(120)] string Name, [StringLength(255)] string? Address, bool IsActive = true);
public sealed record BranchEmployee(long Id, string Username, bool Enabled, string? DisplayName = null, string? DisplayNameEn = null);
public sealed record BranchAssignments(BranchEmployee[] Employees, long[] EmployeeIds);
public sealed record BranchAssignmentsRequest([Required, MaxLength(500)] long[] EmployeeIds);

public sealed class BranchService(LuyPosDbContext db)
{
    public Task<Branch[]> ListAsync(CancellationToken ct) => db.Branches.AsNoTracking().OrderBy(x => x.Id).ToArrayAsync(ct);

    public async Task<Branch> SaveAsync(long? id, BranchRequest request, long actor, CancellationToken ct)
    {
        await using var transaction = await EmployeeWriteLock.BeginAsync(db, false, ct);
        var branch = id.HasValue ? await FindAsync(id.Value, ct) : new Branch();
        var code = request.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(request.Name))
            throw new RequestValidationException(["Provide a branch name."]);
        if (await db.Branches.AnyAsync(x => x.Id != branch.Id && x.Code == code, ct))
            throw new ConflictException("That branch code is already in use.");
        if (!request.IsActive && branch.Id == Branch.MainId)
            throw new ConflictException("The main branch must remain active.");
        if (!request.IsActive && branch.Id != 0)
        {
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 3)", ct);
            await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 2)", ct);
            if (await db.Set<TableSession>().IgnoreQueryFilters().AnyAsync(x => EF.Property<long>(x, "BranchId") == branch.Id &&
                    x.DeletedAt == null && (x.Status == TableSessionStatus.OPEN || x.Status == TableSessionStatus.BILL_REQUESTED), ct) ||
                await db.Set<CashierShift>().IgnoreQueryFilters().AnyAsync(x => EF.Property<long>(x, "BranchId") == branch.Id && x.ClosedAt == null, ct))
                throw new ConflictException("Close active orders and cashier shifts before disabling this branch.");
            if (await db.EmployeeBranches.AnyAsync(x => x.BranchId == branch.Id && db.Users.Any(user => user.Id == x.UserId && user.Enabled) &&
                !db.EmployeeBranches.Any(other => other.UserId == x.UserId && other.BranchId != branch.Id && other.Branch.IsActive), ct))
                throw new ConflictException("Assign employees to another active branch before disabling this branch.");
        }
        branch.Code = code;
        branch.Name = request.Name.Trim();
        branch.Address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();
        branch.IsActive = request.IsActive;
        if (!id.HasValue) db.Branches.Add(branch);
        await db.SaveChangesAsync(ct);
        if (!id.HasValue)
        {
            var previous = db.ActiveBranchId;
            db.ActiveBranchId = branch.Id;
            try
            {
                db.AddRange(
                    new PreparationStation { Name = "Kitchen", NameKh = "ផ្ទះបាយ", Code = "KITCHEN", Kind = StationKind.KITCHEN },
                    new PreparationStation { Name = "Bar", NameKh = "បារ", Code = "BAR", Kind = StationKind.BAR, DisplayOrder = 1 },
                    new PreparationStation { Name = "Dessert", NameKh = "បង្អែម", Code = "DESSERT", Kind = StationKind.DESSERT, DisplayOrder = 2 });
                await db.SaveChangesAsync(ct);
            }
            finally { db.ActiveBranchId = previous; }
        }
        db.AuditLogs.Add(AccessChangeAudit.Create(actor, id.HasValue ? "branch.update" : "branch.create", "branch_id", branch.Id));
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return branch;
    }

    public async Task<BranchAssignments> AssignmentsAsync(long id, CancellationToken ct)
    {
        await FindAsync(id, ct);
        var employees = await db.Users.AsNoTracking().Where(x =>
                !x.UserRoles.Any(link => link.DeletedAt == null && link.Role.DeletedAt == null && link.Role.Code == PermissionCatalog.Owner))
            .OrderBy(x => x.Name).Select(x => new BranchEmployee(x.Id, x.Name, x.Enabled,
                x.Translations.Where(t => t.DeletedAt == null && t.Language.Code == "km").Select(t => t.LastName + " " + t.FirstName).FirstOrDefault(),
                x.Translations.Where(t => t.DeletedAt == null && t.Language.Code == "en").Select(t => t.LastName + " " + t.FirstName).FirstOrDefault())).ToArrayAsync(ct);
        var assigned = await db.EmployeeBranches.Where(x => x.BranchId == id).Select(x => x.UserId).ToArrayAsync(ct);
        return new BranchAssignments(employees, assigned);
    }

    public async Task<BranchAssignments> AssignAsync(long id, BranchAssignmentsRequest request, long actor, CancellationToken ct)
    {
        await using var transaction = await EmployeeWriteLock.BeginAsync(db, false, ct);
        var current = await AssignmentsAsync(id, ct);
        var proposed = request.EmployeeIds.ToHashSet();
        if (proposed.Count != request.EmployeeIds.Length || !proposed.IsSubsetOf(current.Employees.Select(x => x.Id)))
            throw new RequestValidationException(["Choose valid, distinct employees."]);
        var links = await db.EmployeeBranches.Where(x => x.BranchId == id).ToArrayAsync(ct);
        var removals = links.Where(x => !proposed.Contains(x.UserId)).ToArray();
        var removedIds = removals.Select(x => x.UserId).ToArray();
        if (await db.Users.AnyAsync(user => removedIds.Contains(user.Id) && user.Enabled &&
            !user.UserRoles.Any(link => link.DeletedAt == null && link.Role.DeletedAt == null && link.Role.Code == PermissionCatalog.Owner) &&
            !db.EmployeeBranches.Any(link => link.UserId == user.Id && link.BranchId != id && link.Branch.IsActive), ct))
            throw new ConflictException("An active employee needs at least one active branch.");
        db.EmployeeBranches.RemoveRange(removals);
        db.EmployeeBranches.AddRange(proposed.Except(current.EmployeeIds).Select(employeeId => new EmployeeBranch { BranchId = id, UserId = employeeId }));
        db.AuditLogs.Add(AccessChangeAudit.Create(actor, "branch.assign", "branch_id", id));
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new BranchAssignments(current.Employees, proposed.Order().ToArray());
    }

    private async Task<Branch> FindAsync(long id, CancellationToken ct) =>
        await db.Branches.SingleOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("Branch was not found.");
}

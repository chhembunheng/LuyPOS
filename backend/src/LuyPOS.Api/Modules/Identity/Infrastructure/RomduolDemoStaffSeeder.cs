using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

internal static class RomduolDemoStaffSeeder
{
    private sealed record DemoEmployee(string RoleCode, string RoleName, string RoleKh, string Username,
        string FirstEn, string LastEn, string FirstKh, string LastKh);

    private static readonly DemoEmployee[] Employees =
    [
        new("CUSTOM_7a1926be0b324a158c6d55fa9b0f1001", "Manager", "អ្នកគ្រប់គ្រង", "manager", "Sophea", "Chan", "សុភា", "ចាន់"),
        new("CUSTOM_7a1926be0b324a158c6d55fa9b0f1002", "Cashier", "បេឡាករ", "cashier", "Lina", "Sok", "លីណា", "សុខ"),
        new("CUSTOM_7a1926be0b324a158c6d55fa9b0f1003", "Waiter", "បុគ្គលិកបម្រើ", "waiter", "Visal", "Heng", "វិសាល", "ហេង"),
        new("CUSTOM_7a1926be0b324a158c6d55fa9b0f1004", "Kitchen", "ចុងភៅ", "kitchen", "Sovann", "Chea", "សុវណ្ណ", "ជា"),
        new("CUSTOM_7a1926be0b324a158c6d55fa9b0f1005", "Bartender", "បុគ្គលិកបារ", "bartender", "Rattana", "Ly", "រតនា", "លី"),
        new("CUSTOM_7a1926be0b324a158c6d55fa9b0f1006", "Inventory Staff", "បុគ្គលិកស្តុក", "inventory", "Pisey", "Kong", "ពិសី", "គង់")
    ];

    public static async Task SeedAsync(LuyPosDbContext db, IConfiguration configuration, bool production,
        Language english, Language khmer, CancellationToken ct)
    {
        var password = configuration["Bootstrap:DemoStaff:Password"];
        if (production || string.IsNullOrWhiteSpace(password) ||
            !await db.RestaurantSettings.AnyAsync(x => x.Id == RestaurantSetting.SingletonId && x.NameEn == "Romduol Eatery", ct))
            return;
        if (!EmployeeRules.ValidPassword(password))
            throw new InvalidOperationException("Demo staff password must contain 8 to 128 characters.");
        if (!await db.Branches.AnyAsync(x => x.Id == Branch.MainId && x.IsActive, ct))
            throw new InvalidOperationException("The main branch must be active before demo staff can be seeded.");

        var permissions = await db.Permissions.Where(x => x.DeletedAt == null).ToDictionaryAsync(x => x.Slug, ct);
        var hasher = new PasswordHasher<User>();

        foreach (var demo in Employees)
        {
            var email = $"{demo.Username}@romduol.example";
            // Existing accounts are left intact, including their passwords, roles and station assignments.
            if (await db.Users.AnyAsync(x => x.Name.ToLower() == demo.Username || x.Email.ToLower() == email, ct))
                continue;

            var role = await db.Roles.Include(x => x.RolePermissions).SingleOrDefaultAsync(x => x.Code == demo.RoleCode, ct);
            if (role is null)
            {
                role = new Role
                {
                    Code = demo.RoleCode,
                    Translations =
                    [
                        new RoleTranslation { LanguageId = english.Id, Name = demo.RoleName },
                        new RoleTranslation { LanguageId = khmer.Id, Name = demo.RoleKh }
                    ]
                };
                db.Roles.Add(role);
            }
            if (role.DeletedAt is not null)
                continue;

            // A new role or migration-created role without any grants receives its preset once.
            if (role.RolePermissions.Count == 0)
            {
                foreach (var slug in PermissionCatalog.Presets[demo.RoleName].Where(CapabilityTree.IsAssignable))
                    if (permissions.TryGetValue(slug, out var permission))
                        role.RolePermissions.Add(new RolePermission { PermissionId = permission.Id });
            }

            var user = new User
            {
                Name = demo.Username,
                Email = email,
                Enabled = true,
                UserRoles = [new UserRole { Role = role }],
                Translations =
                [
                    new UserTranslation { LanguageId = english.Id, FirstName = demo.FirstEn, LastName = demo.LastEn },
                    new UserTranslation { LanguageId = khmer.Id, FirstName = demo.FirstKh, LastName = demo.LastKh }
                ]
            };
            user.Password = hasher.HashPassword(user, password);
            db.Users.Add(user);
            await db.SaveChangesAsync(ct);

            db.EmployeeBranches.Add(new EmployeeBranch { UserId = user.Id, BranchId = Branch.MainId });
            if (demo.RoleName is "Kitchen" or "Bartender")
            {
                var stations = await db.Set<PreparationStation>().Where(x => x.IsActive && x.DeletedAt == null &&
                    (demo.RoleName == "Bartender" ? x.Kind == StationKind.BAR : x.Kind != StationKind.BAR)).ToArrayAsync(ct);
                foreach (var station in stations)
                    db.Add(new StaffStation { StationId = station.Id, UserId = user.Id });
            }
            db.AuditLogs.Add(AccessChangeAudit.Create(null, "employee.demo.seed", "employee_id", user.Id));
            await db.SaveChangesAsync(ct);
        }
    }
}

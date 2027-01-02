using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Identity.Infrastructure;

public static class StartupDataSeeder
{
    public static async Task SeedAsync(LuyPosDbContext db, IConfiguration configuration, bool production, CancellationToken ct = default)
    {
        await using var transaction = await EmployeeWriteLock.BeginAsync(db, false, ct);
        var language = await EnsureLanguageAsync(db, "en", "English", "English", ct);
        var khmer = await EnsureLanguageAsync(db, "km", "Khmer", "ខ្មែរ", ct);

        var owner = await EnsureRoleAsync(db, PermissionCatalog.Owner, "Owner", language, ct);
        var staff = await EnsureRoleAsync(db, PermissionCatalog.Staff, "Staff", language, ct);

        var slugs = PermissionCatalog.All.ToArray();
        var known = await db.Permissions.Where(x => slugs.Contains(x.Slug)).ToDictionaryAsync(x => x.Slug, ct);
        foreach (var slug in PermissionCatalog.All)
        {
            if (CapabilityTree.RequiresActivation(slug))
            {
                if (!known.ContainsKey(slug))
                    db.Permissions.Add(new Permission { Slug = slug, DeletedAt = production ? DateTime.UtcNow : null });
                continue;
            }
            if (production && slug == PermissionCatalog.ManualKhqr)
            {
                if (!known.ContainsKey(slug))
                    db.Permissions.Add(new Permission { Slug = slug, DeletedAt = DateTime.UtcNow });
                continue;
            }
            if (known.TryGetValue(slug, out var permission))
                permission.DeletedAt = null;
            else
                db.Permissions.Add(new Permission { Slug = slug });
        }

        await db.SaveChangesAsync(ct);
        await EnsureRoleTranslationAsync(db, owner, khmer, "ម្ចាស់ហាង", ct);
        await EnsureRoleTranslationAsync(db, staff, khmer, "បុគ្គលិក", ct);
        await db.SaveChangesAsync(ct);
        await CapabilityCatalogSeeder.SeedAsync(db, language, ct);
        await BootstrapOwnerAsync(db, configuration.GetSection("Bootstrap:Owner"), owner, ct);
        await RomduolDemoStaffSeeder.SeedAsync(db, configuration, production, language, khmer, ct);
        await transaction.CommitAsync(ct);
    }

    private static async Task BootstrapOwnerAsync(LuyPosDbContext db, IConfiguration section, Role role, CancellationToken ct)
    {
        // A previously bootstrapped installation never re-applies bootstrap credentials.
        if (await db.UserRoles.AnyAsync(x => x.RoleId == role.Id, ct) ||
            !section.GetChildren().Any(x => !string.IsNullOrWhiteSpace(x.Value)))
            return;

        var password = section["Password"];
        if (!EmployeeRules.ValidPassword(password))
            throw new InvalidOperationException("Bootstrap owner requires a password of 8 to 128 characters.");

        var repository = new EmployeeRepository(db);
        User user;
        if (!string.IsNullOrWhiteSpace(section["ExistingUserId"]) && section.GetValue<long?>("ExistingUserId") is { } id)
        {
            user = await repository.FindAsync(id, ct)
                ?? throw new InvalidOperationException("The configured bootstrap employee ID does not exist.");
            if (await repository.IdentityInUseAsync(user.Name, user.Email, user.Id, ct))
                throw new InvalidOperationException("Resolve the legacy account's ambiguous username or email before bootstrap.");
            await repository.RevokeSessionsAsync(id, ct);
        }
        else
        {
            var name = section["Username"]?.Trim() ?? "";
            var email = section["Email"]?.Trim().ToLowerInvariant() ?? "";
            EmployeeRules.ValidateIdentity(name, email);
            if (await repository.IdentityInUseAsync(name, email, null, ct))
                throw new InvalidOperationException("Bootstrap identity is already in use. Use a new identity or explicitly select an existing user ID.");

            user = new User { Name = name, Email = email };
            repository.Add(user);
        }

        user.Password = new PasswordHasher<User>().HashPassword(user, password!);
        user.Enabled = true;
        user.UserRoles.Add(new UserRole { Role = role });
        await repository.SaveAsync(ct);
        repository.Audit(null, "employee.owner.bootstrap", user.Id);
        await repository.SaveAsync(ct);
    }

    private static async Task<Language> EnsureLanguageAsync(LuyPosDbContext db, string code, string name, string native, CancellationToken ct)
    {
        var existing = await db.Languages.SingleOrDefaultAsync(x => x.Code == code, ct);
        if (existing is not null)
            return existing;

        var language = new Language
        {
            Code = code, Name = name, NativeName = native, IsActive = true,
            IsDefault = code == "en" && !await db.Languages.AnyAsync(ct)
        };
        db.Languages.Add(language);
        await db.SaveChangesAsync(ct);
        return language;
    }

    private static async Task<Role> EnsureRoleAsync(LuyPosDbContext db, string code, string label, Language language, CancellationToken ct)
    {
        var role = await db.Roles.SingleOrDefaultAsync(x => x.Code == code, ct);
        if (role is not null)
            return role;
        role = new Role { Code = code, Translations = [new RoleTranslation { LanguageId = language.Id, Name = label }] };
        db.Roles.Add(role);
        return role;
    }

    private static async Task EnsureRoleTranslationAsync(LuyPosDbContext db, Role role, Language language, string label, CancellationToken ct)
    {
        if (!await db.RoleTranslations.AnyAsync(x => x.RoleId == role.Id && x.LanguageId == language.Id && x.DeletedAt == null, ct))
            db.RoleTranslations.Add(new RoleTranslation { RoleId = role.Id, LanguageId = language.Id, Name = label });
    }
}
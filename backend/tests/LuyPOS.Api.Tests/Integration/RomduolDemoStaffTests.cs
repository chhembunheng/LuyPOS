using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Infrastructure;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Romduol_demo_staff_seed_creates_bilingual_roles_and_employees_without_resetting_access()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var settings = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        var save = await owner.PutAsJsonAsync("/api/settings", settings with { NameEn = "Romduol Eatery", NameKh = "ភោជនីយដ្ឋានរំដួល" });
        Assert.Equal(HttpStatusCode.OK, save.StatusCode);

        var password = NewPassword();
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Bootstrap:DemoStaff:Password"] = password
        }).Build();
        var connection = new NpgsqlConnectionStringBuilder(adminConnection!) { Database = databaseName }.ConnectionString;
        await using (var db = new LuyPosDbContext(new DbContextOptionsBuilder<LuyPosDbContext>().UseNpgsql(connection).Options))
        {
            await StartupDataSeeder.SeedAsync(db, configuration, true);
            Assert.Single(await db.Users.ToArrayAsync());
            await StartupDataSeeder.SeedAsync(db, configuration, false);
            Assert.Equal(7, await db.Users.CountAsync());
            Assert.Equal(8, await db.Roles.CountAsync(x => x.DeletedAt == null));
            var hashes = await db.Users.AsNoTracking().ToDictionaryAsync(x => x.Name, x => x.Password);
            configuration["Bootstrap:DemoStaff:Password"] = NewPassword();
            await StartupDataSeeder.SeedAsync(db, configuration, false);
            Assert.Equal(7, await db.Users.CountAsync());
            Assert.All(await db.Users.AsNoTracking().ToArrayAsync(), user => Assert.Equal(hashes[user.Name], user.Password));
        }

        var expected = new[] {
            ("manager", "Manager", "អ្នកគ្រប់គ្រង", "Chan Sophea", "ចាន់ សុភា"),
            ("cashier", "Cashier", "បេឡាករ", "Sok Lina", "សុខ លីណា"),
            ("waiter", "Waiter", "បុគ្គលិកបម្រើ", "Heng Visal", "ហេង វិសាល"),
            ("kitchen", "Kitchen", "ចុងភៅ", "Chea Sovann", "ជា សុវណ្ណ"),
            ("bartender", "Bartender", "បុគ្គលិកបារ", "Ly Rattana", "លី រតនា"),
            ("inventory", "Inventory Staff", "បុគ្គលិកស្តុក", "Kong Pisey", "គង់ ពិសី"),
        };

        var roles = (await owner.GetFromJsonAsync<RoleSummary[]>("/api/roles"))!;
        foreach (var (username, roleName, roleKh, nameEn, nameKh) in expected)
        {
            using var staff = await LoginAsync(username, password);
            var session = (await staff.GetFromJsonAsync<EmployeeSession>("/api/auth/me"))!;
            var profile = (await staff.GetFromJsonAsync<AccountProfile>("/api/auth/account"))!;
            var role = roles.Single(x => x.Name == roleName);
            Assert.Equal(role.Code, session.Role);
            Assert.Equal(roleKh, role.NameKh);
            Assert.Equal(nameEn, profile.DisplayNameEn);
            Assert.Equal(nameKh, profile.DisplayName);
            Assert.Equal(1, session.BranchId);
            Assert.Equal(role.Permissions.Order(), session.Permissions.Order());
            Assert.DoesNotContain("role.manage", session.Permissions);
            Assert.DoesNotContain("branch.assign", session.Permissions);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/roles")).StatusCode);
        }

        using var kitchen = await LoginAsync("kitchen", password);
        using var bar = await LoginAsync("bartender", password);
        Assert.NotEmpty((await kitchen.GetFromJsonAsync<LuyPOS.Api.Modules.Ordering.Application.Contracts.PreparationQueue>("/api/preparation/kitchen"))!.Stations);
        Assert.NotEmpty((await bar.GetFromJsonAsync<LuyPOS.Api.Modules.Ordering.Application.Contracts.PreparationQueue>("/api/preparation/bar"))!.Stations);
        Assert.Equal(HttpStatusCode.Forbidden, (await kitchen.GetAsync("/api/preparation/bar")).StatusCode);

        var employees = (await owner.GetFromJsonAsync<EmployeePage>("/api/employees?search=" + Uri.EscapeDataString("លីណា")))!;
        Assert.Equal("cashier", Assert.Single(employees.Items).Username);
        Assert.Equal("Sok Lina", employees.Items[0].DisplayNameEn);
    }
}

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests : IAsyncLifetime
{
    private const string Owner = "phaseone-owner";
    private static readonly string OwnerPassword = NewPassword();
    private readonly string databaseName = "luypos_test_" + Guid.NewGuid().ToString("N");
    private string? adminConnection;
    private WebApplication? app;
    private HttpClient client = null!;

    [PostgresFact]
    public async Task Employee_inherits_multiple_roles_and_loses_removed_role_permissions()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var products = await CreateAsync<RoleSummary>(owner, "/api/roles", new RoleRequest("Catalog Reader", ["product.view"]));
        var tables = await CreateAsync<RoleSummary>(owner, "/api/roles", new RoleRequest("Table Reader", ["table.view"]));
        var password = NewPassword();
        var employee = await CreateAsync<EmployeeResponse>(owner, "/api/employees",
            new EmployeeCreateRequest("dual-role", "dual-role@example.test", password, products.Code, [],
                Roles: [products.Code, tables.Code]));
        Assert.Equal(2, employee.Roles!.Length);
        using var staff = await LoginAsync(employee.Username, password);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync("/api/products")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync("/api/tables")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync($"/api/employees/{employee.Id}/access",
            new EmployeeAccessRequest(null, [], Roles: ["OWNER", tables.Code]))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/employees/{employee.Id}/access",
            new EmployeeAccessRequest(null, [], Roles: [products.Code]))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/tables")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync("/api/products")).StatusCode);
    }

    [PostgresFact]
    public async Task Product_and_settings_require_authentication_and_existing_products_survive_upgrade()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/products")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/settings")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsJsonAsync("/api/auth/register", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login",
            new { username = Owner, password = "invalid" })).StatusCode);

        using var owner = await LoginAsync(Owner, OwnerPassword);
        using var products = JsonDocument.Parse(await owner.GetStringAsync("/api/products"));
        var legacy = Assert.Single(products.RootElement.EnumerateArray());
        Assert.Equal("LEGACY", legacy.GetProperty("sku").GetString());
        Assert.Equal(2m, legacy.GetProperty("costPrice").GetDecimal());
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/openapi/v1.json")).StatusCode);
    }

    [PostgresFact]
    public async Task Custom_role_grants_apply_live_and_employee_denials_override_inheritance()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        using var catalog = JsonDocument.Parse(await owner.GetStringAsync("/api/roles/catalog"));
        Assert.Equal("MODULE", catalog.RootElement[0].GetProperty("kind").GetString());
        Assert.Contains("PAGE_ACTION", catalog.RootElement.GetRawText());
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/roles",
            new RoleRequest("Invalid Grant", ["role.manage"]))).StatusCode);

        var createRole = await owner.PostAsJsonAsync("/api/roles", new RoleRequest("Floor Lead", ["product.view", "product.update"]));
        Assert.Equal(HttpStatusCode.Created, createRole.StatusCode);
        var role = (await createRole.Content.ReadFromJsonAsync<RoleSummary>())!;
        var staffPassword = NewPassword();
        var create = await owner.PostAsJsonAsync("/api/employees",
            new EmployeeCreateRequest("floor-lead", "lead@example.test", staffPassword, role.Code, []));
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var employee = (await create.Content.ReadFromJsonAsync<EmployeeResponse>())!;
        using var staff = await LoginAsync(employee.Username, staffPassword);
        using var products = JsonDocument.Parse(await staff.GetStringAsync("/api/products"));
        var product = Assert.Single(products.RootElement.EnumerateArray());
        Assert.False(product.TryGetProperty("costPrice", out _));
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/roles")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/settings")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync("/api/products/" + product.GetProperty("id"),
            new { sku = "LEGACY", name = "Legacy Product", unitPrice = 5, costPrice = 99, isActive = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PutAsJsonAsync($"/api/employees/{employee.Id}/access",
            new EmployeeAccessRequest(null, [], "OWNER"))).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/roles/{role.Code}",
            new RoleRequest("Floor Lead", ["setting.manage"]))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/products")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync("/api/settings")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/employees/{employee.Id}/access",
            new EmployeeAccessRequest(null, ["product.view"], ExcludedPermissions: ["setting.manage"]))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/settings")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync("/api/products")).StatusCode);
    }

    [PostgresFact]
    public async Task Staff_and_custom_roles_can_be_edited_but_owner_and_administrator_are_protected()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var roles = (await owner.GetFromJsonAsync<RoleSummary[]>("/api/roles"))!;
        Assert.True(Assert.Single(roles, role => role.Code == "OWNER").IsProtected);
        var staff = Assert.Single(roles, role => role.Code == "STAFF");
        Assert.True(staff.IsBuiltIn);
        Assert.False(staff.IsProtected);
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.PutAsJsonAsync("/api/roles/OWNER",
            new RoleRequest("Owner", ["dashboard.view"]))).StatusCode);

        var update = await owner.PutAsJsonAsync("/api/roles/STAFF", new RoleRequest("Staff", ["dashboard.view", "table.view"]));
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        var updated = (await update.Content.ReadFromJsonAsync<RoleSummary>())!;
        Assert.Equal(new[] { "dashboard.view", "table.view" }, updated.Permissions);
        var password = NewPassword();
        Assert.Equal(HttpStatusCode.Created, (await owner.PostAsJsonAsync("/api/employees",
            new EmployeeCreateRequest("table-staff", "table-staff@example.test", password, "STAFF", []))).StatusCode);
        using var assignedStaff = await LoginAsync("table-staff", password);
        Assert.Equal(HttpStatusCode.OK, (await assignedStaff.GetAsync("/api/tables")).StatusCode);

        var administrator = await owner.PostAsJsonAsync("/api/roles", new RoleRequest("Administrator", ["dashboard.view"]));
        Assert.Equal(HttpStatusCode.Created, administrator.StatusCode);
        var protectedRole = (await administrator.Content.ReadFromJsonAsync<RoleSummary>())!;
        Assert.True(protectedRole.IsProtected);
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.PutAsJsonAsync($"/api/roles/{protectedRole.Code}",
            new RoleRequest("Unprotected", ["table.view"]))).StatusCode);
    }

    [PostgresFact]
    public async Task Role_deletion_requires_zero_assignments_and_preserves_protected_roles()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var created = await owner.PostAsJsonAsync("/api/roles", new RoleRequest("Temporary cashier", ["table.view"]));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var role = (await created.Content.ReadFromJsonAsync<RoleSummary>())!;
        Assert.Equal(0, role.EmployeeCount);
        var path = $"/api/roles/{role.Code}";
        var employeeResponse = await owner.PostAsJsonAsync("/api/employees",
            new EmployeeCreateRequest("role-deletion-user", "role-deletion@example.test", NewPassword(), role.Code, []));
        Assert.Equal(HttpStatusCode.Created, employeeResponse.StatusCode);
        var employee = (await employeeResponse.Content.ReadFromJsonAsync<EmployeeResponse>())!;
        Assert.Equal(1, Assert.Single((await owner.GetFromJsonAsync<RoleSummary[]>("/api/roles"))!, item => item.Code == role.Code).EmployeeCount);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync(path)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/employees/{employee.Id}/status", new EmployeeStatusRequest(false))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/employees/{employee.Id}/access",
            new EmployeeAccessRequest(null, [], "STAFF"))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync(path)).StatusCode);
        Assert.DoesNotContain((await owner.GetFromJsonAsync<RoleSummary[]>("/api/roles"))!, item => item.Code == role.Code);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.DeleteAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsJsonAsync("/api/employees",
            new EmployeeCreateRequest("deleted-role-user", "deleted-role@example.test", NewPassword(), role.Code, []))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.DeleteAsync("/api/roles/OWNER")).StatusCode);

        var admin = await owner.PostAsJsonAsync("/api/roles", new RoleRequest("Administrator", ["dashboard.view"]));
        Assert.Equal(HttpStatusCode.Created, admin.StatusCode);
        var adminRole = (await admin.Content.ReadFromJsonAsync<RoleSummary>())!;
        Assert.Equal(0, adminRole.EmployeeCount);
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.DeleteAsync($"/api/roles/{adminRole.Code}")).StatusCode);
    }

    [PostgresFact]
    public async Task Settings_validate_fields_and_reject_stale_updates()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var options = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        Assert.Equal("Asia/Phnom_Penh", options.TimeZone);
        Assert.Equal(80, options.ReceiptPaperWidth);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/settings", options with { ReceiptPaperWidth = 70 })).StatusCode);

        var invalid = await owner.PutAsJsonAsync("/api/settings", options with { PaymentMethods = ["UNSUPPORTED"] });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        var save = await owner.PutAsJsonAsync("/api/settings", options with
        {
            NameEn = "Market Cafe", NameKh = "ហាងកាហ្វេ", UsdToKhrRate = 4150.25m,
            Currency = "KHR", DefaultLanguage = "zh", EnabledLanguages = ["en", "km", "zh"], AutoConfirmOrders = true, ReceiptPaperWidth = 58
        });
        Assert.Equal(HttpStatusCode.OK, save.StatusCode);
        var updated = (await save.Content.ReadFromJsonAsync<SettingsRequest>())!;
        Assert.NotEqual(options.Version, updated.Version);
        Assert.Equal("ហាងកាហ្វេ", updated.NameKh);
        Assert.Equal("zh", updated.DefaultLanguage);
        Assert.Equal(58, updated.ReceiptPaperWidth);
        Assert.Equal(new[] { "en", "km", "zh" }, updated.EnabledLanguages);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PutAsJsonAsync("/api/settings", options)).StatusCode);
        var persisted = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        Assert.Equal(4150.25m, persisted.UsdToKhrRate);
        Assert.Equal(58, persisted.ReceiptPaperWidth);
    }

    [PostgresFact]
    public async Task Settings_logo_upload_requires_authentication_and_is_available_to_guests()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4n0AAAAASUVORK5CYII=");
        using var unauthorized = new MultipartFormDataContent();
        unauthorized.Add(new ByteArrayContent(png), "image", "logo.png");
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/settings/logo", unauthorized)).StatusCode);
        using var invalid = new MultipartFormDataContent();
        invalid.Add(new ByteArrayContent("invalid image"u8.ToArray()), "image", "invalid.png");
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsync("/api/settings/logo", invalid)).StatusCode);
        using var upload = new MultipartFormDataContent();
        upload.Add(new ByteArrayContent(png), "image", "logo.png");
        var response = await owner.PostAsync("/api/settings/logo", upload);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var logo = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("logoUrl").GetString()!;
        var options = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        var saved = await owner.PutAsJsonAsync("/api/settings", options with { LogoUrl = logo });
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        Assert.Equal(logo, (await saved.Content.ReadFromJsonAsync<SettingsRequest>())!.LogoUrl);
        Assert.Equal(png, await client.GetByteArrayAsync("/api/settings/logo/" + logo.Split('/').Last()));
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/settings/logo/invalid.png")).StatusCode);
    }
    [PostgresFact]
    public async Task Logout_and_employee_deactivation_invalidate_existing_sessions()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var password = NewPassword();
        var response = await owner.PostAsJsonAsync("/api/employees",
            new EmployeeCreateRequest("test-cashier", "cashier@example.test", password, "STAFF", []));
        var staff = (await response.Content.ReadFromJsonAsync<EmployeeResponse>())!;
        using var session = await LoginAsync(staff.Username, password);
        using var secondSession = await LoginAsync(staff.Username, password);

        Assert.Equal(HttpStatusCode.NoContent, (await session.PostAsync("/api/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await session.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await secondSession.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PutAsJsonAsync($"/api/employees/{staff.Id}/status",
            new EmployeeStatusRequest(false))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await secondSession.GetAsync("/api/auth/me")).StatusCode);
    }

    [PostgresFact]
    public async Task Parallel_owner_deactivation_cannot_disable_last_owner_and_demotion_is_blocked()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var first = (await owner.GetFromJsonAsync<EmployeeSession>("/api/auth/me"))!;
        var password = NewPassword();
        var create = await owner.PostAsJsonAsync("/api/employees",
            new EmployeeCreateRequest("second-owner", "other@example.test", password, "OWNER", []));
        var second = (await create.Content.ReadFromJsonAsync<EmployeeResponse>())!;
        using var secondOwner = await LoginAsync(second.Username, password);

        var responses = await Task.WhenAll(
            owner.PutAsJsonAsync($"/api/employees/{first.Id}/status", new EmployeeStatusRequest(false)),
            secondOwner.PutAsJsonAsync($"/api/employees/{second.Id}/status", new EmployeeStatusRequest(false)));
        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.OK);
        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Conflict);
        var active = responses[0].StatusCode == HttpStatusCode.Conflict ? (owner, first.Id) : (secondOwner, second.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await active.Item1.PutAsJsonAsync($"/api/employees/{active.Item2}/access",
            new EmployeeAccessRequest(null, [], "STAFF"))).StatusCode);
    }

    private async Task<HttpClient> LoginAsync(string username, string password)
    {
        var response = await client.PostAsJsonAsync("/api/auth/login", new { username, password });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var login = (await response.Content.ReadFromJsonAsync<UserLoginRespone>())!;
        var authenticated = new HttpClient { BaseAddress = client.BaseAddress };
        authenticated.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.Token);
        return authenticated;
    }

    public async Task InitializeAsync()
    {
        var configured = Environment.GetEnvironmentVariable("LUYPOS_TEST_POSTGRES")!;
        var connection = new NpgsqlConnectionStringBuilder(configured) { Pooling = false };
        adminConnection = connection.ConnectionString;
        await RunAdminAsync($"""CREATE DATABASE "{databaseName}" """);
        connection.Database = databaseName;
        await using (var db = new LuyPosDbContext(new DbContextOptionsBuilder<LuyPosDbContext>()
            .UseNpgsql(connection.ConnectionString).Options))
        {
            await db.GetService<IMigrator>().MigrateAsync("20261220175142_ExistingSchema");
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO products (guid, sku, name, unit_price, cost_price)
                VALUES ({Guid.NewGuid()}, {"LEGACY"}, {"Legacy product"}, {5m}, {2m})
                """);
        }

        app = Program.BuildApplication([
            "--environment=Development", "--urls=http://127.0.0.1:0", "--Logging:LogLevel:Default=Warning",
            $"--ConnectionStrings:DefaultConnection={connection.ConnectionString}",
            $"--AppSettings:JwtSecretKey={NewPassword()}", $"--Bootstrap:Owner:Username={Owner}",
            "--Bootstrap:Owner:Email=owner@example.test", $"--Bootstrap:Owner:Password={OwnerPassword}"
        ]);
        await Program.InitializeAsync(app);
        await app.StartAsync();
        client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
    }

    public async Task DisposeAsync()
    {
        client?.Dispose();
        if (app is not null)
        {
            await app.StopAsync();
            await app.DisposeAsync();
        }
        if (adminConnection is not null)
            await RunAdminAsync($"""DROP DATABASE IF EXISTS "{databaseName}" """);
    }

    private async Task RunAdminAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(adminConnection);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    private static string NewPassword() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
}

public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("LUYPOS_TEST_POSTGRES")))
            Skip = "Set LUYPOS_TEST_POSTGRES to a disposable PostgreSQL test server.";
    }
}

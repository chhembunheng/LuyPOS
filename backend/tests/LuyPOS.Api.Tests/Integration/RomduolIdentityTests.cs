using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Infrastructure;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Romduol_identity_migration_rebrands_demo_and_preserves_owner_credentials_and_roles()
    {
        var demoDatabase = databaseName + "_romduol";
        await RunAdminAsync($"""CREATE DATABASE "{demoDatabase}" """);
        try
        {
            var connection = new NpgsqlConnectionStringBuilder(adminConnection!) { Database = demoDatabase }.ConnectionString;
            var options = new DbContextOptionsBuilder<LuyPosDbContext>().UseNpgsql(connection).Options;
            long ownerId;
            long productId;
            string passwordHash;
            await using (var db = new LuyPosDbContext(options))
            {
                var migrator = db.GetService<IMigrator>();
                await migrator.MigrateAsync("20261229181946_RestaurantReceiptPaperWidth");
                var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Bootstrap:Owner:Username"] = "owner",
                    ["Bootstrap:Owner:Email"] = "demo-owner@example.test",
                    ["Bootstrap:Owner:Password"] = OwnerPassword
                }).Build();
                await StartupDataSeeder.SeedAsync(db, configuration, false);
                db.RoleTranslations.RemoveRange(await db.RoleTranslations.Where(x => x.Language.Code == "km").ToArrayAsync());
                var settings = await db.RestaurantSettings.SingleAsync();
                settings.NameEn = "Nick Restaurant Demo";
                settings.NameKh = "ភោជនីយដ្ឋាន Nick សាកល្បង";
                var product = new Product { Name = "Rice", Sku = "NICK-RICE", UnitPrice = 2m, CostPrice = 1m };
                db.Add(product);
                await db.SaveChangesAsync();
                var owner = await db.Users.SingleAsync(x => x.Name == "owner");
                ownerId = owner.Id;
                productId = product.Id;
                passwordHash = owner.Password;
                db.ChangeTracker.Clear();

                await migrator.MigrateAsync("20261229190000_RomduolEateryIdentity");
                var migrated = await db.RestaurantSettings.AsNoTracking().SingleAsync();
                Assert.Equal("Romduol Eatery", migrated.NameEn);
                Assert.Equal("ភោជនីយដ្ឋានរំដួល", migrated.NameKh);
                Assert.Equal("ROMDUOL-RICE", (await db.Set<Product>().AsNoTracking().SingleAsync(x => x.Id == productId)).Sku);
                var unchanged = await db.Users.AsNoTracking().SingleAsync(x => x.Id == ownerId);
                Assert.Equal("owner", unchanged.Name);
                Assert.Equal(passwordHash, unchanged.Password);
                Assert.Equal(2, await db.RoleTranslations.CountAsync(x => x.Language.Code == "km"));
                Assert.Equal("ដារ៉ា", (await db.Set<LuyPOS.Api.Modules.Identity.Domain.Entities.UserTranslation>().SingleAsync(x => x.UserId == ownerId)).FirstName);
                db.ChangeTracker.Clear();

                await migrator.MigrateAsync("20261229181946_RestaurantReceiptPaperWidth");
                Assert.Equal("Nick Restaurant Demo", (await db.RestaurantSettings.AsNoTracking().SingleAsync()).NameEn);
                Assert.Equal("NICK-RICE", (await db.Set<Product>().AsNoTracking().SingleAsync(x => x.Id == productId)).Sku);
                await migrator.MigrateAsync("20261229190000_RomduolEateryIdentity");
            }

            await using var application = Program.BuildApplication([
                "--environment=Development", "--urls=http://127.0.0.1:0", "--Logging:LogLevel:Default=Warning",
                $"--ConnectionStrings:DefaultConnection={connection}", $"--AppSettings:JwtSecretKey={NewPassword()}"
            ]);
            await Program.InitializeAsync(application);
            await application.StartAsync();
            using var ownerClient = new HttpClient { BaseAddress = new Uri(application.Urls.Single()) };
            var login = await ownerClient.PostAsJsonAsync("/api/auth/login", new { username = "owner", password = OwnerPassword });
            Assert.Equal(HttpStatusCode.OK, login.StatusCode);
            ownerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", (await login.Content.ReadFromJsonAsync<UserLoginRespone>())!.Token);
            var profile = (await ownerClient.GetFromJsonAsync<AccountProfile>("/api/auth/account"))!;
            Assert.Equal("owner", profile.Username);
            Assert.Equal("សុខ ដារ៉ា", profile.DisplayName);
            Assert.Equal("ម្ចាស់ហាង", profile.RoleKh);
            var roles = (await ownerClient.GetFromJsonAsync<RoleSummary[]>("/api/roles"))!;
            Assert.Equal("បុគ្គលិក", roles.Single(role => role.Code == "STAFF").NameKh);
            var employees = (await ownerClient.GetFromJsonAsync<EmployeePage>("/api/employees?search=" + Uri.EscapeDataString("ដារ៉ា")))!;
            Assert.Equal(ownerId, Assert.Single(employees.Items).Id);
            Assert.Equal("ម្ចាស់ហាង", Assert.Single(employees.Items[0].RoleNamesKh!));
            await application.StopAsync();
        }
        finally { await RunAdminAsync($"""DROP DATABASE IF EXISTS "{demoDatabase}" """); }
    }
}

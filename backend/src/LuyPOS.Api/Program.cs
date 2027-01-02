using LuyPOS.Api.Infrastructure.Http;
using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Infrastructure.Realtime;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Billing.Infrastructure;
using LuyPOS.Api.Modules.Inventory.Application;
using LuyPOS.Api.Modules.Inventory.Infrastructure;
using LuyPOS.Api.Modules.Finance.Application;
using LuyPOS.Api.Modules.Finance.Infrastructure;
using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Infrastructure;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Infrastructure;
using LuyPOS.Api.Modules.Dining.Presentation;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Infrastructure;
using LuyPOS.Api.Modules.ServiceDesk.Application;
using LuyPOS.Api.Modules.ServiceDesk.Infrastructure;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Infrastructure;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using LuyPOS.Api.Modules.RestaurantSettings.Infrastructure;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;

var app = Program.BuildApplication(args);
await Program.InitializeAsync(app);
await app.RunAsync();

public partial class Program
{
    public static WebApplication BuildApplication(string[] args)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, ApplicationName = typeof(Program).Assembly.GetName().Name });
        var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Configure ConnectionStrings:DefaultConnection.");
        var secret = builder.Configuration["AppSettings:JwtSecretKey"];
        if (string.IsNullOrWhiteSpace(secret) || Encoding.UTF8.GetByteCount(secret) < 32)
            throw new InvalidOperationException("Configure AppSettings:JwtSecretKey using at least 32 bytes of random secret material.");

        builder.Services.AddDbContext<LuyPosDbContext>(options => options.UseNpgsql(connectionString));
        builder.Services.AddScoped<IProductRepository, ProductRepository>();
        builder.Services.AddScoped<ICatalogRepository, CatalogRepository>();
        builder.Services.AddScoped<CatalogDefinitionService>();
        builder.Services.AddScoped<VariantService>();
        builder.Services.AddScoped<IAuthRepository, AuthRepository>();
        builder.Services.AddScoped<IEmployeeRepository, EmployeeRepository>();
        builder.Services.AddScoped<ISettingsRepository, SettingsRepository>();
        builder.Services.AddScoped<IRoleRepository, RoleRepository>();
        builder.Services.AddScoped<IProductService, ProductService>();
        builder.Services.AddScoped<IAuthService, AuthService>();
        builder.Services.AddScoped<AccountService>();
        builder.Services.AddSingleton<AvatarStorage>();
        builder.Services.AddScoped<IEmployeeService, EmployeeService>();
        builder.Services.AddScoped<ISettingsService, SettingsService>();
        builder.Services.AddSingleton<RestaurantLogoStorage>();
        builder.Services.AddScoped<BranchScope>();
        builder.Services.AddScoped<BranchService>();
        builder.Services.AddScoped<IRoleService, RoleService>();
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton<IDiningCredentials, DiningCredentials>();
        builder.Services.AddSingleton<ITableQrRenderer, TableQrRenderer>();
        builder.Services.AddScoped<IDiningRepository, DiningRepository>();
        builder.Services.AddScoped<DiningSetupService>();
        builder.Services.AddScoped<TableSessionService>();
        builder.Services.AddScoped<GuestAccessService>();
        builder.Services.AddScoped<OrderRepository>();
        builder.Services.AddScoped<IOrderRepository>(services => services.GetRequiredService<OrderRepository>());
        builder.Services.AddScoped<ITableOrders>(services => services.GetRequiredService<OrderRepository>());
        builder.Services.AddScoped<GuestOrderingService>();
        builder.Services.AddScoped<StaffOrderService>();
        builder.Services.AddScoped<ManualOrderService>();
        builder.Services.AddScoped<BillingRepository>();
        builder.Services.AddScoped<IBillingRepository>(services => services.GetRequiredService<BillingRepository>());
        builder.Services.AddScoped<ITableSettlement>(services => services.GetRequiredService<BillingRepository>());
        builder.Services.AddScoped<IPaymentProvider, ManualPaymentProvider>();
        builder.Services.AddScoped<BillingService>();
        builder.Services.AddScoped<FinanceRepository>();
        builder.Services.AddScoped<IFinanceRepository>(services => services.GetRequiredService<FinanceRepository>());
        builder.Services.AddScoped<ICashTenderJournal>(services => services.GetRequiredService<FinanceRepository>());
        builder.Services.AddScoped<IReportRepository, ReportRepository>();
        builder.Services.AddScoped<FinanceService>();
        builder.Services.AddScoped<ReportService>();
        builder.Services.AddScoped<InventoryRepository>();
        builder.Services.AddScoped<IStockLedger>(services => services.GetRequiredService<InventoryRepository>());
        builder.Services.AddScoped<IInventoryRepository>(services => services.GetRequiredService<InventoryRepository>());
        builder.Services.AddScoped<InventoryService>();
        builder.Services.AddScoped<SupplierService>();
        builder.Services.AddScoped<PurchaseService>();
        builder.Services.AddScoped<IFulfillmentRepository, FulfillmentRepository>();
        builder.Services.AddScoped<FulfillmentService>();
        builder.Services.AddScoped<ServiceDeskRepository>();
        builder.Services.AddScoped<IServiceDeskRepository>(services => services.GetRequiredService<ServiceDeskRepository>());
        builder.Services.AddScoped<ISessionServiceRequests>(services => services.GetRequiredService<ServiceDeskRepository>());
        builder.Services.AddScoped<ServiceDeskService>();
        builder.Services.AddSingleton<WorkspaceSubscriptions>();
        builder.Services.AddScoped<IWorkspaceUpdates, WorkspaceUpdates>();
        builder.Services.AddSignalR();

        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
        {
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = "LuyPOS",
                ValidAudience = "LuyPOS.Employee",
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                ClockSkew = TimeSpan.Zero
            };
            options.Events = new JwtBearerEvents
            {
                OnTokenValidated = async context =>
                {
                    var token = context.Principal!;
                    var sid = token.FindFirstValue("sid");
                    if (token.FindFirstValue("token_type") != "access" || !Guid.TryParseExact(sid, "N", out _) ||
                        !long.TryParse(token.FindFirstValue("user_id"), out var id))
                    {
                        context.Fail("Invalid employee session.");
                        return;
                    }

                    var repository = context.HttpContext.RequestServices.GetRequiredService<IAuthRepository>();
                    var employee = await repository.GetEmployeeAsync(id, sid!, context.HttpContext.RequestAborted);
                    if (employee is null)
                        context.Fail("Invalid employee session.");
                    else
                    {
                        var branches = context.HttpContext.RequestServices.GetRequiredService<BranchScope>();
                        var selected = context.HttpContext.Request.Headers[BranchScope.Header].ToString();
                        if (!context.HttpContext.Request.Path.Equals("/api/auth/logout") &&
                            !await branches.SelectEmployeeAsync(employee, selected, context.HttpContext.RequestAborted))
                        {
                            context.HttpContext.Items["branch-access-denied"] = true;
                            context.Fail("The selected branch is unavailable.");
                        }
                        else
                        {
                            var db = context.HttpContext.RequestServices.GetRequiredService<LuyPosDbContext>();
                            context.Principal = EmployeePrincipal.Create(sid!, employee, context.SecurityToken.ValidTo, db.ActiveBranchId);
                        }
                    }
                }
            };
        }).AddScheme<AuthenticationSchemeOptions, GuestAuthenticationHandler>(GuestAuthenticationHandler.SchemeName, _ => { });

        builder.Services.AddAuthorization(options =>
        {
            foreach (var permission in PermissionCatalog.All)
                options.AddPolicy(permission, policy => policy.RequireClaim(PermissionCatalog.Claim, permission));
            options.AddPolicy("order.manual", policy => policy.RequireAssertion(context =>
                context.User.HasClaim(x => x.Type == PermissionCatalog.Claim && x.Value is "order.create" or "order.update")));
            options.AddPolicy("product.options", policy => policy.RequireAssertion(context =>
                context.User.HasClaim(x => x.Type == PermissionCatalog.Claim &&
                    x.Value is "product.view" or "product.create" or "product.update")));
            options.AddPolicy("staff.status", policy => policy.RequireAssertion(context =>
                context.User.IsInRole(PermissionCatalog.Owner) || context.User.HasClaim(PermissionCatalog.Claim, "staff.deactivate")));
            options.AddPolicy("table.areas", policy => policy.RequireAssertion(context =>
                context.User.HasClaim(claim => claim.Type == PermissionCatalog.Claim &&
                    claim.Value is "table.view" or "table.manage")));
            options.AddPolicy("table.ordering-qr", policy => policy.RequireAssertion(context =>
                context.User.HasClaim(claim => claim.Type == PermissionCatalog.Claim &&
                    claim.Value is "table.open" or "table.pin" or "table.transfer")));
            options.AddPolicy("table.targets", policy => policy.RequireAssertion(context =>
                context.User.HasClaim(claim => claim.Type == PermissionCatalog.Claim &&
                    claim.Value is "table.transfer" or "table.merge")));
        });
        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy("employee-login", context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { Window = TimeSpan.FromMinutes(1), PermitLimit = 60 }));
            options.AddPolicy("guest-join", context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { Window = TimeSpan.FromMinutes(1), PermitLimit = 120 }));
        });
        builder.Services.AddControllers();
        builder.Services.AddOpenApi();

        var app = builder.Build();
        app.UseMiddleware<ExceptionHandlingMiddleware>();

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
            app.MapScalarApiReference();
        }

        app.UseHttpsRedirection();
        app.UseRateLimiter();
        app.Use(async (context, next) =>
        {
            if (context.Request.Path.StartsWithSegments("/api/guest", out var remainder))
            {
                var parts = remainder.Value?.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (parts is { Length: >= 2 } && parts[0] is "tables" or "seatings" &&
                    parts[1].Length == 32 && parts[1].All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_'))
                    await context.RequestServices.GetRequiredService<BranchScope>().ScopeQrAsync(parts[0], parts[1], context.RequestAborted);
            }
            await next(context);
        });
        app.UseAuthentication();
        app.Use(async (context, next) =>
        {
            if (context.Items.ContainsKey("branch-access-denied"))
                throw new ForbiddenException();
            await next(context);
        });
        app.UseAuthorization();
        app.MapControllers();
        app.MapHub<WorkspaceHub>("/hubs/staff", ConfigureHub)
            .RequireAuthorization(new AuthorizeAttribute { AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme });
        app.MapHub<WorkspaceHub>("/hubs/guest", ConfigureHub)
            .RequireAuthorization(new AuthorizeAttribute { AuthenticationSchemes = GuestAuthenticationHandler.SchemeName });
        return app;
    }

    private static void ConfigureHub(HttpConnectionDispatcherOptions options)
    {
        options.Transports = HttpTransportType.LongPolling;
        options.LongPolling.PollTimeout = TimeSpan.FromSeconds(20);
        options.CloseOnAuthenticationExpiration = true;
    }

    public static async Task InitializeAsync(WebApplication app, CancellationToken ct = default)
    {
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<LuyPosDbContext>();
            if (app.Configuration.GetValue("Database:MigrateOnStartup", app.Environment.IsDevelopment()))
                await db.Database.MigrateAsync(ct);

            await StartupDataSeeder.SeedAsync(db, app.Configuration, app.Environment.IsProduction(), ct);
        }
    }
}

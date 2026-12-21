using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.RestaurantSettings.Infrastructure;

public sealed class SettingsRepository(LuyPosDbContext db, IHostEnvironment environment) : ISettingsRepository
{
    public Task<RestaurantSetting> GetAsync(CancellationToken cancellationToken) =>
        db.RestaurantSettings.SingleAsync(x => x.Id == RestaurantSetting.SingletonId, cancellationToken);

    public async Task SaveAsync(RestaurantSetting setting, uint version, long actorId, CancellationToken cancellationToken)
    {
        db.Entry(setting).Property(x => x.Version).OriginalValue = version;
        if (environment.IsProduction())
        {
            var khqr = await db.Permissions.SingleAsync(x => x.Slug == PermissionCatalog.ManualKhqr, cancellationToken);
            khqr.DeletedAt = setting.PaymentMethods.Contains("KHQR") ? null : khqr.DeletedAt ?? DateTime.UtcNow;
        }
        db.AuditLogs.Add(AccessChangeAudit.Create(actorId, "settings.update", "restaurant_setting_id", setting.Id));
        await db.SaveChangesAsync(cancellationToken);
    }
}

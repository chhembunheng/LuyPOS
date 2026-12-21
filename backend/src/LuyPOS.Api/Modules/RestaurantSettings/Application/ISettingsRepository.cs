using LuyPOS.Api.Modules.RestaurantSettings.Domain;

namespace LuyPOS.Api.Modules.RestaurantSettings.Application;

public interface ISettingsRepository
{
    Task<RestaurantSetting> GetAsync(CancellationToken cancellationToken);
    Task SaveAsync(RestaurantSetting setting, uint version, long actorId, CancellationToken cancellationToken);
}

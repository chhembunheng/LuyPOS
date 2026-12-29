using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;

namespace LuyPOS.Api.Modules.Dining.Application;

public interface IDiningRepository
{
    Task<T> WriteAsync<T>(Func<Task<T>> operation, CancellationToken ct);
    Task SaveAsync(CancellationToken ct);
    void Add(DiningArea area);
    void Add(RestaurantTable table);
    void Add(TableSession session);
    void Audit(long actorId, string action, string key, long id);

    Task<DiningPage<DiningArea>> AreasAsync(DiningListQuery query, CancellationToken ct);
    Task<AreaOption[]> AreaOptionsAsync(CancellationToken ct);
    Task<DiningArea?> AreaAsync(long id, CancellationToken ct);
    Task<bool> AreaNameInUseAsync(string name, long id, CancellationToken ct);
    Task<bool> AreaHasTablesAsync(long id, bool activeOnly, CancellationToken ct);

    Task<DiningPage<RestaurantTable>> TablesAsync(TableListQuery query, DateTime now, CancellationToken ct);
    Task<RestaurantTable?> TableAsync(long id, DateTime now, CancellationToken ct);
    Task<RestaurantTable?> PublicTableAsync(string token, CancellationToken ct);
    Task<TableSession?> OrderingSessionAsync(string token, DateTime now, CancellationToken ct);
    Task<bool> TableNumberInUseAsync(string number, long id, CancellationToken ct);

    Task<TableSession?> SessionAsync(long id, DateTime now, CancellationToken ct);
    Task<DiningPage<TableSession>> TakeawaysAsync(DiningListQuery query, CancellationToken ct);
    Task<SessionTarget[]> TargetsAsync(long sourceTableId, bool transfer, bool merge, DateTime now, CancellationToken ct);
    Task<GuestRestaurant> RestaurantAsync(CancellationToken ct);
    Task<TableSessionGuest?> GuestByHashAsync(string hash, CancellationToken ct);
    Task<TableSessionGuest?> GuestAsync(string hash, DateTime now, CancellationToken ct);
    Task<TableSessionGuest?> ActiveGuestAsync(long id, DateTime now, CancellationToken ct);
    Task RevokeGuestAsync(long guestId, DateTime now, CancellationToken ct);
}

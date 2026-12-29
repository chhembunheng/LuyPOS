using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Dining.Infrastructure;

public sealed class DiningRepository(LuyPosDbContext db) : IDiningRepository
{
    public async Task<T> WriteAsync<T>(Func<Task<T>> operation, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // Serialize edits that affect seating and session membership.
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(241017, 3)", ct);
        if (db.ActiveBranchId > 0 && !await db.Branches.AnyAsync(x => x.Id == db.ActiveBranchId && x.IsActive, ct))
            throw new LuyPOS.Api.Shared.Domain.ConflictException("This branch is unavailable.");
        var result = await operation();
        await transaction.CommitAsync(ct);
        return result;
    }

    public Task SaveAsync(CancellationToken ct) => db.SaveChangesAsync(ct);
    public void Add(DiningArea area) => db.Add(area);
    public void Add(RestaurantTable table) => db.Add(table);
    public void Add(TableSession session) => db.Add(session);
    public void Audit(long actorId, string action, string key, long id) =>
        db.AuditLogs.Add(AccessChangeAudit.Create(actorId, action, key, id));

    public async Task<DiningPage<DiningArea>> AreasAsync(DiningListQuery query, CancellationToken ct)
    {
        var areas = Areas.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim().ToLowerInvariant();
            areas = areas.Where(x => x.Name.ToLower().Contains(search) || (x.NameKh != null && x.NameKh.Contains(search)));
        }
        if (query.Active is { } active)
            areas = areas.Where(x => x.IsActive == active);

        return await PageAsync(areas.OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name).ThenBy(x => x.Id), query, ct);
    }

    public Task<AreaOption[]> AreaOptionsAsync(CancellationToken ct) => Areas.AsNoTracking().Where(x => x.IsActive)
        .OrderBy(x => x.DisplayOrder).ThenBy(x => x.Name).ThenBy(x => x.Id)
        .Select(x => new AreaOption(x.Id, x.Name, x.NameKh)).ToArrayAsync(ct);

    public Task<DiningArea?> AreaAsync(long id, CancellationToken ct) => Areas.SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<bool> AreaNameInUseAsync(string name, long id, CancellationToken ct) =>
        Areas.AnyAsync(x => x.Id != id && x.NormalizedName == name, ct);

    public Task<bool> AreaHasTablesAsync(long id, bool activeOnly, CancellationToken ct) =>
        Tables.AnyAsync(x => x.DiningAreaId == id && (!activeOnly || x.IsActive), ct);

    public async Task<DiningPage<RestaurantTable>> TablesAsync(TableListQuery query, DateTime now, CancellationToken ct)
    {
        var tables = Tables.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim().ToLowerInvariant();
            tables = tables.Where(x => x.Number.ToLower().Contains(search) || x.DisplayName.ToLower().Contains(search));
        }
        if (query.Active is { } active)
            tables = tables.Where(x => x.IsActive == active);
        if (query.AreaId is { } area)
            tables = tables.Where(x => x.DiningAreaId == area);

        return await PageAsync(WithLiveSessions(tables, now, countGuests: true)
            .OrderBy(x => x.Area.DisplayOrder).ThenBy(x => x.Area.Name).ThenBy(x => x.Number).ThenBy(x => x.Id), query, ct);
    }

    public Task<RestaurantTable?> TableAsync(long id, DateTime now, CancellationToken ct) =>
        WithLiveSessions(Tables, now, countGuests: true)
            .Include(x => x.QrCodes.Where(qr => qr.RevokedAt == null && qr.DeletedAt == null))
            .SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<RestaurantTable?> PublicTableAsync(string token, CancellationToken ct) => Tables.AsNoTracking()
        .Include(x => x.Area)
        .SingleOrDefaultAsync(x => x.IsActive && x.Area.IsActive && x.Area.DeletedAt == null &&
            x.QrCodes.Any(code => code.PublicToken == token && code.RevokedAt == null && code.DeletedAt == null), ct);

    public Task<TableSession?> OrderingSessionAsync(string token, DateTime now, CancellationToken ct) => db.Set<TableSession>()
        .Include(x => x.Table).ThenInclude(x => x!.Area)
        .Include(x => x.Guests.Where(g => g.RevokedAt == null && g.DeletedAt == null && g.ExpiresAt > now))
        .SingleOrDefaultAsync(x => x.OrderingToken == token && x.DeletedAt == null &&
            x.Table != null && x.Table.IsActive && x.Table.DeletedAt == null && x.Table.Area.IsActive && x.Table.Area.DeletedAt == null, ct);

    public Task<bool> TableNumberInUseAsync(string number, long id, CancellationToken ct) =>
        Tables.AnyAsync(x => x.Id != id && x.Number == number, ct);

    public Task<TableSession?> SessionAsync(long id, DateTime now, CancellationToken ct) => db.Set<TableSession>()
        .Include(x => x.Table).ThenInclude(x => x!.Area)
        .Include(x => x.Guests.Where(g => g.RevokedAt == null && g.DeletedAt == null && g.ExpiresAt > now))
        .SingleOrDefaultAsync(x => x.Id == id && x.DeletedAt == null, ct);

    public Task<DiningPage<TableSession>> TakeawaysAsync(DiningListQuery query, CancellationToken ct) =>
        PageAsync(db.Set<TableSession>().AsNoTracking()
            .Where(x => x.TableId == null && x.DeletedAt == null &&
                (x.Status == TableSessionStatus.OPEN || x.Status == TableSessionStatus.BILL_REQUESTED))
            .OrderByDescending(x => x.Id), query, ct);

    public async Task<SessionTarget[]> TargetsAsync(long sourceTableId, bool transfer, bool merge, DateTime now, CancellationToken ct)
    {
        var destinations = new List<SessionTarget>();
        var eligible = Tables.AsNoTracking().Where(x => x.Id != sourceTableId && x.IsActive && x.Area.IsActive);
        if (transfer)
            destinations.AddRange(await eligible.Where(x => x.IdleState == IdleTableState.AVAILABLE &&
                !x.Sessions.Any(s => s.Status == TableSessionStatus.OPEN || s.Status == TableSessionStatus.BILL_REQUESTED))
                .Select(x => new SessionTarget(x.Id, x.Number, x.DisplayName, x.Area.Name, null)).ToArrayAsync(ct));

        if (merge)
            destinations.AddRange(await db.Set<TableSession>().AsNoTracking()
                .Where(x => x.Status == TableSessionStatus.OPEN && x.ExpiresAt > now && x.DeletedAt == null &&
                    eligible.Any(t => t.Id == x.TableId))
                .Select(x => new SessionTarget(x.TableId!.Value, x.Table!.Number, x.Table.DisplayName, x.Table.Area.Name, x.Id)).ToArrayAsync(ct));

        return destinations.OrderBy(x => x.AreaName).ThenBy(x => x.Number).ToArray();
    }

    public Task<GuestRestaurant> RestaurantAsync(CancellationToken ct) => db.RestaurantSettings.AsNoTracking()
        .Where(x => x.Id == RestaurantSetting.SingletonId)
        .Select(x => new GuestRestaurant(x.NameEn, x.NameKh, x.LogoUrl, x.DefaultLanguage, x.EnabledLanguages, x.TableSessionTimeoutMinutes)).SingleAsync(ct);

    public Task<TableSessionGuest?> GuestByHashAsync(string hash, CancellationToken ct) => db.Set<TableSessionGuest>()
        .Include(x => x.Session).ThenInclude(x => x.Table).ThenInclude(x => x!.Area)
        .SingleOrDefaultAsync(x => x.TokenHash == hash, ct);

    public Task<TableSessionGuest?> GuestAsync(string hash, DateTime now, CancellationToken ct) =>
        ActiveGuests(now).AsNoTracking().SingleOrDefaultAsync(x => x.TokenHash == hash, ct);

    public Task<TableSessionGuest?> ActiveGuestAsync(long id, DateTime now, CancellationToken ct) =>
        ActiveGuests(now).SingleOrDefaultAsync(x => x.Id == id, ct);

    private IQueryable<TableSessionGuest> ActiveGuests(DateTime now) => db.Set<TableSessionGuest>()
        .Include(x => x.Session).ThenInclude(x => x.Table).ThenInclude(x => x!.Area)
        .Where(x => x.ExpiresAt > now && x.RevokedAt == null && x.DeletedAt == null &&
            x.Session.ExpiresAt > now && x.Session.DeletedAt == null &&
            (x.Session.Status == TableSessionStatus.OPEN || x.Session.Status == TableSessionStatus.BILL_REQUESTED) &&
            x.Session.Table != null && x.Session.Table.IsActive && x.Session.Table.DeletedAt == null && x.Session.Table.Area.IsActive &&
            x.Session.Table.Area.DeletedAt == null);

    public async Task RevokeGuestAsync(long guestId, DateTime now, CancellationToken ct)
    {
        await db.Set<TableSessionGuest>().Where(x => x.Id == guestId && x.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(x => x.RevokedAt, now).SetProperty(x => x.UpdatedAt, now), ct);
    }

    private IQueryable<DiningArea> Areas => db.Set<DiningArea>().Where(x => x.DeletedAt == null);
    private IQueryable<RestaurantTable> Tables => db.Set<RestaurantTable>().Where(x => x.DeletedAt == null);

    private static IQueryable<RestaurantTable> WithLiveSessions(IQueryable<RestaurantTable> tables, DateTime now, bool countGuests)
    {
        var query = tables.AsSplitQuery().Include(x => x.Area).Include(x => x.Sessions.Where(s => s.DeletedAt == null &&
            (s.Status == TableSessionStatus.OPEN || s.Status == TableSessionStatus.BILL_REQUESTED)));
        return countGuests ? query.ThenInclude(x => x.Guests.Where(g => g.RevokedAt == null &&
            g.DeletedAt == null && g.ExpiresAt > now)) : query;
    }

    private static async Task<DiningPage<T>> PageAsync<T>(IQueryable<T> rows, DiningListQuery query, CancellationToken ct)
    {
        var count = await rows.CountAsync(ct);
        var items = await rows.Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).ToArrayAsync(ct);
        return new DiningPage<T>(items, query.Page, query.PageSize, count);
    }
}

using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Dining.Application;

public sealed class DiningSetupService(IDiningRepository repository, IDiningCredentials credentials, ITableQrRenderer qr, TimeProvider clock)
{
    public async Task<DiningPage<AreaResponse>> AreasAsync(DiningListQuery query, CancellationToken ct) =>
        Map(await repository.AreasAsync(query, ct), ToResponse);

    public Task<AreaOption[]> AreaOptionsAsync(CancellationToken ct) => repository.AreaOptionsAsync(ct);

    public async Task<TablePage> TablesAsync(TableListQuery query, CancellationToken ct)
    {
        var now = Now;
        var page = Map(await repository.TablesAsync(query, now, ct), ToResponse);
        return new TablePage(page.Items, page.Page, page.PageSize, page.Total, now);
    }

    public async Task<TableResponse> TableAsync(long id, CancellationToken ct) => ToResponse(await RequireTableAsync(id, ct));

    public Task<AreaResponse> SaveAreaAsync(long? id, AreaRequest request, long actor, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var area = id.HasValue ? await RequireAreaAsync(id.Value, ct) : new DiningArea();
            var name = request.Name.Trim().ToUpperInvariant();
            if (await repository.AreaNameInUseAsync(name, area.Id, ct))
                throw new ConflictException("A dining area with that name already exists.");
            if (!request.IsActive && area.IsActive && id.HasValue && await repository.AreaHasTablesAsync(area.Id, true, ct))
                throw new ConflictException("Move or deactivate the area's available tables before deactivating the area.");

            area.Name = request.Name.Trim();
            area.NameKh = string.IsNullOrWhiteSpace(request.NameKh) ? null : request.NameKh.Trim();
            area.NormalizedName = name;
            area.IsActive = request.IsActive;
            area.DisplayOrder = request.DisplayOrder;
            if (!id.HasValue)
                repository.Add(area);

            await repository.SaveAsync(ct);
            await AuditAsync(actor, id.HasValue ? "area.update" : "area.create", "dining_area_id", area.Id, ct);
            return ToResponse(area);
        }, ct);

    public Task DeleteAreaAsync(long id, long actor, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var area = await RequireAreaAsync(id, ct);
            if (await repository.AreaHasTablesAsync(id, false, ct))
                throw new ConflictException("Move or delete the tables in this area first.");
            area.DeletedAt = Now;
            area.IsActive = false;
            await AuditAsync(actor, "area.delete", "dining_area_id", id, ct);
            return true;
        }, ct);

    public Task<TableResponse> SaveTableAsync(long? id, TableRequest request, long actor, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var table = id.HasValue ? await RequireTableAsync(id.Value, ct) : new RestaurantTable();
            var number = request.Number.ToUpperInvariant();
            var area = await repository.AreaAsync(request.DiningAreaId, ct);
            if (area is null || (request.IsActive && !area.IsActive))
                throw new RequestValidationException(["Select an active dining area for an active table."]);
            if (table.ActiveSession is not null && (!request.IsActive || table.DiningAreaId != area.Id || table.Number != number))
                throw new ConflictException("Close the table session before moving, renumbering or deactivating this table.");
            if (await repository.TableNumberInUseAsync(number, table.Id, ct))
                throw new ConflictException("That table number is already in use.");

            table.Number = number;
            table.DisplayName = request.DisplayName.Trim();
            table.Area = area;
            table.DiningAreaId = area.Id;
            table.SeatCapacity = request.SeatCapacity;
            table.IsActive = request.IsActive;
            if (!id.HasValue)
            {
                table.QrCodes.Add(new TableQrCode { PublicToken = credentials.CreateQrToken() });
                repository.Add(table);
            }

            await repository.SaveAsync(ct);
            await AuditAsync(actor, id.HasValue ? "table.update" : "table.create", "table_id", table.Id, ct);
            return ToResponse(table);
        }, ct);

    public Task DeleteTableAsync(long id, long actor, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var table = await RequireTableAsync(id, ct);
            if (table.ActiveSession is not null)
                throw new ConflictException("Close the table session before deleting this table.");

            table.DeletedAt = Now;
            table.IsActive = false;
            CurrentQr(table).RevokedAt = Now;
            await AuditAsync(actor, "table.delete", "table_id", id, ct);
            return true;
        }, ct);

    public Task<TableResponse> StateAsync(long id, TableStateRequest request, long actor, CancellationToken ct)
    {
        if (!Enum.TryParse<IdleTableState>(request.State, out var state) || state.ToString() != request.State || !Enum.IsDefined(state))
            throw new RequestValidationException(["Use AVAILABLE, CLEANING or OUT_OF_SERVICE."]);
        return SetIdleStateAsync(id, state, actor, cleaningOnly: false, ct);
    }

    public Task<TableResponse> ReadyAsync(long id, long actor, CancellationToken ct) =>
        SetIdleStateAsync(id, IdleTableState.AVAILABLE, actor, cleaningOnly: true, ct);

    private Task<TableResponse> SetIdleStateAsync(long id, IdleTableState state, long actor, bool cleaningOnly, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var table = await RequireTableAsync(id, ct);
            if (!table.IsActive || !table.Area.IsActive || table.ActiveSession is not null ||
                (cleaningOnly && table.IdleState != IdleTableState.CLEANING))
                throw new ConflictException(cleaningOnly ? "This table is not awaiting cleaning." : "Change the state of an active, unoccupied table.");
            table.IdleState = state;
            await AuditAsync(actor, "table.state", "table_id", id, ct);
            return ToResponse(table);
        }, ct);

    public async Task<QrResponse> QrAsync(long id, CancellationToken ct)
    {
        var table = await RequireTableAsync(id, ct);
        return QrResponseFor(table, CurrentQr(table).PublicToken);
    }

    public async Task<byte[]> QrPngAsync(long id, CancellationToken ct) =>
        qr.RenderPng(CurrentQr(await RequireTableAsync(id, ct)).PublicToken);

    public Task<QrResponse> RotateQrAsync(long id, long actor, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var table = await RequireTableAsync(id, ct);
            var next = new TableQrCode { PublicToken = credentials.CreateQrToken() };
            var response = QrResponseFor(table, next.PublicToken);
            CurrentQr(table).RevokedAt = Now;
            await repository.SaveAsync(ct);
            table.QrCodes.Add(next);
            await AuditAsync(actor, "table.qr.rotate", "table_id", id, ct);
            return response;
        }, ct);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private QrResponse QrResponseFor(RestaurantTable table, string token) => new(qr.PublicUrl(token), table.Number, table.DisplayName);

    private static TableQrCode CurrentQr(RestaurantTable table) =>
        table.QrCodes.Single(x => x.RevokedAt == null && x.DeletedAt == null);

    private async Task<RestaurantTable> RequireTableAsync(long id, CancellationToken ct) =>
        await repository.TableAsync(id, Now, ct) ?? throw new NotFoundException("Table was not found.");

    private async Task<DiningArea> RequireAreaAsync(long id, CancellationToken ct) =>
        await repository.AreaAsync(id, ct) ?? throw new NotFoundException("Dining area was not found.");

    private async Task AuditAsync(long actor, string action, string key, long id, CancellationToken ct)
    {
        repository.Audit(actor, action, key, id);
        await repository.SaveAsync(ct);
    }

    private static DiningPage<TOut> Map<TIn, TOut>(DiningPage<TIn> source, Func<TIn, TOut> transform) =>
        new(source.Items.Select(transform).ToArray(), source.Page, source.PageSize, source.Total);

    private static AreaResponse ToResponse(DiningArea x) => new(x.Id, x.Name, x.NameKh, x.DisplayOrder, x.IsActive);

    private static TableResponse ToResponse(RestaurantTable x) => new(x.Id, x.Number, x.DisplayName, x.DiningAreaId, x.Area.Name,
        x.SeatCapacity, x.IsActive, x.State.ToString(), x.CreatedAt, x.UpdatedAt,
        x.ActiveSession is { } session ? TableSessionService.ToResponse(session) : null);
}

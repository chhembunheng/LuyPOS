using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Dining.Application;

public sealed class TableSessionService(IDiningRepository repository, IDiningCredentials credentials, ITableOrders orders,
    ISessionServiceRequests requests, ITableQrRenderer qr, TimeProvider clock)
{
    public async Task<DiningPage<TakeawayResponse>> TakeawaysAsync(DiningListQuery query, CancellationToken ct)
    {
        var page = await repository.TakeawaysAsync(query, ct);
        return new DiningPage<TakeawayResponse>(page.Items.Select(x => new TakeawayResponse(x.Number, ToResponse(x))).ToArray(),
            page.Page, page.PageSize, page.Total);
    }

    public Task<TakeawayResponse> OpenTakeawayAsync(long actorId, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var now = Now;
            var settings = await repository.RestaurantAsync(ct);
            var session = new TableSession
            {
                OpenedByUserId = actorId, OpenedAt = now, ExpiresAt = now.AddMinutes(settings.SessionTimeoutMinutes)
            };
            repository.Add(session);
            await repository.SaveAsync(ct);
            await AuditAsync(actorId, "takeaway.open", session.Id, ct);
            return new TakeawayResponse(session.Number, ToResponse(session));
        }, ct);

    public Task<SessionResponse> OpenAsync(long tableId, long actorId, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var now = Now;
            var table = await AvailableTableAsync(tableId, now, ct);
            var settings = await repository.RestaurantAsync(ct);
            var session = new TableSession
            {
                Table = table, TableId = table.Id, OpenedByUserId = actorId,
                OpenedAt = now, ExpiresAt = now.AddMinutes(settings.SessionTimeoutMinutes),
                OrderingToken = credentials.CreateQrToken()
            };
            table.Sessions.Add(session);
            await repository.SaveAsync(ct);
            await AuditAsync(actorId, "table.session.open", session.Id, ct);
            return ToResponse(session);
        }, ct);

    public async Task<QrResponse> OrderingQrAsync(long id, CancellationToken ct)
    {
        var session = await RequireOpenAsync(id, Now, ct);
        return new QrResponse(qr.OrderingUrl(session.OrderingToken!), session.Table!.Number, session.Table.DisplayName);
    }

    public async Task<byte[]> OrderingQrPngAsync(long id, CancellationToken ct)
    {
        var session = await RequireOpenAsync(id, Now, ct);
        return qr.RenderOrderingPng(session.OrderingToken!);
    }

    public Task<SessionResponse> BillAsync(long id, long actorId, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var session = await FindAsync(id, Now, ct);
            if (session.Status != TableSessionStatus.OPEN || (session.TableId.HasValue && !session.AllowsJoining(Now)))
                throw new ConflictException("This action needs an open order session.");
            session.Status = TableSessionStatus.BILL_REQUESTED;
            await AuditAsync(actorId, "table.session.bill.request", id, ct);
            return ToResponse(session);
        }, ct);

    public Task<SessionResponse> CloseAsync(long id, bool cancelled, long actorId, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var now = Now;
            var session = await FindAsync(id, now, ct);
            if (!session.IsActive)
                throw new ConflictException("This table session has already ended.");
            await orders.EnsureCanCloseAsync(id, ct);
            await requests.CloseAsync(id, actorId, ct);

            var status = cancelled ? TableSessionStatus.CANCELLED : TableSessionStatus.CLOSED;
            session.Finish(status, now, actorId);
            await AuditAsync(actorId, cancelled ? "table.session.cancel" : "table.session.close", id, ct);
            return ToResponse(session);
        }, ct);

    public async Task<SessionTarget[]> TargetsAsync(long id, bool transfer, bool merge, CancellationToken ct)
    {
        var now = Now;
        var source = await RequireOpenAsync(id, now, ct);
        return await repository.TargetsAsync(source.TableId!.Value, transfer, merge, now, ct);
    }

    public Task<SessionResponse> TransferAsync(long id, long tableId, long actorId, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            var now = Now;
            var session = await RequireOpenAsync(id, now, ct);
            var destination = await AvailableTableAsync(tableId, now, ct);

            session.Table!.IdleState = IdleTableState.CLEANING;
            session.Table = destination;
            session.TableId = destination.Id;
            session.OrderingToken = credentials.CreateQrToken();
            await AuditAsync(actorId, "table.session.transfer", id, ct);
            return ToResponse(session);
        }, ct);

    public Task<SessionResponse> MergeAsync(long sourceId, long targetId, long actorId, CancellationToken ct) =>
        repository.WriteAsync(async () =>
        {
            if (sourceId == targetId)
                throw new RequestValidationException(["Select a different target session."]);
            var now = Now;
            var source = await RequireOpenAsync(sourceId, now, ct);
            var target = await RequireOpenAsync(targetId, now, ct);
            if (source.Guests.Count + target.Guests.Count > TableSession.MaxGuestCredentials)
                throw new ConflictException("The merged session would exceed the active guest limit.");
            await orders.MergeAsync(sourceId, targetId, ct);
            await requests.MergeAsync(sourceId, targetId, actorId, ct);

            foreach (var guest in source.Guests.ToArray())
            {
                source.Guests.Remove(guest);
                target.Guests.Add(guest);
                guest.Session = target;
                guest.TableSessionId = target.Id;
                if (guest.ExpiresAt > target.ExpiresAt)
                    guest.ExpiresAt = target.ExpiresAt;
            }

            source.MergedIntoSessionId = target.Id;
            source.Finish(TableSessionStatus.CLOSED, now, actorId);
            await AuditAsync(actorId, "table.session.merge", source.Id, ct);
            return ToResponse(target);
        }, ct);

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    private async Task<TableSession> FindAsync(long id, DateTime now, CancellationToken ct) =>
        await repository.SessionAsync(id, now, ct) ?? throw new NotFoundException("Table session was not found.");

    private async Task<TableSession> RequireOpenAsync(long id, DateTime now, CancellationToken ct)
    {
        var session = await FindAsync(id, now, ct);
        if (!session.AllowsJoining(now))
            throw new ConflictException("This action needs an open, unexpired table session.");
        return session;
    }

    private async Task<RestaurantTable> AvailableTableAsync(long id, DateTime now, CancellationToken ct)
    {
        var table = await repository.TableAsync(id, now, ct) ?? throw new NotFoundException("Table was not found.");
        if (table.State != TableState.AVAILABLE)
            throw new ConflictException("Choose an available table.");
        return table;
    }

    private async Task AuditAsync(long actorId, string action, long sessionId, CancellationToken ct)
    {
        repository.Audit(actorId, action, "table_session_id", sessionId);
        await repository.SaveAsync(ct);
    }

    internal static SessionResponse ToResponse(TableSession x) =>
        new(x.Id, x.TableId, x.Status.ToString(), x.OpenedAt, x.ExpiresAt, x.Guests.Count);
}

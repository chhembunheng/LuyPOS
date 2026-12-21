using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Shared.Application;

namespace LuyPOS.Api.Modules.Ordering.Application;

public sealed class StaffOrderService(IDiningRepository dining, IOrderRepository repository, TimeProvider clock, IWorkspaceUpdates updates)
{
    private const int PageSize = 25;

    public async Task<OrderPage> ListAsync(OrderListQuery query, CancellationToken ct)
    {
        var (items, total) = await repository.ListAsync(query, PageSize, null, null, ct);
        return new OrderPage(items.Select(GuestOrderingService.ToSummary).ToArray(), query.Page, PageSize, total);
    }

    public async Task<OrderSummary> GetAsync(long id, CancellationToken ct) =>
        GuestOrderingService.ToSummary(await FindAsync(id, ct));

    public async Task<OrderSummary> RejectAsync(long id, string reason, long actorId, CancellationToken ct)
    {
        var order = await dining.WriteAsync(async () =>
        {
            var current = await FindAsync(id, ct);
            current.Reject(actorId, reason.Trim(), clock.GetUtcNow().UtcDateTime);
            repository.AuditRejection(actorId, current.Id);
            await repository.SaveAsync(ct);
            return current;
        }, ct);
        await updates.PublishAsync(FulfillmentService.UpdateFor(order));
        return GuestOrderingService.ToSummary(order);
    }

    private async Task<GuestOrder> FindAsync(long id, CancellationToken ct) =>
        await repository.FindAsync(id, ct) ?? throw new NotFoundException("Order was not found.");
}

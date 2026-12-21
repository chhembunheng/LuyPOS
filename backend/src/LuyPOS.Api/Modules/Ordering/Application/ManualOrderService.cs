using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ManualQuoteRequest([Required, MinLength(1), MaxLength(30)] CartLineRequest[] Items,
    [Range(1, long.MaxValue)] long? ReplaceOrderId);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ManualOrderRequest(Guid IdempotencyKey, [Required, RegularExpression("^[0-9A-F]{64}$")] string QuoteVersion,
    [Required, MinLength(1), MaxLength(30)] CartLineRequest[] Items, [Range(1, long.MaxValue)] long? ReplaceOrderId);

public sealed class ManualOrderService(IDiningRepository dining, IOrderRepository orders, GuestOrderingService pricing,
    IWorkspaceUpdates updates, TimeProvider clock)
{
    public async Task<RestaurantMenu> MenuAsync(long sessionId, MenuQuery query, CancellationToken ct) =>
        await pricing.MenuForAsync(await OpenSessionAsync(sessionId, ct), Guid.Empty, query, ct);

    public Task<MenuProduct> ProductAsync(long id, CancellationToken ct) => pricing.ProductForAsync(id, ct);

    public async Task<CartLineRequest[]> DraftAsync(long id, long sessionId, CancellationToken ct)
    {
        var order = await EditableAsync(id, sessionId, ct);
        await OpenSessionAsync(order.TableSessionId, ct);
        return order.Items.Where(x => x.Status == OrderStatus.PENDING)
            .Select(x => new CartLineRequest(x.ProductId, x.VariantId, x.Quantity, x.Modifiers.Select(m => m.ModifierId).ToArray(),
                x.Instructions)).ToArray();
    }

    public async Task<CartQuote> QuoteAsync(long sessionId, ManualQuoteRequest request, CancellationToken ct)
    {
        var session = await OpenSessionAsync(sessionId, ct);
        if (request.ReplaceOrderId is { } id) await EditableAsync(id, sessionId, ct);
        return GuestOrderingService.ToQuote(await pricing.PriceAsync(session,
            GuestOrderingService.Normalize(request.Items), ct, request.ReplaceOrderId));
    }

    public async Task<OrderSubmission> SubmitAsync(long sessionId, ManualOrderRequest request, long employeeId, CancellationToken ct)
    {
        if (request.IdempotencyKey == Guid.Empty)
            throw new RequestValidationException(["An order submission requires a nonempty idempotency key."]);
        var items = GuestOrderingService.Normalize(request.Items);
        var fingerprint = RequestFingerprint.Create(new { sessionId, request.ReplaceOrderId, request.QuoteVersion, Items = items });
        var (result, change) = await dining.WriteAsync(async () =>
        {
            var prior = await orders.StaffKeyAsync(employeeId, request.IdempotencyKey, ct);
            if (prior is not null)
            {
                if (prior.RequestFingerprint != fingerprint)
                    throw new ConflictException("This submission key already belongs to a different order.");
                return (new OrderSubmission(GuestOrderingService.ToSummary(prior), true), (WorkspaceChange?)null);
            }

            var session = await OpenSessionAsync(sessionId, ct);
            var replaced = request.ReplaceOrderId is { } replaceId ? await EditableAsync(replaceId, sessionId, ct) : null;
            await orders.LockCatalogAsync(ct);
            var order = await pricing.PriceAsync(session, items, ct, replaced?.Id);
            if (GuestOrderingService.ToQuote(order).Version != request.QuoteVersion)
                throw new ConflictException("The menu or prices changed. Review a fresh quote before submitting.");
            order.Source = OrderSource.STAFF_POS;
            order.EnteredByUserId = employeeId;
            order.IdempotencyKey = request.IdempotencyKey;
            order.RequestFingerprint = fingerprint;
            order.Record(OrderStatus.PENDING, employeeId);
            orders.Add(order);
            await orders.SaveAsync(ct);

            if (replaced is not null)
            {
                foreach (var line in replaced.Items.Where(x => x.Status == OrderStatus.PENDING))
                    replaced.CancelItem(line, employeeId, $"Replaced by staff order #{order.Id:D6}.");
                replaced.RefreshProgress(employeeId);
                await orders.SaveAsync(ct);
            }
            dining.Audit(employeeId, replaced is null ? "order.pos.create" : "order.pos.replace", "order_id", order.Id);
            await orders.SaveAsync(ct);
            return (new OrderSubmission(GuestOrderingService.ToSummary(order), false), FulfillmentService.UpdateFor(order));
        }, ct);
        if (change is not null) await updates.PublishAsync(change);
        return result;
    }

    private async Task<TableSession> OpenSessionAsync(long id, CancellationToken ct)
    {
        var session = await dining.SessionAsync(id, clock.GetUtcNow().UtcDateTime, ct)
            ?? throw new NotFoundException("Table session was not found.");
        if (session.Status != TableSessionStatus.OPEN)
            throw new ConflictException("Manual orders require an open table session.");
        return session;
    }

    private async Task<GuestOrder> EditableAsync(long id, long? sessionId, CancellationToken ct)
    {
        var order = await orders.FindAsync(id, ct);
        if (order is null || (sessionId.HasValue && order.TableSessionId != sessionId))
            throw new NotFoundException("Order was not found at this table.");
        if (order.Source != OrderSource.STAFF_POS || order.Status != OrderStatus.PENDING)
            throw new ConflictException("Only pending manual orders can be edited.");
        return order;
    }
}


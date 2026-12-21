using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Shared.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Ordering.Presentation;

[ApiController]
[Route("api/pos")]
[Authorize(Policy = "order.manual")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ManualOrdersController(ManualOrderService service) : ControllerBase
{
    [HttpGet("sessions/{sessionId:long}/menu")]
    public Task<RestaurantMenu> Menu(long sessionId, [FromQuery] MenuQuery query, CancellationToken ct) =>
        service.MenuAsync(sessionId, query, ct);

    [HttpGet("products/{id:long}")]
    public Task<MenuProduct> Product(long id, CancellationToken ct) => service.ProductAsync(id, ct);

    [HttpGet("orders/{id:long}/draft")]
    [Authorize(Policy = "order.update")]
    public Task<CartLineRequest[]> Draft(long id, [FromQuery, Range(1, long.MaxValue)] long sessionId, CancellationToken ct) =>
        service.DraftAsync(id, sessionId, ct);

    [HttpPost("sessions/{sessionId:long}/quote")]
    public Task<CartQuote> Quote(long sessionId, ManualQuoteRequest request, CancellationToken ct)
    {
        RequireAction(request.ReplaceOrderId);
        return service.QuoteAsync(sessionId, request, ct);
    }

    [HttpPost("sessions/{sessionId:long}/orders")]
    public async Task<ActionResult<OrderSummary>> Submit(long sessionId, ManualOrderRequest request, CancellationToken ct)
    {
        RequireAction(request.ReplaceOrderId);
        var result = await service.SubmitAsync(sessionId, request, User.EmployeeId(), ct);
        return result.Replayed ? Ok(result.Order) : StatusCode(StatusCodes.Status201Created, result.Order);
    }

    private void RequireAction(long? replaceId)
    {
        if (!User.ToEmployeeSession().Permissions.Contains(replaceId.HasValue ? "order.update" : "order.create"))
            throw new ForbiddenException();
    }
}


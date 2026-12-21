using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Ordering.Presentation;

[ApiController]
[Route("api/orders")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class OrdersController(StaffOrderService service, FulfillmentService fulfillment) : ControllerBase
{
    [HttpGet("ready")]
    [Authorize(Policy = "order.serve")]
    public Task<QueueItem[]> Ready(CancellationToken ct) => fulfillment.ReadyAsync(ct);

    [HttpGet]
    [Authorize(Policy = "order.view")]
    public Task<OrderPage> List([FromQuery] OrderListQuery query, CancellationToken ct) => service.ListAsync(query, ct);

    [HttpGet("{id:long}")]
    [Authorize(Policy = "order.view")]
    public Task<OrderSummary> Get(long id, CancellationToken ct) => service.GetAsync(id, ct);

    [HttpPost("{id:long}/reject")]
    [Authorize(Policy = "order.reject")]
    public Task<OrderSummary> Reject(long id, RejectOrderRequest request, CancellationToken ct) =>
        service.RejectAsync(id, request.Reason, User.EmployeeId(), ct);

    [HttpGet("{id:long}/history")]
    [Authorize(Policy = "order.view")]
    public Task<OrderHistoryEntry[]> History(long id, CancellationToken ct) => fulfillment.HistoryAsync(id, ct);

    [HttpPost("{id:long}/confirm")]
    [Authorize(Policy = "order.confirm")]
    public Task<OrderSummary> Confirm(long id, CancellationToken ct) => fulfillment.ConfirmAsync(id, User.EmployeeId(), ct);

    [HttpPost("{id:long}/cancel")]
    [Authorize(Policy = "order.cancel")]
    public Task<OrderSummary> Cancel(long id, RejectOrderRequest request, CancellationToken ct) =>
        fulfillment.CancelAsync(id, null, request.Reason, User.EmployeeId(), ct);

    [HttpPost("{id:long}/items/{itemId:long}/cancel")]
    [Authorize(Policy = "order.cancel")]
    public Task<OrderSummary> CancelItem(long id, long itemId, RejectOrderRequest request, CancellationToken ct) =>
        fulfillment.CancelAsync(id, itemId, request.Reason, User.EmployeeId(), ct);

    [HttpPost("{id:long}/items/{itemId:long}/serve")]
    [Authorize(Policy = "order.serve")]
    public async Task<IActionResult> Serve(long id, long itemId, CancellationToken ct)
    {
        await fulfillment.ServeAsync(id, itemId, User.EmployeeId(), ct);
        return NoContent();
    }
}

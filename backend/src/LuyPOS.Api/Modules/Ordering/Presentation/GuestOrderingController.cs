using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Presentation;
using LuyPOS.Api.Modules.Ordering.Application;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace LuyPOS.Api.Modules.Ordering.Presentation;

[ApiController]
[Route("api/guest")]
[Authorize(AuthenticationSchemes = GuestAuthenticationHandler.SchemeName)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class GuestOrderingController(GuestOrderingService service) : ControllerBase
{
    [HttpGet("ordering")]
    public Task<GuestOrderingContext> Context(CancellationToken ct) => service.ContextAsync(GuestId, ct);

    [HttpGet("menu")]
    public Task<RestaurantMenu> Menu([FromQuery] MenuQuery query, CancellationToken ct) => service.MenuAsync(GuestId, query, ct);

    [HttpGet("menu/products/{id:long}")]
    public Task<MenuProduct> Product(long id, CancellationToken ct) => service.ProductAsync(GuestId, id, ct);

    [AllowAnonymous]
    [HttpGet("tables/{token}/menu")]
    public Task<PublicRestaurantMenu> PublicMenu([RegularExpression("^[A-Za-z0-9_-]{32}$")] string token,
        [FromQuery] MenuQuery query, CancellationToken ct) => service.PublicMenuAsync(token, query, ct);

    [AllowAnonymous]
    [HttpGet("tables/{token}/ordering")]
    public Task<GuestOrderingContext> PublicContext([RegularExpression("^[A-Za-z0-9_-]{32}$")] string token, CancellationToken ct) =>
        service.PublicContextAsync(token, HttpContext.Features.Get<AuthenticatedGuest>()?.GuestId, ct);

    [AllowAnonymous]
    [HttpGet("tables/{token}/menu/products/{id:long}")]
    public Task<MenuProduct> PublicProduct([RegularExpression("^[A-Za-z0-9_-]{32}$")] string token, long id, CancellationToken ct) =>
        service.PublicProductAsync(token, id, ct);

    [AllowAnonymous]
    [HttpPost("tables/{token}/orders/quote")]
    [RequestSizeLimit(524288)]
    public Task<CartQuote> PublicQuote([RegularExpression("^[A-Za-z0-9_-]{32}$")] string token, QuoteRequest request, CancellationToken ct) =>
        service.PublicQuoteAsync(token, request, ct);

    [AllowAnonymous]
    [EnableRateLimiting("guest-join")]
    [HttpPost("tables/{token}/orders")]
    [RequestSizeLimit(524288)]
    public async Task<ActionResult<PublicOrderSubmission>> PublicSubmit([RegularExpression("^[A-Za-z0-9_-]{32}$")] string token,
        PublicOrderRequest request, CancellationToken ct)
    {
        try
        {
            var result = await service.PublicSubmitAsync(token, request, ct);
            return result.Replayed ? Ok(result) : StatusCode(StatusCodes.Status201Created, result);
        }
        catch (OrderRateLimitException)
        {
            Response.Headers.RetryAfter = "60";
            return Problem(statusCode: 429, title: "Too many orders. Wait a minute before submitting again.");
        }
    }

    [HttpPost("orders/quote")]
    [RequestSizeLimit(524288)]
    public Task<CartQuote> Quote(QuoteRequest request, CancellationToken ct) => service.QuoteAsync(GuestId, request, ct);

    [HttpPost("orders")]
    [RequestSizeLimit(524288)]
    public async Task<ActionResult<OrderSummary>> Submit(SubmitOrderRequest request, CancellationToken ct)
    {
        try
        {
            var result = await service.SubmitAsync(GuestId, request, ct);
            return result.Replayed ? Ok(result.Order) : StatusCode(StatusCodes.Status201Created, result.Order);
        }
        catch (OrderRateLimitException)
        {
            Response.Headers.RetryAfter = "60";
            return Problem(statusCode: 429, title: "Too many orders. Wait a minute before submitting again.");
        }
    }

    [HttpGet("orders")]
    public Task<OrderPage> Orders(CancellationToken ct, [FromQuery, Range(1, 1000000)] int page = 1) =>
        service.MyOrdersAsync(GuestId, page, ct);

    [HttpGet("orders/{id:long}/again")]
    public Task<ReorderDraft> Reorder(long id, CancellationToken ct) =>
        service.ReorderAsync(GuestId, id, ct);

    [HttpGet("bill")]
    public Task<SharedBill> Bill(CancellationToken ct) => service.BillAsync(GuestId, ct);

    [HttpPost("bill/request")]
    public Task<SharedBill> RequestBill(CancellationToken ct) => service.RequestBillAsync(GuestId, ct);

    [HttpPost("bill/cancel")]
    public Task<SharedBill> CancelBill(CancellationToken ct) => service.CancelBillAsync(GuestId, ct);

    private long GuestId => HttpContext.Features.Get<AuthenticatedGuest>()!.GuestId;
}

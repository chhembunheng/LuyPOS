using System.ComponentModel.DataAnnotations;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Identity.Presentation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Billing.Presentation;

[ApiController]
[Route("api/invoices")]
[Authorize(Policy = "payment.view")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class InvoicesController(BillingService billing) : ControllerBase
{
    [HttpGet]
    public Task<InvoicePage> List([FromQuery, Range(1, 1000000)] int page = 1, [FromQuery, StringLength(100)] string? search = null, CancellationToken ct = default) =>
        billing.ListAsync(page, ct, search);

    [HttpGet("{id:long}")]
    public Task<InvoiceView> Get(long id, CancellationToken ct) => billing.GetAsync(id, ct);

    [HttpGet("sessions/{sessionId:long}")]
    public async Task<ActionResult<InvoiceView>> ForSession(long sessionId, CancellationToken ct)
    {
        var invoice = await billing.ForSessionAsync(sessionId, ct);
        return invoice is null ? NoContent() : Ok(invoice);
    }

    [HttpPost("sessions/{sessionId:long}")]
    [Authorize(Policy = "payment.create")]
    public Task<InvoiceView> Issue(long sessionId, IssueInvoiceRequest request, CancellationToken ct) =>
        billing.IssueAsync(sessionId, request, User.ToEmployeeSession(), ct);

    [HttpPost("{id:long}/payments")]
    [Authorize(Policy = "payment.create")]
    public Task<PaymentResult> Pay(long id, RecordPaymentRequest request, CancellationToken ct) =>
        billing.PayAsync(id, request, User.ToEmployeeSession(), ct);

    [HttpPost("{id:long}/payments/{paymentId:long}/refunds")]
    [Authorize(Policy = "payment.refund")]
    public Task<RefundResult> Refund(long id, long paymentId, RecordRefundRequest request, CancellationToken ct) =>
        billing.RefundAsync(id, paymentId, request, User.ToEmployeeSession(), ct);

    [HttpGet("{id:long}/payments/{paymentId:long}/refund-quote")]
    [Authorize(Policy = "payment.refund")]
    public Task<RefundQuote> QuoteRefund(long id, long paymentId, [FromQuery] decimal amount, CancellationToken ct) =>
        billing.RefundQuoteAsync(id, paymentId, amount, ct);

    [HttpPost("{id:long}/checkout")]
    [Authorize(Policy = "table.close")]
    public Task<InvoiceView> Checkout(long id, CancellationToken ct) => billing.CheckoutAsync(id, User.ToEmployeeSession(), ct);
}


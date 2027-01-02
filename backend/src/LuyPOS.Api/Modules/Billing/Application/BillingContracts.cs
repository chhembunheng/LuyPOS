using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using LuyPOS.Api.Modules.Billing.Domain;

namespace LuyPOS.Api.Modules.Billing.Application;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record IssueInvoiceRequest(decimal Discount, [StringLength(300)] string? DiscountReason,
    decimal? DiscountPercent = null);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record RecordPaymentRequest(Guid RequestKey, [Required, StringLength(16)] string Method,
    [Required, StringLength(8)] string Scope, [MaxLength(300)] long[]? ItemIds, long? OrderId,
    [Range(2, 100)] int? EqualParts, decimal? Amount, decimal? Received,
    [StringLength(100)] string? Reference, bool Verified);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record RecordRefundRequest(Guid RequestKey, decimal Amount, [Required, StringLength(300)] string Reason,
    [StringLength(100)] string? Reference, bool Verified, decimal? ExpectedTenderAmount = null);

public sealed record RefundQuote(decimal Amount, decimal TenderAmount, string TenderCurrency);

public sealed record InvoiceLine(long Id, long OrderId, string Name, string? NameKh, string? Variant, string? VariantKh,
    string[] Modifiers, int Quantity, decimal UnitPrice, decimal Subtotal, decimal Discount,
    decimal Tax, decimal ServiceCharge, decimal Total, decimal Balance);
public sealed record AllocationView(long ItemId, decimal Amount);
public sealed record RefundView(long Id, decimal Amount, decimal TenderAmount, string Cashier, string Reason,
    string? Reference, DateTime? CreatedAt, AllocationView[] Allocations);
public sealed record PaymentView(long Id, string Method, string Status, decimal Amount, string TenderCurrency,
    decimal Received, decimal Change, string? Reference, string Cashier, DateTime? CreatedAt,
    decimal Refundable, AllocationView[] Allocations, RefundView[] Refunds);
public sealed record InvoiceView(long Id, string Number, long SessionId, string TableNumber, string Currency,
    decimal UsdToKhrRate, ReceiptBrand Brand, string Cashier, DateTime? CreatedAt, DateTime? CheckedOutAt,
    decimal Subtotal, decimal Discount, string? DiscountReason, decimal Tax, decimal ServiceCharge,
    decimal Total, decimal TotalUsd, decimal TotalKhr, decimal NetPaid, decimal Refunded, decimal Balance, string State,
    InvoiceLine[] Items, PaymentView[] Payments, string[] PaymentMethods, int ReceiptPaperWidth = 80);
public sealed record InvoiceListItem(long Id, string Number, string TableNumber, string Currency, decimal Total,
    decimal Balance, string State, DateTime? CreatedAt, DateTime? CheckedOutAt);
public sealed record InvoicePage(InvoiceListItem[] Items, int Page, int Total);
public sealed record PaymentResult(InvoiceView Invoice, PaymentView Payment, bool Replayed);
public sealed record RefundResult(InvoiceView Invoice, RefundView Refund, bool Replayed);


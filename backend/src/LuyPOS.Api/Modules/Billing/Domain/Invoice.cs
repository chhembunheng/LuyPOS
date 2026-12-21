using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Billing.Domain;

public enum TenderMethod { CASH_USD, CASH_KHR, KHQR, BANK_TRANSFER, OTHER }
public enum PaymentStatus { PENDING, SUCCESS, FAILED, CANCELLED }

public sealed record ReceiptBrand(string NameEn, string NameKh, string? LogoUrl, string? Address,
    string? Phone, string? Header, string? Footer, string TimeZone);

public sealed class Invoice : AuditableEntity
{
    public long TableSessionId { get; set; }
    public long IssuedByUserId { get; set; }
    public string Cashier { get; set; } = "";
    public string TableNumber { get; set; } = "";
    public string Currency { get; set; } = "";
    public decimal UsdToKhrRate { get; set; }
    public ReceiptBrand Brand { get; set; } = null!;
    public decimal Subtotal { get; set; }
    public decimal Discount { get; set; }
    public string? DiscountReason { get; set; }
    public decimal Tax { get; set; }
    public decimal ServiceCharge { get; set; }
    public decimal Total { get; set; }
    public DateTime? CheckedOutAt { get; set; }
    public long? CheckedOutByUserId { get; set; }
    public ICollection<InvoiceItem> Items { get; set; } = [];
    public ICollection<Payment> Payments { get; set; } = [];

    public decimal Collected => Payments.Where(x => x.Status == PaymentStatus.SUCCESS).Sum(x => x.Amount);
    public decimal Reversed => Payments.Sum(x => x.Refunds.Sum(refund => refund.Amount));
    public decimal NetPaid => Collected - Reversed;
    public decimal Balance => CheckedOutAt.HasValue ? 0 : Total - NetPaid;

    public string State => Reversed > 0 && NetPaid < Total
        ? NetPaid == 0 ? "REFUNDED" : "PARTIALLY_REFUNDED"
        : NetPaid >= Total ? "PAID" : NetPaid > 0 ? "PARTIALLY_PAID" : "UNPAID";

    public decimal Remaining(long itemId) => Items.Single(x => x.Id == itemId).Total -
        Payments.Where(p => p.Status == PaymentStatus.SUCCESS)
            .SelectMany(p => p.Allocations).Where(a => a.InvoiceItemId == itemId).Sum(a => a.Amount) +
        Payments.SelectMany(p => p.Refunds).SelectMany(r => r.Allocations).Where(a => a.InvoiceItemId == itemId).Sum(a => a.Amount);
}

public sealed class InvoiceItem : AuditableEntity
{
    public long InvoiceId { get; set; }
    public long OrderId { get; set; }
    public long OrderItemId { get; set; }
    public string Name { get; set; } = "";
    public string? NameKh { get; set; }
    public string? Variant { get; set; }
    public string? VariantKh { get; set; }
    public string[] Modifiers { get; set; } = [];
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal Subtotal { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal ServiceCharge { get; set; }
    public decimal Total { get; set; }
}

public sealed class Payment : AuditableEntity
{
    public long InvoiceId { get; set; }
    public long EmployeeId { get; set; }
    public string Cashier { get; set; } = "";
    public Guid RequestKey { get; set; }
    public string RequestFingerprint { get; set; } = "";
    public TenderMethod Method { get; set; }
    public PaymentStatus Status { get; set; }
    public decimal Amount { get; set; }
    public string TenderCurrency { get; set; } = "";
    public decimal Received { get; set; }
    public decimal Change { get; set; }
    public string? Reference { get; set; }
    public ICollection<PaymentAllocation> Allocations { get; set; } = [];
    public ICollection<Refund> Refunds { get; set; } = [];
}

public sealed class PaymentAllocation : AuditableEntity
{
    public long PaymentId { get; set; }
    public long InvoiceItemId { get; set; }
    public decimal Amount { get; set; }
}

public sealed class Refund : AuditableEntity
{
    public long PaymentId { get; set; }
    public long EmployeeId { get; set; }
    public string Cashier { get; set; } = "";
    public Guid RequestKey { get; set; }
    public decimal Amount { get; set; }
    public decimal TenderAmount { get; set; }
    public string Reason { get; set; } = "";
    public string? Reference { get; set; }
    public ICollection<RefundAllocation> Allocations { get; set; } = [];
}

public sealed class RefundAllocation : AuditableEntity
{
    public long RefundId { get; set; }
    public long InvoiceItemId { get; set; }
    public decimal Amount { get; set; }
}


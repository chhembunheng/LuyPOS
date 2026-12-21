using System.Text.Json;
using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.Ordering.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LuyPOS.Api.Modules.Billing.Infrastructure;

internal static class BillingConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var invoice = model.Entity<Invoice>();
        invoice.ToTable("invoices", table =>
        {
            table.HasCheckConstraint("check_invoice_currency", "currency IN ('USD','KHR') AND usd_to_khr_rate > 0");
            table.HasCheckConstraint("check_invoice_total", "subtotal >= discount AND discount >= 0 AND tax >= 0 AND service_charge >= 0 AND total = subtotal - discount + tax + service_charge");
        });
        invoice.HasIndex(x => x.TableSessionId).IsUnique();
        invoice.HasOne<TableSession>().WithMany().HasForeignKey(x => x.TableSessionId).OnDelete(DeleteBehavior.Restrict);
        invoice.HasOne<User>().WithMany().HasForeignKey(x => x.IssuedByUserId).OnDelete(DeleteBehavior.Restrict);
        invoice.HasOne<User>().WithMany().HasForeignKey(x => x.CheckedOutByUserId).OnDelete(DeleteBehavior.Restrict);
        invoice.Property(x => x.TableNumber).HasMaxLength(32);
        invoice.Property(x => x.Currency).HasMaxLength(3);
        invoice.Property(x => x.UsdToKhrRate).HasPrecision(11, 4);
        invoice.Property(x => x.DiscountReason).HasMaxLength(300);
        invoice.Property(x => x.Brand).HasColumnType("jsonb").HasConversion(
            value => JsonSerializer.Serialize(value, (JsonSerializerOptions?)null),
            value => JsonSerializer.Deserialize<ReceiptBrand>(value, (JsonSerializerOptions?)null)!);
        Money(invoice.Property(x => x.Subtotal), invoice.Property(x => x.Discount), invoice.Property(x => x.Tax),
            invoice.Property(x => x.ServiceCharge), invoice.Property(x => x.Total));

        var item = model.Entity<InvoiceItem>();
        item.ToTable("invoice_items", table => table.HasCheckConstraint("check_invoice_item_total",
            "quantity > 0 AND unit_price >= 0 AND subtotal >= discount AND discount >= 0 AND tax >= 0 AND service_charge >= 0 AND total = subtotal - discount + tax + service_charge"));
        item.HasOne<Invoice>().WithMany(x => x.Items).HasForeignKey(x => x.InvoiceId).OnDelete(DeleteBehavior.Restrict);
        item.HasOne<GuestOrder>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Restrict);
        item.HasOne<OrderItem>().WithMany().HasForeignKey(x => x.OrderItemId).OnDelete(DeleteBehavior.Restrict);
        item.HasIndex(x => x.OrderItemId).IsUnique();
        Money(item.Property(x => x.UnitPrice), item.Property(x => x.Subtotal), item.Property(x => x.Discount),
            item.Property(x => x.Tax), item.Property(x => x.ServiceCharge), item.Property(x => x.Total));

        var payment = model.Entity<Payment>();
        payment.ToTable("payments", table =>
        {
            table.HasCheckConstraint("check_payment_amounts", "amount > 0 AND received >= 0 AND change >= 0 AND change <= received");
            table.HasCheckConstraint("check_payment_tender", "tender_currency IN ('USD','KHR') AND method IN ('CASH_USD','CASH_KHR','KHQR','BANK_TRANSFER','OTHER') AND status IN ('PENDING','SUCCESS','FAILED','CANCELLED')");
        });
        payment.HasOne<Invoice>().WithMany(x => x.Payments).HasForeignKey(x => x.InvoiceId).OnDelete(DeleteBehavior.Restrict);
        payment.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        payment.HasIndex(x => new { x.InvoiceId, x.RequestKey }).IsUnique();
        payment.HasIndex(x => new { x.Method, x.Reference }).IsUnique()
            .HasFilter("status = 'SUCCESS' AND method IN ('KHQR','BANK_TRANSFER') AND reference IS NOT NULL");
        payment.Property(x => x.Method).HasConversion<string>().HasMaxLength(16);
        payment.Property(x => x.Status).HasConversion<string>().HasMaxLength(12);
        payment.Property(x => x.TenderCurrency).HasMaxLength(3);
        payment.Property(x => x.Reference).HasMaxLength(100);
        payment.Property(x => x.RequestFingerprint).HasMaxLength(64);
        Money(payment.Property(x => x.Amount), payment.Property(x => x.Received), payment.Property(x => x.Change));

        var allocation = model.Entity<PaymentAllocation>();
        allocation.ToTable("payment_allocations", table => table.HasCheckConstraint("check_payment_allocation_amount", "amount > 0"));
        allocation.HasOne<Payment>().WithMany(x => x.Allocations).HasForeignKey(x => x.PaymentId).OnDelete(DeleteBehavior.Restrict);
        allocation.HasOne<InvoiceItem>().WithMany().HasForeignKey(x => x.InvoiceItemId).OnDelete(DeleteBehavior.Restrict);
        allocation.HasIndex(x => new { x.PaymentId, x.InvoiceItemId }).IsUnique();
        Money(allocation.Property(x => x.Amount));

        var refund = model.Entity<Refund>();
        refund.ToTable("refunds", table => table.HasCheckConstraint("check_refund_amounts", "amount > 0 AND tender_amount > 0"));
        refund.HasOne<Payment>().WithMany(x => x.Refunds).HasForeignKey(x => x.PaymentId).OnDelete(DeleteBehavior.Restrict);
        refund.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        refund.HasIndex(x => new { x.PaymentId, x.RequestKey }).IsUnique();
        refund.HasIndex(x => x.Reference);
        refund.Property(x => x.Reason).HasMaxLength(300);
        refund.Property(x => x.Reference).HasMaxLength(100);
        Money(refund.Property(x => x.Amount), refund.Property(x => x.TenderAmount));

        var reversal = model.Entity<RefundAllocation>();
        reversal.ToTable("refund_allocations", table => table.HasCheckConstraint("check_refund_allocation_amount", "amount > 0"));
        reversal.HasOne<Refund>().WithMany(x => x.Allocations).HasForeignKey(x => x.RefundId).OnDelete(DeleteBehavior.Restrict);
        reversal.HasOne<InvoiceItem>().WithMany().HasForeignKey(x => x.InvoiceItemId).OnDelete(DeleteBehavior.Restrict);
        reversal.HasIndex(x => new { x.RefundId, x.InvoiceItemId }).IsUnique();
        Money(reversal.Property(x => x.Amount));
    }

    private static void Money(params PropertyBuilder<decimal>[] properties)
    {
        foreach (var property in properties) property.HasPrecision(18, 2);
    }
}


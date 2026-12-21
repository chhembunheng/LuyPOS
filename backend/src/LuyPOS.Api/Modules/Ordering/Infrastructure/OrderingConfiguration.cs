using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.Ordering.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LuyPOS.Api.Modules.Ordering.Infrastructure;

internal static class OrderingConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var order = model.Entity<GuestOrder>();
        order.ToTable("orders", t =>
        {
            t.HasCheckConstraint("check_order_status", "status IN ('PENDING','CONFIRMED','PREPARING','READY','SERVED','COMPLETED','REJECTED','CANCELLED')");
            t.HasCheckConstraint("check_order_currency", "currency IN ('USD','KHR')");
            t.HasCheckConstraint("check_order_source_actor", "(source = 'QR_CODE' AND guest_id IS NOT NULL AND entered_by_user_id IS NULL) OR (source = 'STAFF_POS' AND guest_id IS NULL AND entered_by_user_id IS NOT NULL)");
            t.HasCheckConstraint("check_order_total", "subtotal >= 0 AND tax >= 0 AND service_charge >= 0 AND total = subtotal + tax + service_charge");
        });
        order.Property(x => x.TableNumber).HasMaxLength(32);
        order.Property(x => x.RequestFingerprint).HasMaxLength(64);
        order.Property(x => x.Source).HasConversion<string>().HasMaxLength(16);
        order.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
        order.Property(x => x.Currency).HasMaxLength(3);
        order.Property(x => x.UsdToKhrRate).HasPrecision(11, 4);
        order.Property(x => x.TaxPercent).HasPrecision(5, 2);
        order.Property(x => x.ServiceChargePercent).HasPrecision(5, 2);
        order.Property(x => x.RejectionReason).HasMaxLength(300);
        Money(order.Property(x => x.Total)); Money(order.Property(x => x.Subtotal));
        Money(order.Property(x => x.Tax)); Money(order.Property(x => x.ServiceCharge));
        Money(order.Property(x => x.AdjustedSubtotal)); Money(order.Property(x => x.AdjustedTax));
        Money(order.Property(x => x.AdjustedServiceCharge)); Money(order.Property(x => x.AdjustedTotal));
        order.HasIndex(x => new { x.GuestId, x.IdempotencyKey }).IsUnique();
        order.HasIndex(x => new { x.EnteredByUserId, x.IdempotencyKey }).IsUnique();
        order.HasIndex(x => new { x.TableSessionId, x.Status });
        order.HasIndex(x => new { x.Status, x.Id });
        order.HasOne<TableSession>().WithMany().HasForeignKey(x => x.TableSessionId).OnDelete(DeleteBehavior.Restrict);
        order.HasOne<TableSessionGuest>().WithMany().HasForeignKey(x => x.GuestId).OnDelete(DeleteBehavior.Restrict);
        order.HasOne<User>().WithMany().HasForeignKey(x => x.EnteredByUserId).OnDelete(DeleteBehavior.Restrict);
        order.HasOne<User>().WithMany().HasForeignKey(x => x.RejectedByUserId).OnDelete(DeleteBehavior.Restrict);

        var item = model.Entity<OrderItem>();
        item.ToTable("order_items", t => t.HasCheckConstraint("check_order_item_quantity", "quantity BETWEEN 1 AND 50"));
        item.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
        item.Property(x => x.StockMode).HasConversion<string>().HasMaxLength(16);
        item.Property(x => x.Name).HasMaxLength(160);
        item.Property(x => x.NameKh).HasMaxLength(160);
        item.Property(x => x.VariantName).HasMaxLength(160);
        item.Property(x => x.VariantNameKh).HasMaxLength(160);
        item.Property(x => x.Instructions).HasMaxLength(300);
        item.Property(x => x.CancellationReason).HasMaxLength(300);
        Money(item.Property(x => x.UnitPrice)); Money(item.Property(x => x.UnitCost));
        Money(item.Property(x => x.ChargedUnitPrice)); Money(item.Property(x => x.LineTotal));
        item.HasIndex(x => new { x.ProductId, x.Status, x.StockMode });
        item.HasIndex(x => new { x.StationId, x.Status });
        item.HasOne<GuestOrder>().WithMany(x => x.Items).HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Restrict);
        item.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        item.HasOne<ProductVariant>().WithMany().HasForeignKey(x => x.VariantId).OnDelete(DeleteBehavior.Restrict);
        item.HasOne<PreparationStation>().WithMany().HasForeignKey(x => x.StationId).OnDelete(DeleteBehavior.Restrict);

        var modifier = model.Entity<OrderItemModifier>();
        modifier.ToTable("order_item_modifiers");
        modifier.Property(x => x.Name).HasMaxLength(160);
        modifier.Property(x => x.NameKh).HasMaxLength(160);
        Money(modifier.Property(x => x.AdditionalPrice));
        modifier.HasOne<OrderItem>().WithMany(x => x.Modifiers).HasForeignKey(x => x.OrderItemId).OnDelete(DeleteBehavior.Restrict);
        modifier.HasOne<Modifier>().WithMany().HasForeignKey(x => x.ModifierId).OnDelete(DeleteBehavior.Restrict);
        modifier.HasIndex(x => new { x.OrderItemId, x.ModifierId }).IsUnique();

        var transition = model.Entity<OrderTransition>();
        transition.ToTable("order_transitions");
        transition.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
        transition.Property(x => x.Reason).HasMaxLength(300);
        transition.HasOne<GuestOrder>().WithMany(x => x.Transitions).HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Restrict);
        transition.HasOne<OrderItem>().WithMany().HasForeignKey(x => x.OrderItemId).OnDelete(DeleteBehavior.Restrict);
        transition.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);

        var movement = model.Entity<OrderStockMovement>();
        movement.ToTable("order_stock_movements", t =>
        {
            t.HasCheckConstraint("check_order_stock_movement", "balance_after >= 0 AND ((kind = 'SALE' AND quantity_change < 0 AND order_item_id IS NULL) OR (kind = 'RETURN' AND quantity_change > 0 AND order_item_id IS NOT NULL))");
        });
        movement.Property(x => x.Kind).HasConversion<string>().HasMaxLength(12);
        movement.HasOne<GuestOrder>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<OrderItem>().WithMany().HasForeignKey(x => x.OrderItemId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        movement.HasIndex(x => new { x.OrderId, x.ProductId }).IsUnique().HasFilter("kind = 'SALE'");
        movement.HasIndex(x => x.OrderItemId).IsUnique().HasFilter("kind = 'RETURN'");
    }

    private static void Money<T>(PropertyBuilder<T> property) => property.HasPrecision(18, 2);
}

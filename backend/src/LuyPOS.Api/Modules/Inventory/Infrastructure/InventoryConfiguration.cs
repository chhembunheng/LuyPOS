using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Modules.Ordering.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Inventory.Infrastructure;

internal static class InventoryConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var supplier = model.Entity<Supplier>();
        supplier.ToTable("suppliers");
        supplier.Property(x => x.Code).HasMaxLength(32);
        supplier.Property(x => x.Name).HasMaxLength(140);
        supplier.Property(x => x.Contact).HasMaxLength(120);
        supplier.Property(x => x.Email).HasMaxLength(254);
        supplier.Property(x => x.Phone).HasMaxLength(40);
        supplier.Property(x => x.Address).HasMaxLength(300);
        supplier.Property<long>("BranchId");
        supplier.HasIndex("BranchId", nameof(Supplier.Code)).IsUnique();
        supplier.HasIndex(x => new { x.IsActive, x.Name });

        var purchase = model.Entity<Purchase>();
        purchase.ToTable("purchases", t => t.HasCheckConstraint("check_purchase_state",
            "total >= 0 AND revision > 0 AND currency IN ('USD','KHR') AND " +
            "((status = 'DRAFT' AND received_at IS NULL AND cancelled_at IS NULL) OR " +
            "(status = 'RECEIVED' AND received_at IS NOT NULL AND received_by_user_id IS NOT NULL AND cancelled_at IS NULL) OR " +
            "(status = 'CANCELLED' AND cancelled_at IS NOT NULL AND cancelled_by_user_id IS NOT NULL AND received_at IS NULL))"));
        purchase.Property(x => x.Status).HasConversion<string>().HasMaxLength(12);
        purchase.Property(x => x.SupplierCode).HasMaxLength(32);
        purchase.Property(x => x.SupplierName).HasMaxLength(140);
        purchase.Property(x => x.Reference).HasMaxLength(100);
        purchase.Property(x => x.RequestFingerprint).HasMaxLength(64);
        purchase.Property(x => x.Currency).HasMaxLength(3);
        purchase.Property(x => x.Notes).HasMaxLength(500);
        purchase.Property(x => x.CancellationReason).HasMaxLength(300);
        purchase.Property(x => x.Total).HasPrecision(18, 2);
        purchase.HasIndex(x => new { x.CreatedByUserId, x.RequestKey }).IsUnique();
        purchase.HasIndex(x => new { x.SupplierId, x.Reference }).IsUnique().HasFilter("reference IS NOT NULL AND status <> 'CANCELLED'");
        purchase.HasIndex(x => new { x.Status, x.Id });
        purchase.HasOne<Supplier>().WithMany().HasForeignKey(x => x.SupplierId).OnDelete(DeleteBehavior.Restrict);
        purchase.HasOne<User>().WithMany().HasForeignKey(x => x.CreatedByUserId).OnDelete(DeleteBehavior.Restrict);
        purchase.HasOne<User>().WithMany().HasForeignKey(x => x.ReceivedByUserId).OnDelete(DeleteBehavior.Restrict);
        purchase.HasOne<User>().WithMany().HasForeignKey(x => x.CancelledByUserId).OnDelete(DeleteBehavior.Restrict);

        var item = model.Entity<PurchaseItem>();
        item.ToTable("purchase_items", t => t.HasCheckConstraint("check_purchase_item_amounts", "quantity > 0 AND unit_cost >= 0 AND total >= 0"));
        item.Property(x => x.Sku).HasMaxLength(64);
        item.Property(x => x.ProductName).HasMaxLength(160);
        item.Property(x => x.UnitCost).HasPrecision(18, 2);
        item.Property(x => x.Total).HasPrecision(18, 2);
        item.HasOne<Purchase>().WithMany(x => x.Items).HasForeignKey(x => x.PurchaseId).OnDelete(DeleteBehavior.Cascade);
        item.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        item.HasIndex(x => new { x.PurchaseId, x.ProductId }).IsUnique();

        var movement = model.Entity<StockMovement>();
        movement.ToTable("order_stock_movements", t => t.HasCheckConstraint("check_order_stock_movement",
            "balance_after >= 0 AND ((kind = 'SALE' AND quantity_change < 0 AND order_id IS NOT NULL AND order_item_id IS NULL AND purchase_item_id IS NULL) OR " +
            "(kind = 'RETURN' AND quantity_change > 0 AND order_id IS NOT NULL AND order_item_id IS NOT NULL AND purchase_item_id IS NULL) OR " +
            "(kind = 'PURCHASE' AND quantity_change > 0 AND purchase_item_id IS NOT NULL AND order_id IS NULL AND order_item_id IS NULL) OR " +
            "(order_id IS NULL AND order_item_id IS NULL AND purchase_item_id IS NULL AND " +
            "((kind = 'OPENING' AND quantity_change >= 0) OR (kind = 'ADJUSTMENT' AND quantity_change <> 0) OR " +
            "(kind IN ('DAMAGE','EXPIRED') AND quantity_change < 0))))"));
        movement.Property(x => x.Kind).HasConversion<string>().HasMaxLength(12);
        movement.Property(x => x.Sku).HasMaxLength(64);
        movement.Property(x => x.ProductName).HasMaxLength(160);
        movement.Property(x => x.Reason).HasMaxLength(300);
        movement.HasOne<GuestOrder>().WithMany().HasForeignKey(x => x.OrderId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<OrderItem>().WithMany().HasForeignKey(x => x.OrderItemId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<PurchaseItem>().WithMany().HasForeignKey(x => x.PurchaseItemId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne(x => x.Product).WithMany().HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        movement.HasIndex(x => new { x.OrderId, x.ProductId }).IsUnique().HasFilter("kind = 'SALE'");
        movement.HasIndex(x => x.OrderItemId).IsUnique().HasFilter("kind = 'RETURN'");
        movement.HasIndex(x => x.PurchaseItemId).IsUnique().HasFilter("purchase_item_id IS NOT NULL");
        movement.HasIndex(x => new { x.EmployeeId, x.RequestKey }).IsUnique().HasFilter("request_key IS NOT NULL");
        movement.HasIndex(x => new { x.ProductId, x.CreatedAt, x.Id });
        movement.HasIndex(x => new { x.Kind, x.CreatedAt, x.Id });
        movement.HasIndex(x => new { x.CreatedAt, x.Id });
    }
}


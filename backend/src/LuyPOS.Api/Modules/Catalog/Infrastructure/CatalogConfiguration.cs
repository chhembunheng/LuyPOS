using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LuyPOS.Api.Modules.Catalog.Infrastructure;

internal static class CatalogConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var categories = model.Entity<ProductCategory>();
        categories.ToTable("product_categories");
        Localized(categories);
        categories.Property(x => x.Description).HasMaxLength(500);
        categories.Property(x => x.NormalizedName).HasMaxLength(320);
        categories.Property<long>("BranchId");
        categories.HasIndex("BranchId", nameof(ProductCategory.NormalizedName)).IsUnique().HasFilter("deleted_at IS NULL");

        var stations = model.Entity<PreparationStation>();
        stations.ToTable("preparation_stations", table =>
            table.HasCheckConstraint("check_preparation_station_kind", "kind IN ('KITCHEN','BAR','DESSERT','CUSTOM')"));
        Localized(stations);
        stations.Property(x => x.Code).HasMaxLength(32);
        stations.Property(x => x.Kind).HasConversion<string>().HasMaxLength(16);
        stations.Property<long>("BranchId");
        stations.HasIndex("BranchId", nameof(PreparationStation.Code)).IsUnique().HasFilter("deleted_at IS NULL");
        stations.HasData(
            new { Id = 1L, BranchId = 1L, Name = "Kitchen", NameKh = "ផ្ទះបាយ", Code = "KITCHEN", Kind = StationKind.KITCHEN, DisplayOrder = 0, IsActive = true },
            new { Id = 2L, BranchId = 1L, Name = "Bar", NameKh = "បារ", Code = "BAR", Kind = StationKind.BAR, DisplayOrder = 1, IsActive = true },
            new { Id = 3L, BranchId = 1L, Name = "Dessert", NameKh = "បង្អែម", Code = "DESSERT", Kind = StationKind.DESSERT, DisplayOrder = 2, IsActive = true });

        var staff = model.Entity<StaffStation>();
        staff.ToTable("staff_stations");
        Audit(staff);
        staff.HasOne<PreparationStation>().WithMany(x => x.Staff).HasForeignKey(x => x.StationId).OnDelete(DeleteBehavior.Restrict);
        staff.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        staff.HasIndex(x => new { x.StationId, x.UserId }).IsUnique().HasFilter("deleted_at IS NULL");

        var groups = model.Entity<ModifierGroup>();
        groups.ToTable("modifier_groups", table =>
            table.HasCheckConstraint("check_modifier_group_selections", "min_selections >= 0 AND max_selections BETWEEN 1 AND 50 AND min_selections <= max_selections"));
        Localized(groups);
        groups.Property(x => x.NormalizedName).HasMaxLength(320);
        groups.Property<long>("BranchId");
        groups.HasIndex("BranchId", nameof(ModifierGroup.NormalizedName)).IsUnique().HasFilter("deleted_at IS NULL");

        var modifiers = model.Entity<Modifier>();
        modifiers.ToTable("modifiers", table => table.HasCheckConstraint("check_modifier_price", "additional_price >= 0"));
        Localized(modifiers);
        modifiers.Property(x => x.AdditionalPrice).HasPrecision(18, 2);
        modifiers.HasOne<ModifierGroup>().WithMany(x => x.Options).HasForeignKey(x => x.ModifierGroupId).OnDelete(DeleteBehavior.Restrict);

        var product = model.Entity<Product>();
        product.ToTable("products", table =>
        {
            table.HasCheckConstraint("check_product_type", "product_type IN ('FOOD','DRINK','DESSERT','OTHER')");
            table.HasCheckConstraint("check_product_stock_tracking", "stock_tracking_mode IN ('NONE','DIRECT')");
            table.HasCheckConstraint("check_product_preparation_minutes", "preparation_minutes BETWEEN 0 AND 1440");
            table.HasCheckConstraint("check_product_display_order", "display_order >= 0");
        });
        product.Property(x => x.NameKh).HasMaxLength(160);
        product.Property(x => x.DescriptionKh).HasMaxLength(500);
        product.Property(x => x.ImageUrl).HasMaxLength(1000);
        product.Property(x => x.ProductType).HasConversion<string>().HasMaxLength(16)
            .HasDefaultValue(ProductKind.OTHER).HasSentinel(ProductKind.OTHER);
        product.Property(x => x.StockTrackingMode).HasConversion<string>().HasMaxLength(16).HasDefaultValue(StockTrackingMode.NONE);
        product.HasOne<ProductCategory>().WithMany().HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
        product.HasOne<PreparationStation>().WithMany().HasForeignKey(x => x.StationId).OnDelete(DeleteBehavior.Restrict);

        var links = model.Entity<ProductModifierGroup>();
        links.ToTable("product_modifier_groups");
        Audit(links);
        links.HasOne<Product>().WithMany(x => x.ModifierGroups).HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        links.HasOne<ModifierGroup>().WithMany().HasForeignKey(x => x.ModifierGroupId).OnDelete(DeleteBehavior.Restrict);
        links.HasIndex(x => new { x.ProductId, x.ModifierGroupId }).IsUnique().HasFilter("deleted_at IS NULL");

        var variants = model.Entity<ProductVariant>();
        variants.ToTable("product_variants", table => table.HasCheckConstraint("check_variant_price", "unit_price >= 0"));
        Localized(variants);
        variants.Property(x => x.Sku).HasMaxLength(64);
        variants.Property(x => x.UnitPrice).HasPrecision(18, 2);
        variants.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        variants.HasIndex(x => new { x.ProductId, x.Sku }).IsUnique().HasFilter("deleted_at IS NULL");
    }

    private static void Localized<T>(EntityTypeBuilder<T> entity) where T : LocalizedCatalogItem
    {
        Audit(entity);
        entity.Property(x => x.Name).HasMaxLength(160);
        entity.Property(x => x.NameKh).HasMaxLength(160);
        entity.HasIndex(x => x.DisplayOrder);
    }

    private static void Audit<T>(EntityTypeBuilder<T> entity) where T : AuditableEntity
    {
        entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        entity.Property(x => x.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        entity.HasIndex(x => x.DeletedAt);
    }
}

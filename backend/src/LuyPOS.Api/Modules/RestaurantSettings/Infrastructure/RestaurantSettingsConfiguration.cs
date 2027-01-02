using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LuyPOS.Api.Modules.RestaurantSettings.Infrastructure;

internal sealed class RestaurantSettingsConfiguration : IEntityTypeConfiguration<RestaurantSetting>
{
    public void Configure(EntityTypeBuilder<RestaurantSetting> entity)
    {
        entity.ToTable("restaurant_settings", table =>
        {
            table.HasCheckConstraint("check_restaurant_settings_singleton", "id = 1 AND deleted_at IS NULL");
            table.HasCheckConstraint("check_restaurant_settings_currency", "currency IN ('USD','KHR') AND usd_to_khr_rate BETWEEN 0.0001 AND 1000000");
            table.HasCheckConstraint("check_restaurant_settings_charges", "tax_percent BETWEEN 0 AND 100 AND service_charge_percent BETWEEN 0 AND 100");
            table.HasCheckConstraint("check_restaurant_settings_timeout", "table_session_timeout_minutes BETWEEN 15 AND 1440");
        });
        entity.Property(x => x.Id).ValueGeneratedNever();
        entity.Property(x => x.NameEn).HasMaxLength(160);
        entity.Property(x => x.NameKh).HasMaxLength(160);
        entity.Property(x => x.LogoUrl).HasMaxLength(1000);
        entity.Property(x => x.Address).HasMaxLength(500);
        entity.Property(x => x.Phone).HasMaxLength(40);
        entity.Property(x => x.Email).HasMaxLength(254);
        entity.Property(x => x.OpeningHours).HasMaxLength(1000);
        entity.Property(x => x.Currency).HasMaxLength(3);
        entity.Property(x => x.UsdToKhrRate).HasPrecision(11, 4);
        entity.Property(x => x.TaxPercent).HasPrecision(5, 2);
        entity.Property(x => x.ServiceChargePercent).HasPrecision(5, 2);
        entity.Property(x => x.ReceiptHeader).HasMaxLength(1000);
        entity.Property(x => x.ReceiptFooter).HasMaxLength(1000);
        entity.Property(x => x.ReceiptPaperWidth).HasDefaultValue(80);
        entity.Property(x => x.TimeZone).HasMaxLength(100);
        entity.Property(x => x.DefaultLanguage).HasMaxLength(10);
        entity.Property(x => x.Version).HasColumnName("xmin").IsRowVersion();
        entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        entity.Property(x => x.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        entity.HasData(new RestaurantSetting { Id = RestaurantSetting.SingletonId });
    }
}

using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace LuyPOS.Api.Modules.Dining.Infrastructure;

internal static class DiningConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var area = model.Entity<DiningArea>();
        area.ToTable("dining_areas", t => t.HasCheckConstraint("check_dining_area_display_order", "display_order >= 0"));
        Audit(area);
        area.Property(x => x.Name).HasMaxLength(120);
        area.Property(x => x.NameKh).HasMaxLength(120);
        area.Property(x => x.NormalizedName).HasMaxLength(240);
        area.Property<long>("BranchId");
        area.HasIndex("BranchId", nameof(DiningArea.NormalizedName)).IsUnique().HasFilter("deleted_at IS NULL");

        var table = model.Entity<RestaurantTable>();
        table.ToTable("restaurant_tables", t =>
        {
            t.HasCheckConstraint("check_table_seat_capacity", "seat_capacity BETWEEN 1 AND 50");
            t.HasCheckConstraint("check_table_idle_state", "idle_state IN ('AVAILABLE','CLEANING','OUT_OF_SERVICE')");
        });
        Audit(table);
        table.Property(x => x.Number).HasMaxLength(32);
        table.Property(x => x.DisplayName).HasMaxLength(120);
        table.Property(x => x.IdleState).HasConversion<string>().HasMaxLength(16);
        table.Property<long>("BranchId");
        table.HasIndex("BranchId", nameof(RestaurantTable.Number)).IsUnique().HasFilter("deleted_at IS NULL");
        table.HasOne(x => x.Area).WithMany().HasForeignKey(x => x.DiningAreaId).OnDelete(DeleteBehavior.Restrict);

        var qr = model.Entity<TableQrCode>();
        qr.ToTable("table_qr_codes", t =>
            t.HasCheckConstraint("check_table_qr_token", "public_token ~ '^[A-Za-z0-9_-]{32}$'"));
        Audit(qr);
        qr.Property(x => x.PublicToken).HasMaxLength(32);
        qr.HasIndex(x => x.PublicToken).IsUnique();
        qr.HasIndex(x => x.TableId).IsUnique().HasFilter("revoked_at IS NULL AND deleted_at IS NULL");
        qr.HasOne(x => x.Table).WithMany(x => x.QrCodes).HasForeignKey(x => x.TableId).OnDelete(DeleteBehavior.Restrict);

        var session = model.Entity<TableSession>();
        session.ToTable("table_sessions", t =>
        {
            t.HasCheckConstraint("check_table_session_status", "status IN ('OPEN','BILL_REQUESTED','CLOSED','CANCELLED')");
            t.HasCheckConstraint("check_table_session_closed", "(status IN ('CLOSED','CANCELLED')) = (closed_at IS NOT NULL)");
            t.HasCheckConstraint("check_table_session_times", "expires_at > opened_at");
            t.HasCheckConstraint("check_table_session_ordering_token", "ordering_token ~ '^[A-Za-z0-9_-]{32}$'");
        });
        Audit(session);
        session.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
        session.Property(x => x.OrderingToken).HasMaxLength(32);
        session.HasIndex(x => x.OrderingToken).IsUnique();
        session.HasIndex(x => x.TableId).IsUnique().HasFilter("status IN ('OPEN','BILL_REQUESTED')");
        session.HasIndex(x => new { x.TableId, x.OpenedAt });
        session.HasOne(x => x.Table).WithMany(x => x.Sessions).HasForeignKey(x => x.TableId).OnDelete(DeleteBehavior.Restrict);
        session.HasOne<User>().WithMany().HasForeignKey(x => x.OpenedByUserId).OnDelete(DeleteBehavior.Restrict);
        session.HasOne<User>().WithMany().HasForeignKey(x => x.ClosedByUserId).OnDelete(DeleteBehavior.Restrict);
        session.HasOne<TableSession>().WithMany().HasForeignKey(x => x.MergedIntoSessionId).OnDelete(DeleteBehavior.Restrict);

        var guest = model.Entity<TableSessionGuest>();
        guest.ToTable("table_session_guests");
        Audit(guest);
        guest.Property(x => x.TokenHash).HasMaxLength(64);
        guest.Property(x => x.CartKey).HasDefaultValueSql("gen_random_uuid()");
        guest.HasIndex(x => x.CartKey).IsUnique();
        guest.HasIndex(x => x.TokenHash).IsUnique();
        guest.HasIndex(x => new { x.TableSessionId, x.ExpiresAt }).HasFilter("revoked_at IS NULL AND deleted_at IS NULL");
        guest.HasOne(x => x.Session).WithMany(x => x.Guests).HasForeignKey(x => x.TableSessionId).OnDelete(DeleteBehavior.Restrict);
    }

    private static void Audit<T>(EntityTypeBuilder<T> entity) where T : AuditableEntity
    {
        entity.Property(x => x.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
        entity.Property(x => x.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP");
    }
}

using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using LuyPOS.Api.Modules.ServiceDesk.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.ServiceDesk.Infrastructure;

internal static class ServiceDeskConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var request = model.Entity<ServiceRequest>();
        request.ToTable("service_requests");
        request.Property(x => x.Kind).HasConversion<string>().HasMaxLength(16);
        request.Property(x => x.Status).HasConversion<string>().HasMaxLength(16);
        request.Property(x => x.Note).HasMaxLength(200);
        request.HasIndex(x => new { x.TableSessionId, x.Kind }).IsUnique()
            .HasFilter("status IN ('PENDING','ACKNOWLEDGED') AND deleted_at IS NULL");
        request.HasIndex(x => new { x.Status, x.Id });
        request.HasOne<TableSession>().WithMany().HasForeignKey(x => x.TableSessionId).OnDelete(DeleteBehavior.Restrict);
        request.HasOne<TableSessionGuest>().WithMany().HasForeignKey(x => x.GuestId).OnDelete(DeleteBehavior.Restrict);
        request.HasOne<User>().WithMany().HasForeignKey(x => x.AcknowledgedByUserId).OnDelete(DeleteBehavior.Restrict);
        request.HasOne<User>().WithMany().HasForeignKey(x => x.HandledByUserId).OnDelete(DeleteBehavior.Restrict);
    }
}

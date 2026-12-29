using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Finance.Infrastructure;

internal static class FinanceConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var shift = model.Entity<CashierShift>();
        shift.ToTable("cashier_shifts", t => t.HasCheckConstraint("check_shift_counts",
            "opening_usd >= 0 AND opening_khr >= 0 AND (closed_at IS NULL OR " +
            "(actual_usd IS NOT NULL AND actual_usd >= 0 AND actual_khr IS NOT NULL AND actual_khr >= 0 AND expected_usd IS NOT NULL AND expected_khr IS NOT NULL))"));
        shift.Property(x => x.OpeningUsd).HasPrecision(18, 2);
        shift.Property(x => x.OpeningKhr).HasPrecision(18, 2);
        shift.Property(x => x.ActualUsd).HasPrecision(18, 2);
        shift.Property(x => x.ActualKhr).HasPrecision(18, 2);
        shift.Property(x => x.ExpectedUsd).HasPrecision(18, 2);
        shift.Property(x => x.ExpectedKhr).HasPrecision(18, 2);
        shift.Property(x => x.ClosingNote).HasMaxLength(300);
        shift.Property<long>("BranchId");
        shift.HasIndex("BranchId", nameof(CashierShift.EmployeeId)).IsUnique().HasFilter("closed_at IS NULL");
        shift.HasIndex(x => new { x.EmployeeId, x.RequestKey }).IsUnique();
        shift.HasIndex(x => x.OpenedAt);
        shift.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);

        var expense = model.Entity<OperatingExpense>();
        expense.ToTable("operating_expenses", t => t.HasCheckConstraint("check_operating_expense",
            "amount > 0 AND currency IN ('USD','KHR')"));
        expense.Property(x => x.Amount).HasPrecision(18, 2);
        expense.Property(x => x.Currency).HasMaxLength(3);
        expense.Property(x => x.Category).HasConversion<string>().HasMaxLength(24);
        expense.Property(x => x.Description).HasMaxLength(300);
        expense.Property(x => x.Reference).HasMaxLength(100);
        expense.Property(x => x.Fingerprint).HasMaxLength(64);
        expense.Property(x => x.VoidReason).HasMaxLength(300);
        expense.HasIndex(x => new { x.EmployeeId, x.RequestKey }).IsUnique();
        expense.HasIndex(x => new { x.BusinessDay, x.Category });
        expense.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        expense.HasOne<User>().WithMany().HasForeignKey(x => x.VoidedByUserId).OnDelete(DeleteBehavior.Restrict);
        expense.HasOne<CashierShift>().WithMany().HasForeignKey(x => x.ShiftId).OnDelete(DeleteBehavior.Restrict);

        var movement = model.Entity<CashMovement>();
        movement.ToTable("cash_movements", t => t.HasCheckConstraint("check_cash_movement",
            "currency IN ('USD','KHR') AND ((kind IN ('IN','SALE','EXPENSE_REVERSAL') AND amount > 0) OR " +
            "(kind IN ('OUT','REFUND','EXPENSE') AND amount < 0))"));
        movement.Property(x => x.Amount).HasPrecision(18, 2);
        movement.Property(x => x.Currency).HasMaxLength(3);
        movement.Property(x => x.Kind).HasConversion<string>().HasMaxLength(20);
        movement.Property(x => x.Reason).HasMaxLength(300);
        movement.HasIndex(x => x.PaymentId).IsUnique();
        movement.HasIndex(x => x.RefundId).IsUnique();
        movement.HasIndex(x => new { x.ExpenseId, x.Kind }).IsUnique();
        movement.HasIndex(x => new { x.EmployeeId, x.RequestKey }).IsUnique();
        movement.HasOne<CashierShift>().WithMany(x => x.Movements).HasForeignKey(x => x.ShiftId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<User>().WithMany().HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<Payment>().WithMany().HasForeignKey(x => x.PaymentId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<Refund>().WithMany().HasForeignKey(x => x.RefundId).OnDelete(DeleteBehavior.Restrict);
        movement.HasOne<OperatingExpense>().WithMany().HasForeignKey(x => x.ExpenseId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<Payment>().HasIndex(x => x.CreatedAt);
        model.Entity<Refund>().HasIndex(x => x.CreatedAt);
        model.Entity<Invoice>().HasIndex(x => x.CheckedOutAt);
    }
}


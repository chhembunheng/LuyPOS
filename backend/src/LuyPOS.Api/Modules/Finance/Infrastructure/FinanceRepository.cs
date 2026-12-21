using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Billing.Application;
using LuyPOS.Api.Modules.Finance.Application;
using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Finance.Infrastructure;

public sealed class FinanceRepository(LuyPosDbContext db) : IFinanceRepository, ICashTenderJournal
{
    public async Task<TimeZoneInfo> TimeZoneAsync(CancellationToken ct) => TimeZoneInfo.FindSystemTimeZoneById(
        await db.RestaurantSettings.Where(x => x.Id == RestaurantSetting.SingletonId).Select(x => x.TimeZone).SingleAsync(ct));

    public async Task<FinancePage<ExpenseView>> ExpensesAsync(BusinessPeriod period, ExpenseQuery query, CancellationToken ct)
    {
        var expenses = db.Set<OperatingExpense>().AsNoTracking().Where(x => x.BusinessDay >= period.From && x.BusinessDay <= period.To);
        if (!query.IncludeVoided) expenses = expenses.Where(x => x.VoidedAt == null);
        var total = await expenses.CountAsync(ct);
        var page = await ExpenseViews(expenses.OrderByDescending(x => x.BusinessDay).ThenByDescending(x => x.Id))
            .Skip((query.Page - 1) * 25).Take(25).ToArrayAsync(ct);
        return new FinancePage<ExpenseView>(page, query.Page, total);
    }

    public Task<ExpenseView> ExpenseViewAsync(long id, CancellationToken ct) => ExpenseViews(
        db.Set<OperatingExpense>().AsNoTracking().Where(x => x.Id == id)).SingleAsync(ct);

    public Task<OperatingExpense?> ExpenseAsync(long id, CancellationToken ct) =>
        db.Set<OperatingExpense>().SingleOrDefaultAsync(x => x.Id == id, ct);

    public Task<OperatingExpense?> ExpenseByKeyAsync(long employee, Guid key, CancellationToken ct) =>
        db.Set<OperatingExpense>().SingleOrDefaultAsync(x => x.EmployeeId == employee && x.RequestKey == key, ct);

    public async Task<FinancePage<ShiftRow>> ShiftsAsync(BusinessPeriod period, long? employee, int page, CancellationToken ct)
    {
        var shifts = db.Set<CashierShift>().AsNoTracking().Where(x => x.OpenedAt >= period.Start && x.OpenedAt < period.End
            && (!employee.HasValue || x.EmployeeId == employee));
        var total = await shifts.CountAsync(ct);
        var rows = await shifts.OrderByDescending(x => x.Id).Skip((page - 1) * 25).Take(25)
            .Select(x => new ShiftRow(x.Id, x.Cashier, x.OpenedAt, x.ClosedAt)).ToArrayAsync(ct);
        return new FinancePage<ShiftRow>(rows, page, total);
    }

    public Task<CashierShift?> ActiveAsync(long employee, CancellationToken ct) => Shifts
        .SingleOrDefaultAsync(x => x.EmployeeId == employee && x.ClosedAt == null, ct);
    public Task<CashierShift?> ShiftAsync(long id, long? employee, CancellationToken ct) => Shifts
        .SingleOrDefaultAsync(x => x.Id == id && (!employee.HasValue || x.EmployeeId == employee), ct);
    public Task<CashierShift?> ShiftByKeyAsync(long employee, Guid key, CancellationToken ct) => Shifts
        .SingleOrDefaultAsync(x => x.EmployeeId == employee && x.RequestKey == key, ct);
    public Task<CashMovement?> CashByKeyAsync(long employee, Guid key, CancellationToken ct) =>
        db.Set<CashMovement>().SingleOrDefaultAsync(x => x.EmployeeId == employee && x.RequestKey == key, ct);

    public async Task RecordAsync(long employeeId, string currency, decimal amount, long? paymentId, long? refundId, CancellationToken ct)
    {
        var shiftId = await db.Set<CashierShift>().Where(x => x.EmployeeId == employeeId && x.ClosedAt == null)
            .Select(x => (long?)x.Id).SingleOrDefaultAsync(ct);
        if (shiftId is null) return;
        Add(new CashMovement { ShiftId = shiftId.Value, EmployeeId = employeeId, Currency = currency, Amount = amount,
            PaymentId = paymentId, RefundId = refundId, Kind = paymentId.HasValue ? CashKind.SALE : CashKind.REFUND });
    }

    public void Add(OperatingExpense expense) => db.Add(expense);
    public void Add(CashierShift shift) => db.Add(shift);
    public void Add(CashMovement movement) => db.Add(movement);
    public void Audit(long employee, string action, string key, long id) =>
        db.AuditLogs.Add(AccessChangeAudit.Create(employee, action, key, id));

    private IQueryable<CashierShift> Shifts => db.Set<CashierShift>().Include(x => x.Movements);
    private IQueryable<ExpenseView> ExpenseViews(IQueryable<OperatingExpense> expenses) => expenses.Select(x =>
        new ExpenseView(x.Id, x.Category.ToString(), x.BusinessDay, x.Currency, x.Amount, x.Description, x.Reference, x.EmployeeId,
            db.Users.Where(u => u.Id == x.EmployeeId).Select(u => u.Name).FirstOrDefault() ?? "", x.ShiftId, x.VoidedAt, x.VoidReason));
}


using LuyPOS.Api.Modules.Finance.Domain;

namespace LuyPOS.Api.Modules.Finance.Application;

public interface IFinanceRepository
{
    Task<TimeZoneInfo> TimeZoneAsync(CancellationToken ct);
    Task<FinancePage<ExpenseView>> ExpensesAsync(BusinessPeriod period, ExpenseQuery query, CancellationToken ct);
    Task<ExpenseView> ExpenseViewAsync(long id, CancellationToken ct);
    Task<OperatingExpense?> ExpenseAsync(long id, CancellationToken ct);
    Task<OperatingExpense?> ExpenseByKeyAsync(long employee, Guid key, CancellationToken ct);
    Task<FinancePage<ShiftRow>> ShiftsAsync(BusinessPeriod period, long? employee, int page, CancellationToken ct);
    Task<CashierShift?> ActiveAsync(long employee, CancellationToken ct);
    Task<CashierShift?> ShiftAsync(long id, long? employee, CancellationToken ct);
    Task<CashierShift?> ShiftByKeyAsync(long employee, Guid key, CancellationToken ct);
    Task<CashMovement?> CashByKeyAsync(long employee, Guid key, CancellationToken ct);
    void Add(OperatingExpense expense);
    void Add(CashierShift shift);
    void Add(CashMovement movement);
    void Audit(long employee, string action, string key, long id);
}


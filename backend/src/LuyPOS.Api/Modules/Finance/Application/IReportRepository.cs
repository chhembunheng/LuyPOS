using LuyPOS.Api.Modules.Finance.Domain;

namespace LuyPOS.Api.Modules.Finance.Application;

public sealed record TenderRow(long Id, string Cashier, string Method, string Currency, decimal Amount, DateTime Time,
    string TenderCurrency, decimal TenderAmount, long InvoiceId, string? Reference);
public sealed record SaleRow(long OrderId, long ProductId, string Sku, string Product, string Category, string Currency,
    int Quantity, decimal NetSales, decimal? Cost);
public sealed record ExpenseRow(string Category, string Currency, decimal Amount, DateOnly Day, string Description, string Employee);
public sealed record InventoryReportRow(string Sku, string Name, int Quantity, int ReorderLevel, decimal? UnitCost);
public sealed record StockHistoryRow(DateTime? Time, string Sku, string Name, string Kind, int Change, int Balance, string? Reason);
public sealed record CancelledRow(long Id, string Table, DateTime Time, string Status, string? Reason, string? Employee);
public sealed record OperationsCount(int Orders, int PendingOrders, int ActiveTables, int AvailableTables, int? LowStock);
public sealed record ProfitRefund(string Currency, decimal MerchandiseAmount);

public interface IReportRepository
{
    Task<TenderRow[]> TendersAsync(BusinessPeriod dates, bool refunds, CancellationToken ct);
    Task<SaleRow[]> SalesAsync(BusinessPeriod dates, CancellationToken ct);
    Task<ProfitRefund[]> ProfitRefundsAsync(BusinessPeriod dates, CancellationToken ct);
    Task<ExpenseRow[]> ExpensesAsync(BusinessPeriod dates, CancellationToken ct);
    Task<(string Currency, InventoryReportRow[] Items)> InventoryAsync(bool viewCost, CancellationToken ct);
    Task<StockHistoryRow[]> MovementsAsync(BusinessPeriod dates, CancellationToken ct);
    Task<CancelledRow[]> CancelledAsync(BusinessPeriod dates, CancellationToken ct);
    Task<CashierShift[]> ShiftsAsync(BusinessPeriod dates, long? employee, CancellationToken ct);
    Task<OperationsCount> OperationsAsync(BusinessPeriod date, bool inventory, CancellationToken ct);
}


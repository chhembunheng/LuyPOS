using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace LuyPOS.Api.Modules.Finance.Application;

public class FinanceQuery
{
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
    [Range(1, 1000000)] public int Page { get; set; } = 1;
}

public sealed class ExpenseQuery : FinanceQuery
{
    public bool IncludeVoided { get; set; }
}

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ExpenseRequest(Guid RequestKey, [Required, StringLength(24)] string Category, DateOnly? BusinessDay,
    [Required, RegularExpression("^(USD|KHR)$")] string Currency, decimal Amount,
    [Required, StringLength(300)] string Description, [StringLength(100)] string? Reference, bool FromDrawer);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record OpenShiftRequest(Guid RequestKey, decimal OpeningUsd, decimal OpeningKhr);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ManualCashRequest(Guid RequestKey, [Required, RegularExpression("^(IN|OUT)$")] string Kind,
    [Required, RegularExpression("^(USD|KHR)$")] string Currency, decimal Amount, [Required, StringLength(300)] string Reason);

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record CloseShiftRequest(decimal ActualUsd, decimal ActualKhr, [StringLength(300)] string? Note);

public sealed record ExpenseView(long Id, string Category, DateOnly BusinessDay, string Currency, decimal Amount,
    string Description, string? Reference, long EmployeeId, string Employee, long? ShiftId, DateTime? VoidedAt, string? VoidReason);
public sealed record FinancePage<T>(T[] Items, int Page, int Total);
public sealed record CashEntry(long Id, string Kind, string Currency, decimal Amount, string? Reason, DateTime? CreatedAt,
    long? PaymentId, long? RefundId, long? ExpenseId);
public sealed record DrawerAmount(string Currency, decimal Opening, decimal In, decimal Out, decimal Sales,
    decimal Refunds, decimal Expenses, decimal Expected, decimal? Actual, decimal? Difference);
public sealed record ShiftRow(long Id, string Cashier, DateTime OpenedAt, DateTime? ClosedAt);
public sealed record ShiftView(long Id, string Cashier, DateTime OpenedAt, DateTime? ClosedAt, string? ClosingNote,
    DrawerAmount[] Cash, CashEntry[] Entries);

public static class ReportCatalog
{
    public static IReadOnlyDictionary<string, string> RequiredPermissions { get; } = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["daily-closing"] = "report.revenue",
        ["sales"] = "report.revenue",
        ["products"] = "report.revenue",
        ["categories"] = "report.revenue",
        ["employees"] = "report.revenue",
        ["payments"] = "report.revenue",
        ["refunds"] = "report.revenue",
        ["payment-methods"] = "report.revenue",
        ["order-value"] = "report.revenue",
        ["profit"] = "report.profit",
        ["inventory"] = "inventory.view",
        ["movements"] = "inventory.view",
        ["low-stock"] = "inventory.view",
        ["expenses"] = "expense.view",
        ["expense-categories"] = "expense.view",
        ["expense-days"] = "expense.view",
        ["shifts"] = "shift.view",
        ["cancelled"] = "order.view"
    };
}

public sealed class ReportQuery : IValidatableObject
{
    public string Kind { get; set; } = "sales";
    [RegularExpression("^(day|week|month)$")] public string Group { get; set; } = "day";
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (string.IsNullOrEmpty(Kind) || !ReportCatalog.RequiredPermissions.ContainsKey(Kind))
            yield return new ValidationResult("Choose a supported report type.", [nameof(Kind)]);
    }
}
public sealed record ReportView(string Title, DateOnly From, DateOnly To, string TimeZone, string[] Columns, object?[][] Rows, string? Note = null);
public sealed record MoneyMetric(string Currency, decimal Amount);
public sealed record DashboardMetrics(DateOnly Day, int OrderCount, int PendingOrders, int ActiveTables, int AvailableTables,
    int? LowStock, MoneyMetric[]? Revenue, MoneyMetric[]? Expenses, MoneyMetric[]? AverageOrder,
    MoneyMetric[]? GrossProfit, MoneyMetric[]? NetProfit, int? MissingCostLines,
    object?[][]? BestSellers, object?[][]? SalesTrend, object?[][]? PaymentBreakdown);


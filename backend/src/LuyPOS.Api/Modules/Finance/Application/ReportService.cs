using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Shared.Application;

namespace LuyPOS.Api.Modules.Finance.Application;

public sealed class ReportService(IReportRepository reports, IFinanceRepository finance, TimeProvider clock)
{
    private sealed record ProfitRow(string Currency, decimal Sales, decimal Refunds, decimal Cost, decimal Expenses, int Missing);
    private sealed record TenderTotal(string Key, string Currency, decimal Sales, decimal Refunds);

    public async Task<ReportView> ReportAsync(ReportQuery query, EmployeeSession employee, CancellationToken ct)
    {
        var dates = await PeriodAsync(query.From, query.To, ct);
        if (query.Kind is null || !ReportCatalog.RequiredPermissions.TryGetValue(query.Kind, out var required))
            throw new NotFoundException("Report was not found.");
        if (!Has(employee, required) || (query.Kind == "profit" && !Has(employee, "report.revenue")))
            throw new ForbiddenException();

        ReportView View(string title, string[] columns, IEnumerable<object?[]> rows, string? note = null) =>
            new(title, dates.From, dates.To, dates.TimeZone.Id, columns, rows.ToArray(), note);
        if (query.Kind == "daily-closing" && employee.Role != "OWNER")
            throw new ForbiddenException();
        switch (query.Kind)
        {
            case "daily-closing":
                var closingSales = await reports.TendersAsync(dates, false, ct);
                var closingRefunds = await reports.TendersAsync(dates, true, ct);
                var closingExpenses = await reports.ExpensesAsync(dates, ct);
                var closingDays = closingSales.Select(x => (Day: dates.Day(x.Time), x.Currency))
                    .Concat(closingRefunds.Select(x => (Day: dates.Day(x.Time), x.Currency)))
                    .Concat(closingExpenses.Select(x => (x.Day, x.Currency)))
                    .Distinct().OrderBy(x => x.Day).ThenBy(x => x.Currency);
                return View("Daily closing report", ["Business day", "Currency", "Cash sales", "Other collections", "Collected",
                    "Refunded", "Net collections", "Operating expenses", "Collections after expenses"],
                    closingDays.Select(day =>
                    {
                        var receipts = closingSales.Where(x => dates.Day(x.Time) == day.Day && x.Currency == day.Currency).ToArray();
                        var collected = receipts.Sum(x => x.Amount);
                        var cash = receipts.Where(x => x.Method is "CASH_USD" or "CASH_KHR").Sum(x => x.Amount);
                        var refunded = closingRefunds.Where(x => dates.Day(x.Time) == day.Day && x.Currency == day.Currency).Sum(x => x.Amount);
                        var spent = closingExpenses.Where(x => x.Day == day.Day && x.Currency == day.Currency).Sum(x => x.Amount);
                        return new object?[] { Day(day.Day), day.Currency, cash, collected - cash, collected, refunded,
                            collected - refunded, spent, collected - refunded - spent };
                    }), "Collections and refunds use invoice currency; expenses use their recorded currency.");
            case "sales":
            case "payment-methods":
            case "employees":
                var sales = await reports.TendersAsync(dates, false, ct);
                var refunds = await reports.TendersAsync(dates, true, ct);
                var totals = TenderTotals(sales, refunds, x => query.Kind == "sales" ? Bucket(dates.Day(x.Time), query.Group) : query.Kind == "payment-methods" ? x.Method : x.Cashier);
                return View(query.Kind == "sales" ? "Sales by period" : query.Kind == "payment-methods" ? "Payment method summary" : "Cashier collections",
                    [query.Kind == "sales" ? "Period starting" : query.Kind == "payment-methods" ? "Method" : "Cashier", "Currency", "Collected", "Refunded", "Net collections"],
                    totals.Select(x => new object?[] { x.Key, x.Currency, x.Sales, x.Refunds, x.Sales - x.Refunds }),
                    "Collections are reported by transaction date in the invoice currency, including tax and service charges.");
            case "order-value":
            case "products":
            case "categories":
                var lines = await reports.SalesAsync(dates, ct);
                const string merchandiseNote = "Merchandise sales use checked-out invoices after discounts, before tax, service charges and later refunds.";
                if (query.Kind == "order-value")
                    return View("Order value summary", ["Currency", "Orders", "Units", "Merchandise sales", "Average order value"],
                        lines.GroupBy(x => x.Currency).OrderBy(x => x.Key).Select(x =>
                        {
                            var orders = x.Select(y => y.OrderId).Distinct().Count();
                            return new object?[] { x.Key, orders, x.Sum(y => (long)y.Quantity), x.Sum(y => y.NetSales),
                                decimal.Round(x.Sum(y => y.NetSales) / orders, x.Key == "KHR" ? 0 : 2, MidpointRounding.AwayFromZero) };
                        }), merchandiseNote);
                if (query.Kind == "products")
                    return View("Product sales", ["SKU", "Product", "Currency", "Units", "Merchandise sales"],
                        lines.GroupBy(x => (x.ProductId, x.Sku, x.Product, x.Currency)).OrderBy(x => x.Key.Currency)
                            .ThenByDescending(x => x.Sum(y => (long)y.Quantity)).Select(x =>
                                new object?[] { x.Key.Sku, x.Key.Product, x.Key.Currency, x.Sum(y => (long)y.Quantity), x.Sum(y => y.NetSales) }),
                        merchandiseNote);
                return View("Category sales", ["Current category", "Currency", "Units", "Merchandise sales"],
                    lines.GroupBy(x => (x.Category, x.Currency)).OrderBy(x => x.Key.Currency)
                        .ThenByDescending(x => x.Sum(y => (long)y.Quantity)).Select(x =>
                            new object?[] { x.Key.Category, x.Key.Currency, x.Sum(y => (long)y.Quantity), x.Sum(y => y.NetSales) }),
                    merchandiseNote);
            case "payments":
            case "refunds":
                var transactions = await reports.TendersAsync(dates, query.Kind == "refunds", ct);
                return View(query.Kind == "refunds" ? "Refunds" : "Payments",
                    ["Transaction", "Invoice", "Business day", "Cashier", "Method", "Invoice currency", "Amount", "Tender currency", "Tender amount", "Reference"],
                    transactions.Select(x => new object?[] { x.Id, $"INV-{x.InvoiceId:D8}", Day(dates.Day(x.Time)), x.Cashier, x.Method,
                        x.Currency, x.Amount, x.TenderCurrency, x.TenderAmount, x.Reference }));
            case "expense-categories":
            case "expense-days":
                var expenses = await reports.ExpensesAsync(dates, ct);
                return View(query.Kind == "expense-categories" ? "Expenses by category" : "Expenses by day",
                    [query.Kind == "expense-categories" ? "Category" : "Day", "Currency", "Records", "Amount"],
                    expenses.GroupBy(x => (Key: query.Kind == "expense-categories" ? x.Category : Day(x.Day), x.Currency))
                        .OrderBy(x => x.Key.Key).ThenBy(x => x.Key.Currency)
                        .Select(x => new object?[] { x.Key.Key, x.Key.Currency, x.Count(), x.Sum(y => y.Amount) }));
            case "expenses":
                return View("Operating expenses", ["Day", "Category", "Description", "Employee", "Currency", "Amount"],
                    (await reports.ExpensesAsync(dates, ct)).Select(x =>
                        new object?[] { Day(x.Day), x.Category, x.Description, x.Employee, x.Currency, x.Amount }));
            case "low-stock":
            case "inventory":
                var cost = Has(employee, "product.cost.view");
                var (currency, stock) = await reports.InventoryAsync(cost, ct);
                if (query.Kind == "low-stock")
                    stock = stock.Where(x => x.Quantity <= x.ReorderLevel).ToArray();
                return View(query.Kind == "low-stock" ? "Low stock products" : "Current inventory",
                    cost ? ["SKU", "Product", "On hand", "Reorder at", $"Unit cost ({currency})", $"Value ({currency})"]
                        : ["SKU", "Product", "On hand", "Reorder at"],
                    stock.Select(x => cost ? new object?[] { x.Sku, x.Name, x.Quantity, x.ReorderLevel, x.UnitCost, x.UnitCost * x.Quantity }
                        : [x.Sku, x.Name, x.Quantity, x.ReorderLevel]), "Inventory quantities and values are a current snapshot.");
            case "movements":
                return View("Stock movements", ["Day", "SKU", "Product", "Movement", "Change", "Balance", "Reason"],
                    (await reports.MovementsAsync(dates, ct)).Select(x =>
                        new object?[] { x.Time is { } time ? Day(dates.Day(time)) : null, x.Sku, x.Name, x.Kind, x.Change, x.Balance, x.Reason }));
            case "cancelled":
                return View("Cancelled and rejected orders", ["Order", "Table", "Day", "Outcome", "Employee", "Reason"],
                    (await reports.CancelledAsync(dates, ct)).Select(x =>
                        new object?[] { $"#{x.Id:D6}", x.Table, Day(dates.Day(x.Time)), x.Status, x.Employee, x.Reason }));
            case "shifts":
                var shifts = await reports.ShiftsAsync(dates, Has(employee, "shift.all") ? null : employee.Id, ct);
                return View("Cashier shifts", ["Shift", "Cashier", "Opened", "Status", "Currency", "Opening", "Cash in", "Cash out", "Cash sales",
                    "Cash refunds", "Drawer expenses", "Expected", "Actual", "Difference"],
                    shifts.SelectMany(shift => new[] { FinanceService.Drawer(shift, "USD"), FinanceService.Drawer(shift, "KHR") }
                        .Select(x => new object?[] { shift.Id, shift.Cashier, Day(dates.Day(shift.OpenedAt)), shift.ClosedAt is null ? "Open" : "Closed",
                            x.Currency, x.Opening, x.In, x.Out, x.Sales, x.Refunds, x.Expenses, x.Expected, x.Actual, x.Difference })));
            default:
                var profit = await ProfitAsync(dates, await reports.SalesAsync(dates, ct), await reports.ExpensesAsync(dates, ct), ct);
                return View("Profit and loss estimate", ["Currency", "Merchandise sales", "Later merchandise refunds", "Known cost",
                    "Operating expenses", "Gross profit estimate", "Net operating profit estimate", "Lines missing costs"],
                    profit.Select(p => new object?[] { p.Currency, p.Sales, p.Refunds, p.Cost, p.Expenses,
                        p.Sales - p.Refunds - p.Cost, p.Sales - p.Refunds - p.Cost - p.Expenses, p.Missing }),
                    "Estimates use checked-out invoices, subtract later merchandise refunds by refund date, and omit unknown costs. Inventory purchases enter through cost of goods sold.");
        }
    }

    public async Task<DashboardMetrics> DashboardAsync(EmployeeSession employee, CancellationToken ct)
    {
        var today = await PeriodAsync(null, null, ct);
        var operations = await reports.OperationsAsync(today, Has(employee, "inventory.view"), ct);
        var revenue = Has(employee, "report.revenue");
        var profit = revenue && Has(employee, "report.profit");
        var expenseAccess = profit || Has(employee, "expense.view");
        MoneyMetric[]? net = null, expenses = null, average = null, gross = null, netProfit = null;
        object?[][]? best = null, trend = null, mix = null;
        int? missing = null;
        var expenseRows = expenseAccess ? await reports.ExpensesAsync(today, ct) : [];
        if (expenseAccess)
            expenses = expenseRows.GroupBy(x => x.Currency).Select(x => new MoneyMetric(x.Key, x.Sum(e => e.Amount))).ToArray();
        if (revenue)
        {
            var week = today with { From = today.From.AddDays(-6) };
            var collections = await reports.TendersAsync(week, false, ct);
            var refunds = await reports.TendersAsync(week, true, ct);
            var currentSales = collections.Where(x => today.Day(x.Time) == today.From).ToArray();
            var currentRefunds = refunds.Where(x => today.Day(x.Time) == today.From).ToArray();
            net = TenderTotals(currentSales, currentRefunds, _ => "").Select(x => new MoneyMetric(x.Currency, x.Sales - x.Refunds)).ToArray();
            mix = TenderTotals(currentSales, currentRefunds, x => x.Method)
                .Select(x => new object?[] { x.Key, x.Currency, x.Sales, x.Refunds }).ToArray();
            trend = TenderTotals(collections, refunds, x => Day(week.Day(x.Time)))
                .Select(x => new object?[] { x.Key, x.Currency, x.Sales - x.Refunds }).ToArray();

            var sales = await reports.SalesAsync(today, ct);
            average = sales.GroupBy(x => x.Currency).Select(x => new MoneyMetric(x.Key,
                decimal.Round(x.Sum(s => s.NetSales) / x.Select(s => s.OrderId).Distinct().Count(),
                    x.Key == "USD" ? 2 : 0, MidpointRounding.AwayFromZero))).ToArray();
            best = sales.GroupBy(x => (x.ProductId, x.Product)).OrderByDescending(x => x.Sum(s => (long)s.Quantity)).Take(5)
                .Select(x => new object?[] { x.Key.Product, x.Sum(y => (long)y.Quantity) }).ToArray();
            if (profit)
            {
                var estimate = await ProfitAsync(today, sales, expenseRows, ct);
                gross = estimate.Select(x => new MoneyMetric(x.Currency, x.Sales - x.Refunds - x.Cost)).ToArray();
                netProfit = estimate.Select(x => new MoneyMetric(x.Currency, x.Sales - x.Refunds - x.Cost - x.Expenses)).ToArray();
                missing = estimate.Sum(x => x.Missing);
            }
        }
        return new DashboardMetrics(today.From, operations.Orders, operations.PendingOrders, operations.ActiveTables, operations.AvailableTables,
            operations.LowStock, net, expenses, average, gross, netProfit, missing, best, trend, mix);
    }

    private async Task<ProfitRow[]> ProfitAsync(BusinessPeriod dates, SaleRow[] sales, ExpenseRow[] expenses, CancellationToken ct)
    {
        var refunds = await reports.ProfitRefundsAsync(dates, ct);
        return sales.Select(x => x.Currency).Concat(refunds.Select(x => x.Currency)).Concat(expenses.Select(x => x.Currency))
            .Distinct().Order().Select(currency =>
            {
                var lines = sales.Where(x => x.Currency == currency).ToArray();
                var returned = refunds.Where(x => x.Currency == currency).Sum(x => x.MerchandiseAmount);
                return new ProfitRow(currency, lines.Sum(x => x.NetSales),
                    decimal.Round(returned, currency == "KHR" ? 0 : 2, MidpointRounding.AwayFromZero), lines.Sum(x => x.Cost ?? 0),
                    expenses.Where(x => x.Currency == currency).Sum(x => x.Amount), lines.Count(x => x.Cost is null));
            }).ToArray();
    }

    private static TenderTotal[] TenderTotals(IEnumerable<TenderRow> sales, IEnumerable<TenderRow> refunds, Func<TenderRow, string> group) =>
        sales.Select(x => (Key: group(x), x.Currency, Sale: x.Amount, Refund: 0m))
            .Concat(refunds.Select(x => (Key: group(x), x.Currency, Sale: 0m, Refund: x.Amount)))
            .GroupBy(x => (x.Key, x.Currency)).OrderBy(x => x.Key.Key).ThenBy(x => x.Key.Currency)
            .Select(x => new TenderTotal(x.Key.Key, x.Key.Currency, x.Sum(y => y.Sale), x.Sum(y => y.Refund))).ToArray();

    private async Task<BusinessPeriod> PeriodAsync(DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var zone = await finance.TimeZoneAsync(ct);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(clock.GetUtcNow().UtcDateTime, zone));
        return BusinessPeriod.Select(from ?? to, to, today, zone);
    }

    private static string Bucket(DateOnly day, string group) => Day(group switch
    {
        "week" => day.AddDays(-(((int)day.DayOfWeek + 6) % 7)),
        "month" => new DateOnly(day.Year, day.Month, 1),
        _ => day
    });

    private static bool Has(EmployeeSession employee, string permission) => employee.Permissions.Contains(permission);
    private static string Day(DateOnly date) => date.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
}

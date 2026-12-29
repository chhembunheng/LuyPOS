using LuyPOS.Api.Infrastructure.Persistence;
using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Finance.Application;
using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Domain;
using LuyPOS.Api.Shared.Domain;
using Microsoft.EntityFrameworkCore;

namespace LuyPOS.Api.Modules.Finance.Infrastructure;

public sealed class ReportRepository(LuyPosDbContext db) : IReportRepository
{
    public Task<TenderRow[]> TendersAsync(BusinessPeriod dates, bool refunds, CancellationToken ct)
    {
        var start = dates.Start;
        var end = dates.End;
        var paid = db.Set<Payment>().AsNoTracking().Where(x => x.Status == PaymentStatus.SUCCESS);
        var invoices = db.Set<Invoice>().AsNoTracking();
        if (refunds)
            return ReadAsync(from refund in db.Set<Refund>().AsNoTracking()
                join payment in paid on refund.PaymentId equals payment.Id
                join invoice in invoices on payment.InvoiceId equals invoice.Id
                where refund.CreatedAt >= start && refund.CreatedAt < end
                orderby refund.Id
                select new TenderRow(refund.Id, refund.Cashier, payment.Method.ToString(), invoice.Currency, refund.Amount,
                    refund.CreatedAt!.Value, payment.TenderCurrency, refund.TenderAmount, invoice.Id, refund.Reference), ct);

        return ReadAsync(from payment in paid
            join invoice in invoices on payment.InvoiceId equals invoice.Id
            where payment.CreatedAt >= start && payment.CreatedAt < end
            orderby payment.Id
            select new TenderRow(payment.Id, payment.Cashier, payment.Method.ToString(), invoice.Currency, payment.Amount,
                payment.CreatedAt!.Value, payment.TenderCurrency, payment.Received - payment.Change, invoice.Id, payment.Reference), ct);
    }

    public Task<SaleRow[]> SalesAsync(BusinessPeriod dates, CancellationToken ct)
    {
        var start = dates.Start;
        var end = dates.End;
        return ReadAsync(from item in db.Set<InvoiceItem>().AsNoTracking()
            join invoice in db.Set<Invoice>().AsNoTracking() on item.InvoiceId equals invoice.Id
            join snapshot in db.Set<OrderItem>().AsNoTracking() on item.OrderItemId equals snapshot.Id
            join product in db.Products.AsNoTracking() on snapshot.ProductId equals product.Id
            join category in db.Set<ProductCategory>().AsNoTracking() on product.CategoryId equals (long?)category.Id into categories
            from category in categories.DefaultIfEmpty()
            where invoice.CheckedOutAt >= start && invoice.CheckedOutAt < end
            orderby item.Id
            select new SaleRow(item.OrderId, product.Id, product.Sku, product.Name, category == null ? "Uncategorized" : category.Name,
                invoice.Currency, item.Quantity, item.Subtotal - item.Discount,
                snapshot.UnitCost == null ? null : snapshot.UnitCost * item.Quantity), ct);
    }

    public Task<ProfitRefund[]> ProfitRefundsAsync(BusinessPeriod dates, CancellationToken ct)
    {
        var start = dates.Start;
        var end = dates.End;
        return ReadAsync(from allocation in db.Set<RefundAllocation>().AsNoTracking()
            join refund in db.Set<Refund>().AsNoTracking() on allocation.RefundId equals refund.Id
            join item in db.Set<InvoiceItem>().AsNoTracking() on allocation.InvoiceItemId equals item.Id
            join invoice in db.Set<Invoice>().AsNoTracking() on item.InvoiceId equals invoice.Id
            where refund.CreatedAt >= start && refund.CreatedAt < end && refund.CreatedAt >= invoice.CheckedOutAt && item.Total > 0
            orderby allocation.Id
            select new ProfitRefund(invoice.Currency, (item.Subtotal - item.Discount) * (allocation.Amount / item.Total)), ct);
    }

    public Task<ExpenseRow[]> ExpensesAsync(BusinessPeriod dates, CancellationToken ct) => ReadAsync(
        db.Set<OperatingExpense>().AsNoTracking().Where(x => x.BusinessDay >= dates.From && x.BusinessDay <= dates.To && x.VoidedAt == null)
            .OrderBy(x => x.BusinessDay).ThenBy(x => x.Id).Select(x => new ExpenseRow(x.Category.ToString(), x.Currency, x.Amount,
                x.BusinessDay, x.Description, db.Users.Where(u => u.Id == x.EmployeeId).Select(u => u.Name).First())), ct);

    public async Task<(string Currency, InventoryReportRow[] Items)> InventoryAsync(bool viewCost, CancellationToken ct)
    {
        var currency = await db.RestaurantSettings.Where(x => x.Id == RestaurantSetting.SingletonId).Select(x => x.Currency).SingleAsync(ct);
        var rows = await ReadAsync(db.Products.AsNoTracking().Where(x => x.StockTrackingMode == StockTrackingMode.DIRECT && x.DeletedAt == null)
            .OrderBy(x => x.Sku).Select(x => new InventoryReportRow(x.Sku, x.Name, x.QuantityOnHand, x.ReorderLevel,
                viewCost && x.CostPrice > 0 ? x.CostPrice : null)), ct);
        return (currency, rows);
    }

    public Task<StockHistoryRow[]> MovementsAsync(BusinessPeriod dates, CancellationToken ct)
    {
        var start = dates.Start;
        var end = dates.End;
        return ReadAsync(db.Set<StockMovement>().AsNoTracking().Where(x => x.CreatedAt >= start && x.CreatedAt < end)
            .OrderBy(x => x.CreatedAt).ThenBy(x => x.Id).Select(x => new StockHistoryRow(x.CreatedAt, x.Sku,
                x.ProductName, x.Kind.ToString(), x.QuantityChange, x.BalanceAfter, x.Reason)), ct);
    }

    public Task<CancelledRow[]> CancelledAsync(BusinessPeriod dates, CancellationToken ct)
    {
        var start = dates.Start;
        var end = dates.End;
        return ReadAsync(from transition in db.Set<OrderTransition>().AsNoTracking()
            join order in db.Set<GuestOrder>().AsNoTracking() on transition.OrderId equals order.Id
            where transition.OrderItemId == null && transition.CreatedAt >= start && transition.CreatedAt < end &&
                (transition.Status == OrderStatus.CANCELLED || transition.Status == OrderStatus.REJECTED)
            orderby transition.Id
            select new CancelledRow(order.Id, order.TableNumber, transition.CreatedAt!.Value, transition.Status.ToString(),
                transition.Reason ?? order.RejectionReason, db.Users.Where(u => u.Id == transition.EmployeeId).Select(u => u.Name).FirstOrDefault()), ct);
    }

    public Task<CashierShift[]> ShiftsAsync(BusinessPeriod dates, long? employee, CancellationToken ct)
    {
        var start = dates.Start;
        var end = dates.End;
        return ReadAsync(db.Set<CashierShift>().AsNoTracking().AsSplitQuery().Include(x => x.Movements)
            .Where(x => x.OpenedAt >= start && x.OpenedAt < end && (!employee.HasValue || x.EmployeeId == employee))
            .OrderBy(x => x.Id), ct);
    }

    public async Task<OperationsCount> OperationsAsync(BusinessPeriod date, bool inventory, CancellationToken ct)
    {
        var start = date.Start;
        var end = date.End;
        var orders = db.Set<GuestOrder>().Where(x => x.DeletedAt == null);
        var placed = await orders.CountAsync(x => x.CreatedAt >= start && x.CreatedAt < end, ct);
        var pending = await orders.CountAsync(x => x.Status == OrderStatus.PENDING, ct);
        var active = await db.Set<TableSession>().CountAsync(x => x.DeletedAt == null && x.TableId.HasValue &&
            (x.Status == TableSessionStatus.OPEN || x.Status == TableSessionStatus.BILL_REQUESTED), ct);
        var available = await db.Set<RestaurantTable>().CountAsync(x => x.IsActive && x.Area.IsActive && x.DeletedAt == null &&
            x.Area.DeletedAt == null && x.IdleState == IdleTableState.AVAILABLE && !x.Sessions.Any(s => s.DeletedAt == null &&
                (s.Status == TableSessionStatus.OPEN || s.Status == TableSessionStatus.BILL_REQUESTED)), ct);
        int? low = inventory ? await db.Products.CountAsync(x => x.StockTrackingMode == StockTrackingMode.DIRECT &&
            x.DeletedAt == null && x.IsActive && x.QuantityOnHand <= x.ReorderLevel, ct) : null;
        return new OperationsCount(placed, pending, active, available, low);
    }

    private static async Task<T[]> ReadAsync<T>(IQueryable<T> query, CancellationToken ct)
    {
        const int limit = 25000;
        var rows = await query.Take(limit + 1).ToArrayAsync(ct);
        if (rows.Length > limit) throw new RequestValidationException(["This report exceeds 25,000 source rows. Choose a shorter date range."]);
        return rows;
    }
}


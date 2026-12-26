using LuyPOS.Api.Modules.Billing.Domain;
using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Finance.Domain;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Finance.Application;

public sealed class FinanceService(IDiningRepository transaction, IFinanceRepository repository, TimeProvider clock)
{
    public async Task<FinancePage<ExpenseView>> ExpensesAsync(ExpenseQuery query, CancellationToken ct) =>
        await repository.ExpensesAsync(await PeriodAsync(query, ct), query, ct);

    public async Task<ExpenseView> CreateExpenseAsync(ExpenseRequest request, long actor, CancellationToken ct)
    {
        RequireKey(request.RequestKey);
        Money(request.Amount, request.Currency, allowZero: false);
        var category = CatalogRules.Parse<ExpenseCategory>(request.Category, "expense category");
        var description = Required(request.Description);
        var reference = CatalogRules.Optional(request.Reference);
        var fingerprint = RequestFingerprint.Create(request with { Description = description, Reference = reference });
        var id = await transaction.WriteAsync(async () =>
        {
            if (await repository.ExpenseByKeyAsync(actor, request.RequestKey, ct) is { } prior)
            {
                if (prior.Fingerprint != fingerprint) throw KeyConflict();
                return prior.Id;
            }
            var today = await TodayAsync(ct);
            var day = request.BusinessDay ?? today;
            if (day.Year < 2000 || day > today || (request.FromDrawer && day != today))
                throw new RequestValidationException(["Choose a valid expense date. Drawer expenses use today's business date."]);
            CashierShift? drawer = null;
            if (request.FromDrawer)
            {
                drawer = await repository.ActiveAsync(actor, ct) ?? throw new ConflictException("Open a shift before paying from the drawer.");
                EnsureCash(drawer, request.Currency, request.Amount);
            }
            var expense = new OperatingExpense
            {
                EmployeeId = actor, RequestKey = request.RequestKey, Fingerprint = fingerprint, Currency = request.Currency,
                BusinessDay = day, Category = category, Amount = request.Amount, Description = description, Reference = reference,
                ShiftId = drawer?.Id
            };
            repository.Add(expense);
            await transaction.SaveAsync(ct);
            if (drawer is not null)
                repository.Add(new CashMovement { ShiftId = drawer.Id, EmployeeId = actor, Currency = expense.Currency,
                    Amount = -expense.Amount, Kind = CashKind.EXPENSE, ExpenseId = expense.Id, Reason = expense.Description });
            await AuditAsync(actor, "expense.record", "expense_id", expense.Id, ct);
            return expense.Id;
        }, ct);
        return await repository.ExpenseViewAsync(id, ct);
    }

    public async Task<ExpenseView> VoidExpenseAsync(long id, string reason, long actor, CancellationToken ct)
    {
        reason = Required(reason);
        await transaction.WriteAsync(async () =>
        {
            var expense = await repository.ExpenseAsync(id, ct) ?? throw new NotFoundException("Expense was not found.");
            if (expense.VoidedAt.HasValue)
            {
                if (expense.VoidReason != reason) throw new ConflictException("This expense already has a void reason.");
                return false;
            }
            if (expense.ShiftId is { } shiftId)
            {
                var shift = await repository.ShiftAsync(shiftId, actor, ct);
                if (shift is null || shift.ClosedAt.HasValue)
                    throw new ConflictException("A drawer expense can be voided by its cashier while the original shift is open.");
                repository.Add(new CashMovement { ShiftId = shift.Id, EmployeeId = actor, ExpenseId = expense.Id,
                    Kind = CashKind.EXPENSE_REVERSAL, Currency = expense.Currency, Amount = expense.Amount, Reason = reason });
            }
            expense.VoidedAt = Now;
            expense.VoidedByUserId = actor;
            expense.VoidReason = reason;
            await AuditAsync(actor, "expense.void", "expense_id", id, ct);
            return true;
        }, ct);
        return await repository.ExpenseViewAsync(id, ct);
    }

    public async Task<ShiftView?> CurrentAsync(long actor, CancellationToken ct)
    {
        var shift = await repository.ActiveAsync(actor, ct);
        return shift is null ? null : ShiftViewOf(shift);
    }

    public async Task<FinancePage<ShiftRow>> ShiftsAsync(FinanceQuery query, long? employee, CancellationToken ct) =>
        await repository.ShiftsAsync(await PeriodAsync(query, ct), employee, query.Page, ct);

    public async Task<ShiftView> ShiftAsync(long id, long? employee, CancellationToken ct) =>
        ShiftViewOf(await RequireShiftAsync(id, employee, ct));

    public Task<ShiftView> OpenAsync(OpenShiftRequest request, long actor, string cashier, CancellationToken ct)
    {
        RequireKey(request.RequestKey);
        Money(request.OpeningUsd, "USD");
        Money(request.OpeningKhr, "KHR");
        return transaction.WriteAsync(async () =>
        {
            if (await repository.ShiftByKeyAsync(actor, request.RequestKey, ct) is { } prior)
            {
                if (prior.OpeningUsd != request.OpeningUsd || prior.OpeningKhr != request.OpeningKhr) throw KeyConflict();
                return ShiftViewOf(prior);
            }
            if (await repository.ActiveAsync(actor, ct) is not null)
                throw new ConflictException("Close the current shift before opening another.");
            var shift = new CashierShift { EmployeeId = actor, Cashier = cashier, OpenedAt = Now,
                RequestKey = request.RequestKey, OpeningUsd = request.OpeningUsd, OpeningKhr = request.OpeningKhr };
            repository.Add(shift);
            await transaction.SaveAsync(ct);
            await AuditAsync(actor, "shift.open", "shift_id", shift.Id, ct);
            return ShiftViewOf(shift);
        }, ct);
    }

    public Task<ShiftView> AdjustAsync(long id, ManualCashRequest request, long actor, CancellationToken ct)
    {
        RequireKey(request.RequestKey);
        Money(request.Amount, request.Currency, allowZero: false);
        var kind = CatalogRules.Parse<CashKind>(request.Kind, "cash movement type");
        if (kind is not (CashKind.IN or CashKind.OUT)) throw new RequestValidationException(["Choose cash in or cash out."]);
        var amount = kind == CashKind.OUT ? -request.Amount : request.Amount;
        var reason = Required(request.Reason);
        return transaction.WriteAsync(async () =>
        {
            var shift = await RequireShiftAsync(id, actor, ct);
            if (await repository.CashByKeyAsync(actor, request.RequestKey, ct) is { } prior)
            {
                if (prior.ShiftId != id || prior.Currency != request.Currency || prior.Amount != amount || prior.Reason != reason)
                    throw KeyConflict();
                return ShiftViewOf(shift);
            }
            if (shift.ClosedAt.HasValue) throw new ConflictException("This shift is closed.");
            if (amount < 0) EnsureCash(shift, request.Currency, -amount);
            shift.Movements.Add(new CashMovement { EmployeeId = actor, RequestKey = request.RequestKey, Currency = request.Currency,
                Amount = amount, Kind = kind, Reason = reason });
            await AuditAsync(actor, "shift.cash", "shift_id", id, ct);
            return ShiftViewOf(shift);
        }, ct);
    }

    public Task<ShiftView> CloseAsync(long id, CloseShiftRequest request, long actor, CancellationToken ct)
    {
        Money(request.ActualUsd, "USD");
        Money(request.ActualKhr, "KHR");
        return transaction.WriteAsync(async () =>
        {
            var shift = await RequireShiftAsync(id, actor, ct);
            var alreadyClosed = shift.ClosedAt.HasValue;
            shift.Close(request.ActualUsd, request.ActualKhr, CatalogRules.Optional(request.Note), Now);
            if (!alreadyClosed) await AuditAsync(actor, "shift.close", "shift_id", id, ct);
            return ShiftViewOf(shift);
        }, ct);
    }

    internal static DrawerAmount Drawer(CashierShift shift, string currency)
    {
        var amounts = shift.Movements.Where(x => x.Currency == currency).ToLookup(x => x.Kind, x => x.Amount);
        var usd = currency == "USD";
        var actual = usd ? shift.ActualUsd : shift.ActualKhr;
        var expected = (usd ? shift.ExpectedUsd : shift.ExpectedKhr) ?? shift.Expected(currency);
        return new DrawerAmount(currency, usd ? shift.OpeningUsd : shift.OpeningKhr, amounts[CashKind.IN].Sum(), -amounts[CashKind.OUT].Sum(),
            amounts[CashKind.SALE].Sum(), -amounts[CashKind.REFUND].Sum(), -(amounts[CashKind.EXPENSE].Sum() + amounts[CashKind.EXPENSE_REVERSAL].Sum()),
            expected, actual, actual - expected);
    }

    private static ShiftView ShiftViewOf(CashierShift shift) => new(shift.Id, shift.Cashier, shift.OpenedAt, shift.ClosedAt, shift.ClosingNote,
        [Drawer(shift, "USD"), Drawer(shift, "KHR")], shift.Movements.OrderByDescending(x => x.Id).Select(x =>
            new CashEntry(x.Id, x.Kind.ToString(), x.Currency, x.Amount, x.Reason, x.CreatedAt, x.PaymentId, x.RefundId, x.ExpenseId)).ToArray());

    private async Task<BusinessPeriod> PeriodAsync(FinanceQuery query, CancellationToken ct)
    {
        var zone = await repository.TimeZoneAsync(ct);
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(Now, zone));
        var end = query.To ?? today;
        return BusinessPeriod.Select(query.From ?? (end.Year >= 2000 ? end.AddDays(-29) : end), end, today, zone);
    }

    private async Task<DateOnly> TodayAsync(CancellationToken ct) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(Now, await repository.TimeZoneAsync(ct)));

    private async Task<CashierShift> RequireShiftAsync(long id, long? employee, CancellationToken ct) =>
        await repository.ShiftAsync(id, employee, ct) ?? throw new NotFoundException("Cashier shift was not found.");

    private Task AuditAsync(long employee, string action, string key, long id, CancellationToken ct)
    {
        repository.Audit(employee, action, key, id);
        return transaction.SaveAsync(ct);
    }

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
    private static ConflictException KeyConflict() => new("This request key belongs to different transaction details.");
    private static void RequireKey(Guid key)
    {
        if (key == Guid.Empty) throw new RequestValidationException(["A nonempty request key is required."]);
    }

    private static string Required(string? text) => CatalogRules.Optional(text) ??
        throw new RequestValidationException(["Enter a description or reason."]);

    private static void Money(decimal amount, string currency, bool allowZero = true)
    {
        if (currency is not ("USD" or "KHR") || !CheckoutMoney.Valid(amount, currency) || (!allowZero && amount == 0))
            throw new RequestValidationException(["Enter an amount using cents for USD or whole riel for KHR."]);
    }

    private static void EnsureCash(CashierShift shift, string currency, decimal amount)
    {
        if (shift.Expected(currency) < amount) throw new ConflictException("The expected drawer balance is too low for this cash withdrawal.");
    }
}


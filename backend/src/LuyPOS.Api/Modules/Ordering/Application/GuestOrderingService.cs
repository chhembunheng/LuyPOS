using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Dining.Domain;
using LuyPOS.Api.Modules.Ordering.Application.Contracts;
using LuyPOS.Api.Modules.Ordering.Domain;
using LuyPOS.Api.Modules.Inventory.Application;
using LuyPOS.Api.Shared.Application;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Ordering.Application;

public sealed class GuestOrderingService(IDiningRepository dining, IOrderRepository repository, IFulfillmentRepository fulfillment,
    ISessionServiceRequests requests, ITableSettlement settlement, IWorkspaceUpdates updates, TimeProvider clock,
    IDiningCredentials credentials, IStockLedger stock, FulfillmentService confirmation)
{
    private const int MenuPageSize = 24;
    private const int OrdersPageSize = 20;

    public async Task<GuestOrderingContext> ContextAsync(long guestId, CancellationToken ct)
    {
        var guest = await RequireGuestAsync(guestId, ct);
        var settings = await repository.SettingsAsync(ct);
        var terms = await repository.SessionTermsAsync(guest.TableSessionId, ct) ?? settings.Terms;
        return new GuestOrderingContext(guest.CartKey, settings.NameEn, settings.NameKh, settings.LogoUrl,
            settings.DefaultLanguage, settings.EnabledLanguages, terms.Currency, guest.Session.Number, guest.Session.Status.ToString());
    }

    public async Task<RestaurantMenu> MenuAsync(long guestId, MenuQuery query, CancellationToken ct)
    {
        var guest = await RequireGuestAsync(guestId, ct);
        return await MenuForAsync(guest.Session, guest.CartKey, query, ct);
    }

    internal async Task<RestaurantMenu> MenuForAsync(TableSession session, Guid cartKey, MenuQuery query, CancellationToken ct)
    {
        var settings = await repository.SettingsAsync(ct);
        var terms = await repository.SessionTermsAsync(session.Id, ct) ?? settings.Terms;
        var (categories, products, total) = await ReadMenuAsync(query, ct);
        return new RestaurantMenu(cartKey, settings.NameEn, settings.NameKh, settings.LogoUrl, settings.DefaultLanguage,
            settings.EnabledLanguages, terms.Currency, session.Number, session.Status.ToString(),
            categories, products, query.Page, MenuPageSize, total);
    }

    public async Task<PublicRestaurantMenu> PublicMenuAsync(string token, MenuQuery query, CancellationToken ct)
    {
        var table = await dining.PublicTableAsync(token, ct) ?? throw new NotFoundException("This table QR code is unavailable.");
        var settings = await repository.SettingsAsync(ct);
        var (categories, products, total) = await ReadMenuAsync(query, ct);
        return new PublicRestaurantMenu(settings.NameEn, settings.NameKh, settings.LogoUrl, settings.DefaultLanguage,
            settings.EnabledLanguages, settings.Terms.Currency, table.Number, categories, products, query.Page, MenuPageSize, total);
    }

    private async Task<(MenuCategory[] Categories, MenuItem[] Products, int Total)> ReadMenuAsync(MenuQuery query, CancellationToken ct)
    {
        var categories = await repository.CategoriesAsync(ct);
        var page = await repository.PageMenuAsync(query, MenuPageSize, ct);
        var options = await repository.OptionsAsync(page.Items, ct);
        var reserved = await ReservationsAsync(page.Items, ct);
        var hasVariants = options.Variants.Select(x => x.ProductId).ToHashSet();
        var products = page.Items.Select(x => ToMenuItem(x, reserved, hasVariants.Contains(x.Id))).ToArray();
        return (categories, products, page.Total);
    }

    public async Task<MenuProduct> ProductAsync(long guestId, long id, CancellationToken ct)
    {
        await RequireGuestAsync(guestId, ct);
        return await ProductForAsync(id, ct);
    }

    internal async Task<MenuProduct> ProductForAsync(long id, CancellationToken ct)
    {
        var products = await repository.ProductsAsync([id], ct);
        var product = products.SingleOrDefault() ?? throw new NotFoundException("This item is unavailable.");
        var options = await repository.OptionsAsync(products, ct);
        var reserved = await ReservationsAsync(products, ct);
        var groups = ProductGroups(product, options.Groups);
        return new MenuProduct(ToMenuItem(product, reserved, options.Variants.Length > 0),
            options.Variants.Select(x => new MenuVariant(x.Id, x.Name, x.NameKh, x.UnitPrice)).ToArray(),
            groups.Select(x => new MenuGroup(x.Id, x.Name, x.NameKh, x.MinSelections, x.MaxSelections,
                x.Options.OrderBy(o => o.DisplayOrder).ThenBy(o => o.Id)
                    .Select(o => new MenuModifier(o.Id, o.Name, o.NameKh, o.AdditionalPrice)).ToArray())).ToArray());
    }

    public async Task<CartQuote> QuoteAsync(long guestId, QuoteRequest request, CancellationToken ct)
    {
        var guest = await RequireGuestAsync(guestId, ct);
        EnsureOpen(guest);
        var order = await PriceAsync(guest.Session, Normalize(request.Items), ct);
        return ToQuote(order);
    }

    public async Task<OrderSubmission> SubmitAsync(long guestId, SubmitOrderRequest request, CancellationToken ct)
    {
        if (request.IdempotencyKey == Guid.Empty)
            throw new RequestValidationException(["An order submission requires a nonempty idempotency key."]);

        var items = Normalize(request.Items);
        var fingerprint = RequestFingerprint.Create(new { request.QuoteVersion, Items = items });
        var (submission, update) = await dining.WriteAsync(async () =>
            await SubmitCoreAsync(await RequireGuestAsync(guestId, ct), request, items, fingerprint, ct), ct);
        if (update is not null) await updates.PublishAsync(update);
        return submission;
    }

    public async Task<GuestOrderingContext> PublicContextAsync(string token, long? guestId, CancellationToken ct)
    {
        var table = await PublicTableAsync(token, ct);
        if (guestId is { } id && await dining.ActiveGuestAsync(id, Now, ct) is { } guest &&
            guest.Session.TableId == table.Id)
            return await ContextAsync(id, ct);
        var settings = await repository.SettingsAsync(ct);
        var session = table.ActiveSession;
        var terms = session is null ? settings.Terms : await repository.SessionTermsAsync(session.Id, ct) ?? settings.Terms;
        var status = session is null ? (table.State == TableState.AVAILABLE ? "OPEN" : "UNAVAILABLE")
            : (session.AllowsJoining(Now) ? "OPEN" : "UNAVAILABLE");
        return new GuestOrderingContext(Guid.Empty, settings.NameEn, settings.NameKh, settings.LogoUrl,
            settings.DefaultLanguage, settings.EnabledLanguages, terms.Currency, table.Number, status);
    }

    public async Task<MenuProduct> PublicProductAsync(string token, long id, CancellationToken ct)
    {
        await PublicTableAsync(token, ct);
        return await ProductForAsync(id, ct);
    }

    public async Task<CartQuote> PublicQuoteAsync(string token, QuoteRequest request, CancellationToken ct)
    {
        var table = await PublicTableAsync(token, ct);
        var session = AvailableSession(table);
        return ToQuote(await PriceAsync(session ?? new TableSession { Table = table }, Normalize(request.Items), ct));
    }

    public async Task<PublicOrderSubmission> PublicSubmitAsync(string token, PublicOrderRequest input, CancellationToken ct)
    {
        var request = input.Order;
        if (request.IdempotencyKey == Guid.Empty)
            throw new RequestValidationException(["An order submission requires a nonempty idempotency key."]);
        var items = Normalize(request.Items);
        var fingerprint = RequestFingerprint.Create(new { request.QuoteVersion, Items = items });
        var (response, change) = await dining.WriteAsync(async () =>
        {
            var table = await PublicTableAsync(token, ct);
            var hash = credentials.HashGuestCredential(input.Credential);
            var guest = await dining.GuestByHashAsync(hash, ct);
            if (guest is not null)
            {
                if (guest.Session.TableId != table.Id || guest.RevokedAt is not null || guest.DeletedAt is not null ||
                    !guest.Session.GrantsGuestAccess(Now) || guest.ExpiresAt <= Now)
                    throw new ConflictException("This table session has ended.");
            }
            else
            {
                var session = AvailableSession(table);
                if (session is null)
                {
                    var settings = await dining.RestaurantAsync(ct);
                    var now = Now;
                    session = new TableSession
                    {
                        Table = table, OpenedAt = now, ExpiresAt = now.AddMinutes(settings.SessionTimeoutMinutes),
                        OrderingToken = credentials.CreateQrToken()
                    };
                    table.Sessions.Add(session);
                }
                if (session.Guests.Count >= TableSession.MaxGuestCredentials)
                    throw new ConflictException("This table has reached its guest limit.");
                guest = new TableSessionGuest { Session = session, TokenHash = hash, ExpiresAt = session.ExpiresAt };
                session.Guests.Add(guest);
                await dining.SaveAsync(ct);
            }
            var (submission, update) = await SubmitCoreAsync(guest, request, items, fingerprint, ct);
            var view = new GuestSessionResponse(table.Number, table.DisplayName, table.Area.Name,
                guest.Session.Status.ToString(), guest.ExpiresAt);
            return (new PublicOrderSubmission(submission.Order, submission.Replayed, input.Credential, view), update);
        }, ct);
        if (change is not null) await updates.PublishAsync(change);
        return response;
    }

    private async Task<RestaurantTable> PublicTableAsync(string token, CancellationToken ct)
    {
        var lookup = await dining.PublicTableAsync(token, ct) ?? throw new NotFoundException("This table QR code is unavailable.");
        return await dining.TableAsync(lookup.Id, Now, ct) ?? throw new NotFoundException("This table QR code is unavailable.");
    }

    private TableSession? AvailableSession(RestaurantTable table)
    {
        if (table.ActiveSession is { } active && active.AllowsJoining(Now)) return active;
        if (table.State != TableState.AVAILABLE)
            throw new ConflictException("This table is no longer accepting orders.");
        return null;
    }

    private async Task<(OrderSubmission, WorkspaceChange?)> SubmitCoreAsync(TableSessionGuest guest, SubmitOrderRequest request,
        CartLineRequest[] items, string fingerprint, CancellationToken ct)
    {
            var existing = await repository.ByKeyAsync(guest.Id, request.IdempotencyKey, ct);
            if (existing is not null)
            {
                if (existing.RequestFingerprint != fingerprint)
                    throw new ConflictException("This submission key already belongs to a different order.");
                return (new OrderSubmission(ToSummary(existing), true), (WorkspaceChange?)null);
            }

            EnsureOpen(guest);
            if (await repository.RecentOrdersAsync(guest.Id, Now.AddMinutes(-1), ct) >= 8)
                throw new OrderRateLimitException();
            var settings = await repository.SettingsAsync(ct);
            if (settings.AutoConfirmOrders) await stock.LockAsync(ct);
            else await repository.LockCatalogAsync(ct);
            var order = await PriceAsync(guest.Session, items, ct);
            order.GuestId = guest.Id;
            if (!guest.Session.GrantsGuestAccess(Now) || guest.ExpiresAt <= Now)
                throw new UnauthorizedAccessException();
            if (ToQuote(order).Version != request.QuoteVersion)
                throw new ConflictException("The menu or prices changed. Review a fresh quote before submitting.");

            order.IdempotencyKey = request.IdempotencyKey;
            order.RequestFingerprint = fingerprint;
            order.Record(OrderStatus.PENDING, null);
            repository.Add(order);
            await repository.SaveAsync(ct);
            if (settings.AutoConfirmOrders)
            {
                var routed = false;
                try
                {
                    await fulfillment.RouteAsync(order, ct);
                    routed = true;
                }
                catch (ConflictException)
                {
                    // Keep accepted orders pending if a station needs staff attention.
                }
                if (routed)
                {
                    await confirmation.ConfirmRoutedAsync(order, null, ct);
                    await repository.SaveAsync(ct);
                }
            }
            return (new OrderSubmission(ToSummary(order), false), FulfillmentService.UpdateFor(order));
    }

    public async Task<OrderPage> MyOrdersAsync(long guestId, int page, CancellationToken ct)
    {
        var guest = await RequireGuestAsync(guestId, ct);
        var (orders, total) = await repository.ListAsync(new OrderListQuery { Page = page }, OrdersPageSize, guestId, guest.TableSessionId, ct);
        return new OrderPage(orders.Select(ToSummary).ToArray(), page, OrdersPageSize, total);
    }

    public async Task<ReorderDraft> ReorderAsync(long guestId, long orderId, CancellationToken ct)
    {
        var guest = await RequireGuestAsync(guestId, ct);
        EnsureOpen(guest);
        var order = await repository.FindAsync(orderId, ct);
        if (order is null || order.GuestId != guestId || order.TableSessionId != guest.TableSessionId)
            throw new NotFoundException("Order was not found.");
        var items = order.Items.Where(x => x.Status is not (OrderStatus.CANCELLED or OrderStatus.REJECTED))
            .OrderBy(x => x.Id).Select(x => new CartLineRequest(x.ProductId, x.VariantId, x.Quantity,
                x.Modifiers.Select(m => m.ModifierId).ToArray(), x.Instructions)).ToArray();
        if (order.Status is OrderStatus.CANCELLED or OrderStatus.REJECTED || items.Length == 0)
            throw new ConflictException("This order cannot be ordered again.");
        return new ReorderDraft(items, await QuoteAsync(guestId, new QuoteRequest(items), ct));
    }

    public async Task<SharedBill> BillAsync(long guestId, CancellationToken ct) =>
        await BillForAsync(await RequireGuestAsync(guestId, ct), ct);

    public async Task<SharedBill> RequestBillAsync(long guestId, CancellationToken ct)
    {
        var (bill, sessionId) = await dining.WriteAsync(async () =>
        {
            var guest = await RequireGuestAsync(guestId, ct);
            var bill = await BillForAsync(guest, ct);
            if (bill.Balance.HasValue) throw new ConflictException("An invoice has already been issued.");
            if (bill.OrderCount == 0)
                throw new ConflictException("Place an order before requesting the bill.");
            guest.Session.Status = TableSessionStatus.BILL_REQUESTED;
            await requests.RecordBillAsync(guest, ct);
            await repository.SaveAsync(ct);
            return (bill with { Status = guest.Session.Status.ToString() }, guest.TableSessionId);
        }, ct);
        await updates.PublishAsync(new WorkspaceChange(sessionId, Service: true, Tables: true));
        return bill;
    }

    public async Task<SharedBill> CancelBillAsync(long guestId, CancellationToken ct)
    {
        var (bill, sessionId) = await dining.WriteAsync(async () =>
        {
            var guest = await RequireGuestAsync(guestId, ct);
            var bill = await BillForAsync(guest, ct);
            if (bill.Balance.HasValue)
                throw new ConflictException("An invoice has already been issued. Ask the cashier for help.");
            await requests.CancelBillAsync(guest.TableSessionId, ct);
            guest.Session.Status = TableSessionStatus.OPEN;
            await repository.SaveAsync(ct);
            return (bill with { Status = guest.Session.Status.ToString() }, guest.TableSessionId);
        }, ct);
        await updates.PublishAsync(new WorkspaceChange(sessionId, Service: true, Tables: true, Orders: true));
        return bill;
    }

    private async Task<SharedBill> BillForAsync(TableSessionGuest guest, CancellationToken ct)
    {
        var (count, currency, amounts) = await repository.BillAsync(guest.TableSessionId, ct);
        var invoice = await settlement.SummaryAsync(guest.TableSessionId, ct);
        if (invoice is not null)
            return new SharedBill(guest.Session.Number, guest.Session.Status.ToString(), invoice.Currency,
                count, invoice.Amounts, invoice.Discount, invoice.Paid, invoice.Balance);
        return new SharedBill(guest.Session.Number, guest.Session.Status.ToString(),
            currency ?? (await repository.SettingsAsync(ct)).Terms.Currency, count, amounts);
    }

    internal async Task<GuestOrder> PriceAsync(TableSession session, CartLineRequest[] requests, CancellationToken ct,
        long? excludingOrder = null)
    {
        var settings = await repository.SettingsAsync(ct);
        var terms = await repository.SessionTermsAsync(session.Id, ct) ?? settings.Terms;
        var products = await repository.ProductsAsync(requests.Select(x => x.ProductId).Distinct().ToArray(), ct);
        var options = await repository.OptionsAsync(products, ct);
        var byId = products.ToDictionary(x => x.Id);
        var reserved = await ReservationsAsync(products, ct, excludingOrder);
        foreach (var group in requests.GroupBy(x => x.ProductId))
        {
            if (!byId.TryGetValue(group.Key, out var product))
                throw new ConflictException("A product in your cart is no longer available.");
            if (product.StockTrackingMode == StockTrackingMode.DIRECT &&
                group.Sum(x => x.Quantity) > product.QuantityOnHand - reserved.GetValueOrDefault(product.Id))
                throw new ConflictException($"There is not enough stock for {product.Name}.");
        }

        var lines = requests.Select(request => PriceLine(byId[request.ProductId], options, request, terms)).ToArray();
        var amounts = PricingRules.Calculate(terms, lines.Sum(x => x.LineTotal));
        return new GuestOrder
        {
            TableSessionId = session.Id, TableNumber = session.Number,
            Currency = terms.Currency, UsdToKhrRate = terms.UsdToKhrRate, TaxPercent = terms.TaxPercent,
            ServiceChargePercent = terms.ServiceChargePercent, Subtotal = amounts.Subtotal, Tax = amounts.Tax,
            ServiceCharge = amounts.ServiceCharge, Total = amounts.Total, Status = OrderStatus.PENDING, Items = lines
        };
    }

    private static OrderItem PriceLine(Product product, ProductOptions options, CartLineRequest request, PricingTerms terms)
    {
        var variant = request.VariantId.HasValue
            ? options.Variants.SingleOrDefault(x => x.Id == request.VariantId && x.ProductId == product.Id)
                ?? throw new ConflictException($"A variant for {product.Name} is unavailable.")
            : null;

        var selected = request.ModifierIds.ToHashSet();
        var modifiers = new List<OrderItemModifier>();
        foreach (var group in ProductGroups(product, options.Groups))
        {
            var matches = group.Options.Where(o => selected.Remove(o.Id)).OrderBy(o => o.DisplayOrder).ThenBy(o => o.Id).ToArray();
            if (matches.Length < group.MinSelections || matches.Length > group.MaxSelections)
                throw new RequestValidationException([$"Choose {group.MinSelections} to {group.MaxSelections} options for {group.Name}."]);
            modifiers.AddRange(matches.Select(x => new OrderItemModifier
            {
                ModifierId = x.Id, Name = x.Name, NameKh = x.NameKh, AdditionalPrice = x.AdditionalPrice
            }));
        }
        if (selected.Count > 0)
            throw new ConflictException($"A modifier for {product.Name} is unavailable.");

        var price = variant?.UnitPrice ?? product.UnitPrice;
        var charged = terms.Round(price + modifiers.Sum(x => x.AdditionalPrice));
        return new OrderItem
        {
            ProductId = product.Id, VariantId = variant?.Id, StationId = product.StationId, StockMode = product.StockTrackingMode,
            Name = product.Name, NameKh = product.NameKh, VariantName = variant?.Name, VariantNameKh = variant?.NameKh,
            UnitPrice = price, UnitCost = product.CostPrice > 0 ? product.CostPrice : null,
            ChargedUnitPrice = charged, Quantity = request.Quantity, LineTotal = charged * request.Quantity,
            Instructions = request.Instructions, Modifiers = modifiers, PreparationMinutes = product.PreparationMinutes
        };
    }

    private static ModifierGroup[] ProductGroups(Product product, ModifierGroup[] groups)
    {
        var byId = groups.ToDictionary(x => x.Id);
        return product.ModifierGroups.OrderBy(x => x.DisplayOrder).ThenBy(x => x.Id)
            .Where(x => byId.ContainsKey(x.ModifierGroupId)).Select(x => byId[x.ModifierGroupId]).ToArray();
    }

    private Task<Dictionary<long, long>> ReservationsAsync(Product[] products, CancellationToken ct, long? excludingOrder = null) =>
        repository.ReservedAsync(products.Where(x => x.StockTrackingMode == StockTrackingMode.DIRECT).Select(x => x.Id).ToArray(), ct, excludingOrder);

    private static MenuItem ToMenuItem(Product product, Dictionary<long, long> reserved, bool hasVariants) =>
        new(product.Id, product.Name, product.NameKh, product.Description, product.DescriptionKh, product.ImageUrl,
            product.UnitPrice, product.IsFeatured, product.StockTrackingMode == StockTrackingMode.DIRECT &&
                product.QuantityOnHand <= reserved.GetValueOrDefault(product.Id), hasVariants);

    internal static CartLineRequest[] Normalize(CartLineRequest[] items)
    {
        if (items.Any(x => x is null || x.ModifierIds.Any(id => id < 1) ||
            x.ModifierIds.Distinct().Count() != x.ModifierIds.Length))
            throw new RequestValidationException(["Select distinct, valid modifier options for each cart item."]);

        return items.Select(x => x with
        {
            ModifierIds = x.ModifierIds.Order().ToArray(),
            Instructions = CatalogRules.Optional(x.Instructions)
        }).ToArray();
    }

    internal static OrderSummary ToSummary(GuestOrder order) => new(order.Id, $"#{order.Id:D6}", order.Status.ToString(),
        order.TableNumber, order.Currency, Amounts(order), order.CreatedAt, order.RejectionReason, Lines(order, true), order.Source.ToString());

    internal static CartQuote ToQuote(GuestOrder order)
    {
        var amounts = Amounts(order);
        var lines = Lines(order);
        var references = order.Items.Select(x => new { x.ProductId, x.VariantId, Modifiers = x.Modifiers.Select(m => m.ModifierId) });
        return new CartQuote(RequestFingerprint.Create(new { order.Currency, order.UsdToKhrRate, order.TaxPercent, order.ServiceChargePercent, Amounts = amounts, Items = lines, References = references }),
            order.Currency, amounts, lines);
    }

    private static OrderAmounts Amounts(GuestOrder order) => new(order.AdjustedSubtotal ?? order.Subtotal, order.AdjustedTax ?? order.Tax,
        order.AdjustedServiceCharge ?? order.ServiceCharge, order.AdjustedTotal ?? order.Total);
    private static LineSnapshot[] Lines(GuestOrder order, bool includeStatus = false) => order.Items
        .Select(x => new LineSnapshot(x.Name, x.NameKh, x.VariantName, x.VariantNameKh, x.UnitPrice, x.ChargedUnitPrice,
            x.Quantity, x.LineTotal, x.Instructions, x.Modifiers.Select(m => new ModifierSnapshot(m.Name, m.NameKh, m.AdditionalPrice)).ToArray(),
            includeStatus ? x.Id : 0, includeStatus ? x.Status.ToString() : null, includeStatus ? x.CancellationReason : null)).ToArray();

    private async Task<TableSessionGuest> RequireGuestAsync(long id, CancellationToken ct) =>
        await dining.ActiveGuestAsync(id, Now, ct) ?? throw new UnauthorizedAccessException();

    private static void EnsureOpen(TableSessionGuest guest)
    {
        if (guest.Session.Status != TableSessionStatus.OPEN)
            throw new ConflictException("This table is no longer accepting orders.");
    }

    private DateTime Now => clock.GetUtcNow().UtcDateTime;
}

public sealed class OrderRateLimitException : Exception;

using LuyPOS.Api.Modules.Catalog.Domain;
using LuyPOS.Api.Modules.Inventory.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class StockRulesTests
{
    [Fact]
    public void Stock_changes_require_direct_tracking_and_never_overflow_or_go_below_zero()
    {
        var product = new Product { Name = "Soda", StockTrackingMode = StockTrackingMode.DIRECT, QuantityOnHand = 3 };
        var movement = StockMovement.Apply(product, StockMovementKind.DAMAGE, -3, 4);
        Assert.Equal(0, movement.BalanceAfter);
        Assert.Equal(-3, movement.QuantityChange);
        Assert.Throws<ConflictException>(() => StockMovement.Apply(product, StockMovementKind.SALE, -1, 4));
        product.QuantityOnHand = int.MaxValue;
        Assert.Throws<ConflictException>(() => StockMovement.Apply(product, StockMovementKind.PURCHASE, 1, 4));
        product.StockTrackingMode = StockTrackingMode.NONE;
        Assert.Throws<ConflictException>(() => StockMovement.Apply(product, StockMovementKind.ADJUSTMENT, -1, 4));
    }

    [Fact]
    public void Receiving_calculates_weighted_cost_and_uses_the_purchase_price_when_prior_cost_is_unknown()
    {
        var product = new Product { QuantityOnHand = 3, CostPrice = 1.25m };
        var item = new PurchaseItem { Quantity = 1, UnitCost = 2.35m };
        Assert.Equal(1.53m, item.AverageCost(product));
        product.CostPrice = 0;
        Assert.Equal(2.35m, item.AverageCost(product));
    }
}


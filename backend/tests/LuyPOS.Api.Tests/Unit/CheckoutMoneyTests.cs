using LuyPOS.Api.Modules.Billing.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class CheckoutMoneyTests
{
    [Fact]
    public void Allocations_and_equal_shares_keep_the_smallest_currency_unit()
    {
        Assert.Equal([0.33m, 0.34m, 0.33m], CheckoutMoney.Apportion(1m, [1m, 1m, 1m], "USD"));
        Assert.Equal([333m, 334m, 333m], CheckoutMoney.Apportion(1000m, [1m, 1m, 1m], "KHR"));
        Assert.Equal(3.34m, CheckoutMoney.EqualShare(10m, 3, "USD"));
        Assert.Equal(334m, CheckoutMoney.EqualShare(1000m, 3, "KHR"));
        Assert.Equal(4151m, CheckoutMoney.RequiredTender(1m, "USD", "KHR", 4150.25m));
        Assert.Equal(1.01m, CheckoutMoney.RequiredTender(4151m, "KHR", "USD", 4150.25m));
        Assert.False(CheckoutMoney.Valid(1.50m, "KHR"));
    }
}


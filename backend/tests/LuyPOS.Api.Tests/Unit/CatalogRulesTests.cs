using LuyPOS.Api.Modules.Catalog.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class CatalogRulesTests
{
    [Theory]
    [InlineData(null, true)]
    [InlineData("  ", true)]
    [InlineData("https://images.example.test/food.jpg", true)]
    [InlineData(" /images/products/loklak.webp ", true)]
    [InlineData("http://images.example.test/food.jpg", false)]
    [InlineData("https://user:password@images.example.test/food.jpg", false)]
    [InlineData("//images.example.test/food.jpg", false)]
    [InlineData("/api/products", false)]
    [InlineData("/images/products/../food.webp", false)]
    [InlineData("/images/products/%2e%2e%2ffood.webp", false)]
    [InlineData("/images/products/food.svg", false)]
    [InlineData("/images/products/food.webp?redirect=elsewhere", false)]
    public void Product_image_urls_accept_https_and_bundled_webp_paths(string? url, bool valid)
    {
        Assert.Equal(valid, CatalogRules.ValidImageUrl(url));
    }
}

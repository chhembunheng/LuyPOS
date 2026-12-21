using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Modules.Identity.Presentation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Catalog.Presentation;

[ApiController]
[Route("api/products")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ProductsController(IProductService productService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "product.view")]
    public async Task<ActionResult<IReadOnlyList<ProductResponse>>> GetAll(CancellationToken cancellationToken)
    {
        var products = await productService.GetAllAsync(cancellationToken);
        return Ok(CanAccessCost ? products : products.Select(RedactCost).ToArray());
    }

    [HttpGet("{id:long}")]
    [Authorize(Policy = "product.view")]
    public async Task<ActionResult<ProductResponse>> GetById(long id, CancellationToken cancellationToken)
    {
        var product = await productService.GetByIdAsync(id, cancellationToken);
        return Ok(CanAccessCost ? product : RedactCost(product));
    }

    [HttpGet("page")]
    [Authorize(Policy = "product.view")]
    public async Task<ActionResult<CatalogPage<ProductResponse>>> Page([FromQuery] ProductListQuery query, CancellationToken ct)
    {
        var page = await productService.GetPageAsync(query, ct);
        return Ok(CanAccessCost ? page : page with { Items = page.Items.Select(RedactCost).ToArray() });
    }

    [HttpGet("options")]
    [Authorize(Policy = "product.options")]
    public Task<ProductOptions> Options(CancellationToken ct) => productService.GetOptionsAsync(ct);

    [HttpPost]
    [Authorize(Policy = "product.create")]
    public async Task<ActionResult<ProductResponse>> Create(CreateProductRequest request, CancellationToken cancellationToken)
    {
        if (!CanAccessCost && request.CostPrice.HasValue)
            return Forbid();
        var product = await productService.CreateAsync(request, User.EmployeeId(), CanManageStock, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, CanAccessCost ? product : RedactCost(product));
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "product.update")]
    public async Task<ActionResult<ProductResponse>> Update(long id, UpdateProductRequest request, CancellationToken cancellationToken)
    {
        if (!CanAccessCost && request.CostPrice.HasValue)
            return Forbid();
        var product = await productService.UpdateAsync(id, request, User.EmployeeId(), CanManageStock, cancellationToken);
        return Ok(CanAccessCost ? product : RedactCost(product));
    }

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "product.delete")]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        await productService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    private bool CanAccessCost => User.HasClaim(PermissionCatalog.Claim, "product.cost.view");
    private bool CanManageStock => User.HasClaim(PermissionCatalog.Claim, "inventory.manage");

    private static ProductResponse RedactCost(ProductResponse product) => product with { CostPrice = null };
}

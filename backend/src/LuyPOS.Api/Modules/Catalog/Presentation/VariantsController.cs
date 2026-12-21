using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Catalog.Presentation;

[ApiController]
[Route("api/variants")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class VariantsController(VariantService service) : ControllerBase
{
    [HttpGet("products")]
    [Authorize(Policy = "variant.view")]
    public Task<CatalogPage<VariantProduct>> Products([FromQuery] CatalogListQuery query, CancellationToken ct) =>
        service.ProductsAsync(query, ct);

    [HttpGet("products/{productId:long}")]
    [Authorize(Policy = "variant.view")]
    public Task<VariantProduct> Product(long productId, CancellationToken ct) => service.ProductAsync(productId, ct);

    [HttpGet("{productId:long}")]
    [Authorize(Policy = "variant.view")]
    public Task<CatalogPage<VariantResponse>> List(long productId, [FromQuery] CatalogListQuery query, CancellationToken ct) =>
        service.ListAsync(productId, query, ct);

    [HttpGet("{productId:long}/{id:long}")]
    [Authorize(Policy = "variant.view")]
    public Task<VariantResponse> Get(long productId, long id, CancellationToken ct) => service.GetAsync(productId, id, ct);

    [HttpPost("{productId:long}")]
    [Authorize(Policy = "variant.create")]
    public async Task<ActionResult<VariantResponse>> Create(long productId, VariantRequest request, CancellationToken ct)
    {
        var item = await service.SaveAsync(productId, null, request, ct);
        return CreatedAtAction(nameof(Get), new { productId, id = item.Id }, item);
    }

    [HttpPut("{productId:long}/{id:long}")]
    [Authorize(Policy = "variant.update")]
    public Task<VariantResponse> Update(long productId, long id, VariantRequest request, CancellationToken ct) =>
        service.SaveAsync(productId, id, request, ct);

    [HttpDelete("{productId:long}/{id:long}")]
    [Authorize(Policy = "variant.delete")]
    public async Task<IActionResult> Delete(long productId, long id, CancellationToken ct)
    {
        await service.RemoveAsync(productId, id, ct);
        return NoContent();
    }
}

using LuyPOS.Api.Modules.Catalog.Application;
using LuyPOS.Api.Modules.Catalog.Application.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.Catalog.Presentation;

[ApiController]
[Route("api/categories")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CategoriesController(CatalogDefinitionService service) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "category.view")]
    public Task<CatalogPage<CategoryResponse>> List([FromQuery] CatalogListQuery query, CancellationToken ct) =>
        service.CategoriesAsync(query, ct);

    [HttpGet("{id:long}")]
    [Authorize(Policy = "category.view")]
    public Task<CategoryResponse> Get(long id, CancellationToken ct) => service.CategoryAsync(id, ct);

    [HttpPost]
    [Authorize(Policy = "category.create")]
    public async Task<ActionResult<CategoryResponse>> Create(CategoryRequest request, CancellationToken ct)
    {
        var item = await service.SaveCategoryAsync(null, request, ct);
        return CreatedAtAction(nameof(Get), new { id = item.Id }, item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Policy = "category.update")]
    public Task<CategoryResponse> Update(long id, CategoryRequest request, CancellationToken ct) =>
        service.SaveCategoryAsync(id, request, ct);

    [HttpDelete("{id:long}")]
    [Authorize(Policy = "category.delete")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await service.RemoveCategoryAsync(id, ct);
        return NoContent();
    }

}

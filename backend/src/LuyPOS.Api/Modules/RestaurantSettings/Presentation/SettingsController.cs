using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Shared.Domain;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.RestaurantSettings.Presentation;

[ApiController]
[Route("api/settings")]
[Authorize(Policy = "setting.manage")]
public sealed class SettingsController(ISettingsService service, RestaurantLogoStorage logos) : ControllerBase
{
    [HttpGet]
    public Task<SettingsRequest> Get(CancellationToken ct) => service.GetAsync(ct);

    [HttpPut]
    public Task<SettingsRequest> Update(SettingsRequest request, CancellationToken ct) =>
        service.UpdateAsync(request, User.EmployeeId(), ct);

    [HttpPost("logo")]
    [RequestSizeLimit(AvatarRules.MaxBytes + 65536)]
    [RequestFormLimits(MultipartBodyLengthLimit = AvatarRules.MaxBytes)]
    public async Task<IActionResult> UploadLogo(IFormFile image, CancellationToken ct)
    {
        if (image.Length is < 1 or > AvatarRules.MaxBytes)
            throw new RequestValidationException(["Choose a JPG, PNG or WebP image up to 2 MB."]);
        using var stream = new MemoryStream();
        await image.CopyToAsync(stream, ct);
        return Ok(new { logoUrl = await logos.WriteAsync(stream.ToArray(), ct) });
    }

    [AllowAnonymous]
    [HttpGet("logo/{name}")]
    public async Task<IActionResult> Logo(string name, CancellationToken ct)
    {
        var image = await logos.ReadAsync(name, ct);
        if (image is null) return NotFound();
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(image, AvatarRules.ContentType(name)!);
    }
}
using LuyPOS.Api.Modules.Identity.Application;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Shared.Domain;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace LuyPOS.Api.Modules.Identity.Presentation;

[ApiController]
[Route("api/auth/account")]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AccountController(AccountService service) : ControllerBase
{
    private long Id => User.EmployeeId();
    private string Sid => User.FindFirstValue("sid")!;

    [HttpGet]
    public Task<AccountProfile> Get(CancellationToken ct) => service.GetAsync(Id, Sid, ct);

    [HttpGet("avatar")]
    public async Task<IActionResult> Avatar(CancellationToken ct)
    {
        var image = await service.AvatarAsync(Id, Sid, ct);
        if (image is null) return NotFound();
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(image.Value.Data, image.Value.Type);
    }

    [HttpPut("avatar")]
    [RequestSizeLimit(AvatarRules.MaxBytes + 65536)]
    [RequestFormLimits(MultipartBodyLengthLimit = AvatarRules.MaxBytes)]
    public async Task<AccountProfile> Upload([FromForm] IFormFile image, CancellationToken ct)
    {
        if (image.Length is < 1 or > AvatarRules.MaxBytes)
            throw new RequestValidationException(["Choose a JPG, PNG or WebP image up to 2 MB."]);
        using var stream = new MemoryStream();
        await image.CopyToAsync(stream, ct);
        return await service.SetAvatarAsync(Id, Sid, stream.ToArray(), ct);
    }

    [HttpDelete("avatar")]
    public Task<AccountProfile> Remove(CancellationToken ct) => service.SetAvatarAsync(Id, Sid, null, ct);

    [HttpPut("password")]
    [RequestSizeLimit(4096)]
    [EnableRateLimiting("employee-login")]
    public async Task<IActionResult> Password(ChangePasswordRequest request, CancellationToken ct)
    {
        await service.ChangePasswordAsync(Id, Sid, request, ct);
        return NoContent();
    }
}

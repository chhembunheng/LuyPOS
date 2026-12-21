using LuyPOS.Api.Modules.Identity.Presentation;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LuyPOS.Api.Modules.RestaurantSettings.Presentation;

[ApiController]
[Route("api/settings")]
[Authorize(Policy = "setting.manage")]
public sealed class SettingsController(ISettingsService service) : ControllerBase
{
    [HttpGet]
    public Task<SettingsRequest> Get(CancellationToken ct) => service.GetAsync(ct);

    [HttpPut]
    public Task<SettingsRequest> Update(SettingsRequest request, CancellationToken ct) =>
        service.UpdateAsync(request, User.EmployeeId(), ct);
}

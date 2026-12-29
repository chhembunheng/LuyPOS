using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Domain;
using System.Globalization;
using System.Security.Claims;

namespace LuyPOS.Api.Modules.Identity.Presentation;

public static class EmployeePrincipal
{
    public static long EmployeeId(this ClaimsPrincipal principal) =>
        long.Parse(principal.FindFirstValue("user_id")!, CultureInfo.InvariantCulture);

    public static EmployeeSession ToEmployeeSession(this ClaimsPrincipal principal) => new(
        principal.EmployeeId(), principal.Identity!.Name!, principal.FindFirstValue("role")!,
        principal.FindAll(PermissionCatalog.Claim).Select(x => x.Value).ToArray(),
        long.TryParse(principal.FindFirstValue("branch_id"), out var branchId) ? branchId : 1, principal.FindFirstValue("avatar"));

    public static ClaimsPrincipal Create(string sessionId, EmployeeSession employee, DateTime expires, long branchId = 1)
    {
        var claims = new List<Claim>
        {
            new("user_id", employee.Id.ToString(CultureInfo.InvariantCulture)),
            new("username", employee.Username), new("role", employee.Role), new("sid", sessionId)
        };
        claims.Add(new Claim("exp", new DateTimeOffset(expires).ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture)));
        claims.Add(new Claim("branch_id", branchId.ToString(CultureInfo.InvariantCulture)));
        claims.AddRange(employee.Permissions.Select(permission => new Claim(PermissionCatalog.Claim, permission)));
        if (employee.Avatar is not null) claims.Add(new Claim("avatar", employee.Avatar));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Bearer", "username", "role"));
    }
}

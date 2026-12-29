using System.Net;
using System.Net.Http.Json;
using LuyPOS.Api.Modules.Identity.Application.Contracts;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Staff_can_manage_only_their_own_account_and_revoke_other_sessions()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var oldPassword = NewPassword();
        var newPassword = NewPassword();
        var employee = await CreateAsync<EmployeeResponse>(owner, "/api/employees",
            new EmployeeCreateRequest("self-service", "self@example.test", oldPassword, "STAFF", []));
        using var staff = await LoginAsync(employee.Username, oldPassword);
        using var other = await LoginAsync(employee.Username, oldPassword);
        const string account = "/api/auth/account";
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(account)).StatusCode);
        var profile = await staff.GetFromJsonAsync<AccountProfile>(account);
        Assert.Equal(employee.Username, profile!.Username);
        Assert.Null(profile.Avatar);

        var png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4n0AAAAASUVORK5CYII=");
        using var invalid = new MultipartFormDataContent();
        invalid.Add(new ByteArrayContent("not an image"u8.ToArray()), "image", "fake.png");
        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PutAsync(account + "/avatar", invalid)).StatusCode);
        using var upload = new MultipartFormDataContent();
        upload.Add(new ByteArrayContent(png), "image", "photo.png");
        var uploaded = await staff.PutAsync(account + "/avatar", upload);
        Assert.Equal(HttpStatusCode.OK, uploaded.StatusCode);
        Assert.NotNull((await uploaded.Content.ReadFromJsonAsync<AccountProfile>())!.Avatar);
        Assert.Equal(png, await staff.GetByteArrayAsync(account + "/avatar"));
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync(account + "/avatar")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.DeleteAsync(account + "/avatar")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await staff.GetAsync(account + "/avatar")).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PutAsJsonAsync(account + "/password",
            new ChangePasswordRequest("incorrect", newPassword, newPassword))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PutAsJsonAsync(account + "/password",
            new ChangePasswordRequest(oldPassword, newPassword, oldPassword))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await staff.PutAsJsonAsync(account + "/password",
            new ChangePasswordRequest(oldPassword, newPassword, newPassword))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync(account)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await other.GetAsync(account)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/auth/login",
            new { username = employee.Username, password = oldPassword })).StatusCode);
        using var changed = await LoginAsync(employee.Username, newPassword);
        Assert.Equal(HttpStatusCode.OK, (await changed.GetAsync(account)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync(account)).StatusCode);
    }
}

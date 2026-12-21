using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using LuyPOS.Api.Modules.Dining.Application.Contracts;
using LuyPOS.Api.Modules.Identity.Application.Contracts;
using LuyPOS.Api.Modules.RestaurantSettings.Application;
using Npgsql;

namespace LuyPOS.Api.Tests.Integration;

public sealed partial class RestaurantApiTests
{
    [PostgresFact]
    public async Task Areas_tables_and_qr_permissions_are_independent()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var area = await CreateAsync<AreaResponse>(owner, "/api/dining-areas", new AreaRequest("Patio", "រានហាល", 1));
        using var tableData = JsonDocument.Parse(await (await owner.PostAsJsonAsync("/api/tables",
            new TableRequest("p01", "Patio table", area.Id, 4))).Content.ReadAsStringAsync());
        var table = tableData.RootElement.Deserialize<TableResponse>(new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        Assert.Equal("P01", table.Number);
        Assert.Equal("AVAILABLE", table.State);
        Assert.False(tableData.RootElement.TryGetProperty("publicToken", out _));

        var filtered = (await owner.GetFromJsonAsync<DiningPage<TableResponse>>($"/api/tables?areaId={area.Id}&search=p01"))!;
        Assert.Equal(table.Id, Assert.Single(filtered.Items).Id);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/dining-areas/{area.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PutAsJsonAsync($"/api/dining-areas/{area.Id}",
            new AreaRequest(area.Name, area.NameKh, area.DisplayOrder, false))).StatusCode);

        var qr = (await owner.GetFromJsonAsync<QrResponse>($"/api/tables/{table.Id}/qr"))!;
        Assert.StartsWith("http://localhost:3000/q/", qr.Url);
        var token = QrToken(qr);
        Assert.Matches("^[A-Za-z0-9_-]{32}$", token);
        var png = await owner.GetAsync($"/api/tables/{table.Id}/qr/png?download=true");
        Assert.Equal("image/png", png.Content.Headers.ContentType!.MediaType);
        Assert.Equal("attachment", png.Content.Headers.ContentDisposition!.DispositionType);
        Assert.Equal(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, (await png.Content.ReadAsByteArrayAsync())[..8]);
        var settings = (await owner.GetFromJsonAsync<SettingsRequest>("/api/settings"))!;
        var saveSettings = await owner.PutAsJsonAsync("/api/settings",
            settings with { EnabledLanguages = ["en", "km", "zh"], DefaultLanguage = "zh" });
        Assert.Equal(HttpStatusCode.OK, saveSettings.StatusCode);
        var landing = (await client.GetFromJsonAsync<GuestLanding>($"/api/guest/tables/{token}"))!;
        Assert.Equal("zh", landing.DefaultLanguage);
        Assert.Equal(new[] { "en", "km", "zh" }, landing.EnabledLanguages);
        Assert.False(landing.CanJoin);
        Assert.Equal("P01", landing.TableNumber);

        var role = await CreateAsync<RoleSummary>(owner, "/api/roles", new RoleRequest("Dining viewer", ["table.view", "table.qr.view"]));
        var password = NewPassword();
        var employee = await CreateAsync<EmployeeResponse>(owner, "/api/employees",
            new EmployeeCreateRequest("dining-viewer", "dining@example.test", password, role.Code, []));
        using var staff = await LoginAsync(employee.Username, password);
        Assert.Equal(HttpStatusCode.OK, (await staff.GetAsync($"/api/tables/{table.Id}/qr/png")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsync($"/api/tables/{table.Id}/qr/rotate", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsync($"/api/tables/{table.Id}/sessions", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/dining-areas")).StatusCode);

        var rotate = await owner.PostAsync($"/api/tables/{table.Id}/qr/rotate", null);
        Assert.Equal(HttpStatusCode.OK, rotate.StatusCode);
        var replacement = QrToken((await rotate.Content.ReadFromJsonAsync<QrResponse>())!);
        Assert.NotEqual(token, replacement);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/guest/tables/{token}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/guest/tables/{replacement}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/tables/{table.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/guest/tables/{replacement}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/dining-areas/{area.Id}")).StatusCode);
    }

    [PostgresFact]
    public async Task Concurrent_open_pin_rate_limit_and_qr_rotation_preserve_session_bound_guests()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, token) = await CreateTableAsync(owner, "T01");
        var attempts = await Task.WhenAll(owner.PostAsync($"/api/tables/{table.Id}/sessions", null),
            owner.PostAsync($"/api/tables/{table.Id}/sessions", null));
        var accepted = Assert.Single(attempts, x => x.StatusCode == HttpStatusCode.Created);
        Assert.Single(attempts, x => x.StatusCode == HttpStatusCode.Conflict);
        var opened = (await accepted.Content.ReadFromJsonAsync<IssuedPin>())!;
        await using (var connection = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(adminConnection) { Database = databaseName }.ConnectionString))
        {
            await connection.OpenAsync();
            await using var duplicate = new NpgsqlCommand("""
                INSERT INTO table_sessions (table_id, opened_by_user_id, status, opened_at, expires_at, pin_salt, pin_hash, pin_expires_at, failed_pins)
                SELECT table_id, opened_by_user_id, status, opened_at, expires_at, pin_salt, pin_hash, pin_expires_at, failed_pins
                FROM table_sessions WHERE id = @id
                """, connection);
            duplicate.Parameters.AddWithValue("id", opened.Session.Id);
            var error = await Assert.ThrowsAsync<PostgresException>(() => duplicate.ExecuteNonQueryAsync());
            Assert.Equal(PostgresErrorCodes.UniqueViolation, error.SqlState);
        }
        var wrongPin = opened.Pin == "000000" ? "111111" : "000000";
        for (var attempt = 0; attempt < 8; attempt++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync($"/api/guest/tables/{token}/join", new GuestJoinRequest(wrongPin))).StatusCode);
        var locked = await client.PostAsJsonAsync($"/api/guest/tables/{token}/join", new GuestJoinRequest(opened.Pin));
        Assert.Equal(HttpStatusCode.TooManyRequests, locked.StatusCode);
        Assert.NotNull(locked.Headers.RetryAfter);

        var reset = await owner.PostAsync($"/api/table-sessions/{opened.Session.Id}/pin", null);
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        var pin = (await reset.Content.ReadFromJsonAsync<IssuedPin>())!.Pin;
        Assert.NotEqual(opened.Pin, pin);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync($"/api/guest/tables/{token}/join",
            new GuestJoinRequest(opened.Pin))).StatusCode);
        var one = await JoinAsync(token, pin);
        var two = await JoinAsync(token, pin);
        Assert.NotEqual(one.Credential, two.Credential);
        using var firstGuest = GuestClient(one);
        using var secondGuest = GuestClient(two);
        Assert.Equal(HttpStatusCode.Unauthorized, (await owner.GetAsync("/api/guest/session")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await firstGuest.GetAsync("/api/tables")).StatusCode);
        Assert.Equal(2, (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{table.Id}"))!.Session!.GuestCount);

        var replacement = await owner.PostAsync($"/api/tables/{table.Id}/qr/rotate", null);
        Assert.Equal(HttpStatusCode.OK, replacement.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsJsonAsync($"/api/guest/tables/{token}/join", new GuestJoinRequest(pin))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await firstGuest.GetAsync("/api/guest/session")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await firstGuest.PostAsync("/api/guest/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await firstGuest.GetAsync("/api/guest/session")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await secondGuest.GetAsync("/api/guest/session")).StatusCode);
    }

    [PostgresFact]
    public async Task Transfer_merge_bill_and_close_update_guest_access_and_table_state()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (source, sourceQr) = await CreateTableAsync(owner, "T10");
        var (destination, destinationQr) = await CreateTableAsync(owner, "T11");
        var (target, targetQr) = await CreateTableAsync(owner, "T12");
        var first = await OpenAsync(owner, source.Id);
        var last = await OpenAsync(owner, target.Id);
        using var firstGuest = GuestClient(await JoinAsync(sourceQr, first.Pin));
        using var targetGuest = GuestClient(await JoinAsync(targetQr, last.Pin));
        var choices = (await owner.GetFromJsonAsync<SessionTarget[]>($"/api/table-sessions/{first.Session.Id}/targets"))!;
        Assert.Contains(choices, x => x.TableId == destination.Id && x.SessionId is null);
        Assert.Contains(choices, x => x.TableId == target.Id && x.SessionId == last.Session.Id);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync($"/api/table-sessions/{first.Session.Id}/transfer",
            new TransferRequest(target.Id))).StatusCode);

        var transfer = await owner.PostAsJsonAsync($"/api/table-sessions/{first.Session.Id}/transfer", new TransferRequest(destination.Id));
        Assert.Equal(HttpStatusCode.OK, transfer.StatusCode);
        var moved = (await transfer.Content.ReadFromJsonAsync<IssuedPin>())!;
        Assert.Equal(first.Session.Id, moved.Session.Id);
        Assert.Equal(destination.Id, moved.Session.TableId);
        Assert.Equal("T11", (await firstGuest.GetFromJsonAsync<GuestSessionResponse>("/api/guest/session"))!.TableNumber);
        using var joinedAfterMove = GuestClient(await JoinAsync(destinationQr, moved.Pin));

        var merged = await owner.PostAsJsonAsync($"/api/table-sessions/{moved.Session.Id}/merge", new MergeRequest(last.Session.Id));
        Assert.Equal(HttpStatusCode.OK, merged.StatusCode);
        Assert.Equal(3, (await merged.Content.ReadFromJsonAsync<SessionResponse>())!.GuestCount);
        Assert.Equal("T12", (await joinedAfterMove.GetFromJsonAsync<GuestSessionResponse>("/api/guest/session"))!.TableNumber);
        Assert.Equal("CLEANING", (await owner.GetFromJsonAsync<TableResponse>($"/api/tables/{destination.Id}"))!.State);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/tables/{destination.Id}/ready", null)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/table-sessions/{last.Session.Id}/bill", null)).StatusCode);
        Assert.Equal("BILL_REQUESTED", (await targetGuest.GetFromJsonAsync<GuestSessionResponse>("/api/guest/session"))!.Status);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync($"/api/guest/tables/{targetQr}/join", new GuestJoinRequest(last.Pin))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsJsonAsync($"/api/table-sessions/{last.Session.Id}/close", new CloseSessionRequest())).StatusCode);
        foreach (var guest in new[] { targetGuest, firstGuest, joinedAfterMove })
            Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/guest/session")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.PostAsync($"/api/tables/{target.Id}/ready", null)).StatusCode);
        var restarted = await OpenAsync(owner, target.Id);
        Assert.NotEqual(last.Session.Id, restarted.Session.Id);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/guest/tables/{targetQr}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await firstGuest.GetAsync("/api/guest/session")).StatusCode);
    }

    [PostgresFact]
    public async Task Expiry_revokes_access_and_requires_staff_to_release_the_table()
    {
        using var owner = await LoginAsync(Owner, OwnerPassword);
        var (table, token) = await CreateTableAsync(owner, "T20");
        var opened = await OpenAsync(owner, table.Id);
        using var guest = GuestClient(await JoinAsync(token, opened.Pin));
        await using (var connection = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(adminConnection) { Database = databaseName }.ConnectionString))
        {
            await connection.OpenAsync();
            await using var pinExpiry = new NpgsqlCommand("""
                UPDATE table_sessions SET pin_expires_at = now() - interval '1 minute' WHERE id = @id
                """, connection);
            pinExpiry.Parameters.AddWithValue("id", opened.Session.Id);
            Assert.Equal(1, await pinExpiry.ExecuteNonQueryAsync());
            Assert.Equal(HttpStatusCode.OK, (await guest.GetAsync("/api/guest/session")).StatusCode);
            Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync($"/api/guest/tables/{token}/join",
                new GuestJoinRequest(opened.Pin))).StatusCode);

            await using var command = new NpgsqlCommand("""
                UPDATE table_sessions
                SET opened_at = now() - interval '2 hours', pin_expires_at = now() - interval '90 minutes', expires_at = now() - interval '1 hour'
                WHERE id = @id
                """, connection);
            command.Parameters.AddWithValue("id", opened.Session.Id);
            Assert.Equal(1, await command.ExecuteNonQueryAsync());
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/guest/session")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync($"/api/guest/tables/{token}/join", new GuestJoinRequest(opened.Pin))).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsync($"/api/tables/{table.Id}/sessions", null)).StatusCode);
        var close = await owner.PostAsJsonAsync($"/api/table-sessions/{opened.Session.Id}/close", new CloseSessionRequest(true));
        Assert.Equal("CANCELLED", (await close.Content.ReadFromJsonAsync<SessionResponse>())!.Status);
    }

    private async Task<(TableResponse Table, string Token)> CreateTableAsync(HttpClient owner, string number)
    {
        var area = await CreateAsync<AreaResponse>(owner, "/api/dining-areas", new AreaRequest(number + " area", null, 0));
        var table = await CreateAsync<TableResponse>(owner, "/api/tables", new TableRequest(number, "Dining", area.Id, 4));
        var qr = (await owner.GetFromJsonAsync<QrResponse>($"/api/tables/{table.Id}/qr"))!;
        return (table, QrToken(qr));
    }

    private static string QrToken(QrResponse qr) => new Uri(qr.Url).Segments[^1];

    private static async Task<IssuedPin> OpenAsync(HttpClient owner, long tableId)
    {
        var response = await owner.PostAsync($"/api/tables/{tableId}/sessions", null);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<IssuedPin>())!;
    }

    private async Task<GuestJoinResponse> JoinAsync(string token, string pin)
    {
        var response = await client.PostAsJsonAsync($"/api/guest/tables/{token}/join", new GuestJoinRequest(pin));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<GuestJoinResponse>())!;
    }

    private HttpClient GuestClient(GuestJoinResponse admission)
    {
        var guest = new HttpClient { BaseAddress = client.BaseAddress };
        guest.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Guest", admission.Credential);
        return guest;
    }
}

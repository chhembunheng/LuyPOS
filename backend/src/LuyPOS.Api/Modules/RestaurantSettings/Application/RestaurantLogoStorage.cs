using LuyPOS.Api.Modules.Identity.Domain;

namespace LuyPOS.Api.Modules.RestaurantSettings.Application;

public sealed class RestaurantLogoStorage(IConfiguration configuration)
{
    private readonly string directory = Path.Combine(configuration["Identity:AvatarDirectory"] ??
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LuyPOS", "avatars"), "restaurant-logos");

    public const string PublicPrefix = "/api/restaurant-logo/";

    public static bool IsLogoUrl(string? value) => value is not null &&
        value.StartsWith(PublicPrefix, StringComparison.Ordinal) &&
        AvatarRules.ContentType(value[PublicPrefix.Length..]) is not null;

    public async Task<string> WriteAsync(byte[] image, CancellationToken ct)
    {
        var name = Guid.NewGuid().ToString("N") + AvatarRules.Extension(image);
        Directory.CreateDirectory(directory);
        await File.WriteAllBytesAsync(Path.Combine(directory, name), image, ct);
        return PublicPrefix + name;
    }

    public async Task<byte[]?> ReadAsync(string name, CancellationToken ct)
    {
        if (AvatarRules.ContentType(name) is null) return null;
        try { return await File.ReadAllBytesAsync(Path.Combine(directory, name), ct); }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }
    }
}

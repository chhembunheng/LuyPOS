using LuyPOS.Api.Modules.Identity.Domain;

namespace LuyPOS.Api.Modules.Identity.Application;

public sealed class AvatarStorage(IConfiguration configuration, ILogger<AvatarStorage> logger)
{
    private readonly string directory = configuration["Identity:AvatarDirectory"] ??
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LuyPOS", "avatars");

    public async Task<string> WriteAsync(byte[] image, CancellationToken ct)
    {
        var filename = Guid.NewGuid().ToString("N") + AvatarRules.Extension(image);
        Directory.CreateDirectory(directory);
        try
        {
            await File.WriteAllBytesAsync(Path.Combine(directory, filename), image, ct);
            return filename;
        }
        catch
        {
            Delete(filename);
            throw;
        }
    }

    public async Task<byte[]?> ReadAsync(string? filename, CancellationToken ct)
    {
        if (AvatarRules.ContentType(filename) is null) return null;
        try { return await File.ReadAllBytesAsync(Path.Combine(directory, filename!), ct); }
        catch (FileNotFoundException) { return null; }
        catch (DirectoryNotFoundException) { return null; }
    }

    public void Delete(string? filename)
    {
        if (AvatarRules.ContentType(filename) is null) return;
        try { File.Delete(Path.Combine(directory, filename!)); }
        catch (IOException exception) { logger.LogWarning(exception, "Unable to remove outdated account photo."); }
        catch (UnauthorizedAccessException exception) { logger.LogWarning(exception, "Unable to remove outdated account photo."); }
    }
}

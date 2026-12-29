using System.Buffers.Binary;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Modules.Identity.Domain;

public static class AvatarRules
{
    public const int MaxBytes = 2 * 1024 * 1024;

    public static string Extension(byte[] image)
    {
        if (image.Length is < 12 or > MaxBytes)
            throw new RequestValidationException(["Choose a JPG, PNG or WebP image up to 2 MB."]);
        if (image.Length >= 45 && image.AsSpan().StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }) &&
            image.AsSpan(12).StartsWith("IHDR"u8) && image.AsSpan(image.Length - 8, 4).SequenceEqual("IEND"u8)) return ".png";
        if (image.AsSpan().StartsWith(new byte[] { 255, 216, 255 }) && image[^2] == 255 && image[^1] == 217) return ".jpg";
        if (image.Length >= 20 && image.AsSpan().StartsWith("RIFF"u8) && image.AsSpan(8).StartsWith("WEBP"u8) &&
            BinaryPrimitives.ReadUInt32LittleEndian(image.AsSpan(4)) == image.Length - 8 &&
            (image.AsSpan(12).StartsWith("VP8 "u8) || image.AsSpan(12).StartsWith("VP8L"u8) || image.AsSpan(12).StartsWith("VP8X"u8))) return ".webp";
        throw new RequestValidationException(["Choose a JPG, PNG or WebP image up to 2 MB."]);
    }

    public static string? ContentType(string? avatar)
    {
        if (avatar is null || avatar.Length < 33 || !Guid.TryParseExact(avatar[..32], "N", out _)) return null;
        return avatar[32..] switch { ".jpg" => "image/jpeg", ".png" => "image/png", ".webp" => "image/webp", _ => null };
    }
}

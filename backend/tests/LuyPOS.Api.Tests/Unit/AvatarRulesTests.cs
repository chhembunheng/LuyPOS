using LuyPOS.Api.Modules.Identity.Domain;
using LuyPOS.Api.Shared.Domain;

namespace LuyPOS.Api.Tests.Unit;

public sealed class AvatarRulesTests
{
    [Fact]
    public void Detects_image_bytes_and_rejects_unsupported_or_oversized_files()
    {
        var png = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4n0AAAAASUVORK5CYII=");
        Assert.Equal(".png", AvatarRules.Extension(png));
        Assert.Throws<RequestValidationException>(() => AvatarRules.Extension("<svg><script>alert(1)</script></svg>"u8.ToArray()));
        Assert.Throws<RequestValidationException>(() => AvatarRules.Extension(new byte[AvatarRules.MaxBytes + 1]));
        Assert.Throws<RequestValidationException>(() => AvatarRules.Extension([]));
    }

    [Fact]
    public void Only_generated_avatar_filenames_are_accepted()
    {
        var filename = Guid.NewGuid().ToString("N");
        Assert.Equal("image/png", AvatarRules.ContentType(filename + ".png"));
        Assert.Equal("image/jpeg", AvatarRules.ContentType(filename + ".jpg"));
        Assert.Equal("image/webp", AvatarRules.ContentType(filename + ".webp"));
        Assert.Null(AvatarRules.ContentType("../../secret.png"));
        Assert.Null(AvatarRules.ContentType(filename + ".svg"));
    }
}

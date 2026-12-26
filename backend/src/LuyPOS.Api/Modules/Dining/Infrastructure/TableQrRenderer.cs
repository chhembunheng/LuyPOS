using LuyPOS.Api.Modules.Dining.Application;
using LuyPOS.Api.Shared.Domain;
using QRCoder;

namespace LuyPOS.Api.Modules.Dining.Infrastructure;

public sealed class TableQrRenderer(IConfiguration configuration, IHostEnvironment environment) : ITableQrRenderer
{
    public string PublicUrl(string token) => Url($"/q/{token}");
    public string OrderingUrl(string token) => Url($"/order/{token}");
    public byte[] RenderPng(string token) => Render(PublicUrl(token));
    public byte[] RenderOrderingPng(string token) => Render(OrderingUrl(token));

    private string Url(string path)
    {
        var value = configuration["Dining:PublicOrigin"] ?? (environment.IsDevelopment() ? "http://localhost:3000" : null);
        if (!Uri.TryCreate(value, UriKind.Absolute, out var origin) || string.IsNullOrEmpty(origin.Host) ||
            (origin.Scheme != Uri.UriSchemeHttps && !(environment.IsDevelopment() && origin.Scheme == Uri.UriSchemeHttp)) ||
            origin.AbsolutePath != "/" || origin.Query.Length != 0 || origin.Fragment.Length != 0 || origin.UserInfo.Length != 0 ||
            origin.AbsoluteUri.Length > 512)
            throw new ConflictException("Configure the restaurant public origin before printing QR codes.");

        return new Uri(origin, path).AbsoluteUri;
    }

    private static byte[] Render(string url) => PngByteQRCodeHelper.GetQRCode(url, QRCodeGenerator.ECCLevel.Q, 10);
}

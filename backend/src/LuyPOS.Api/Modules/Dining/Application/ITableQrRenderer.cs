namespace LuyPOS.Api.Modules.Dining.Application;

public interface ITableQrRenderer
{
    string PublicUrl(string token);
    byte[] RenderPng(string token);
    string OrderingUrl(string token);
    byte[] RenderOrderingPng(string token);
}

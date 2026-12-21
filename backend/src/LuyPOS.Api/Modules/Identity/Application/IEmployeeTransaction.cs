namespace LuyPOS.Api.Modules.Identity.Application;

public interface IEmployeeTransaction : IAsyncDisposable
{
    Task CommitAsync(CancellationToken cancellationToken);
}

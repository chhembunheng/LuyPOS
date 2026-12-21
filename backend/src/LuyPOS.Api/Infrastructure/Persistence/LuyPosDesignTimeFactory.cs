using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace LuyPOS.Api.Infrastructure.Persistence;

public sealed class LuyPosDesignTimeFactory : IDesignTimeDbContextFactory<LuyPosDbContext>
{
    public LuyPosDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? "Host=127.0.0.1;Port=1;Database=luypos";
        return new LuyPosDbContext(new DbContextOptionsBuilder<LuyPosDbContext>().UseNpgsql(connection).Options);
    }
}

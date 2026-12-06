using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PointsApp.Application.Points;
using PointsApp.Infrastructure.Persistence;

namespace PointsApp.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Points")
            ?? throw new InvalidOperationException("Connection string 'Points' is not configured.");

        services.AddDbContext<AppDbContext>(options => options
            .UseNpgsql(connectionString, npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention());

        // GET /api/health: opens a connection through the same DbContext the API uses (CanConnectAsync).
        services.AddHealthChecks().AddDbContextCheck<AppDbContext>("database");

        services.AddScoped<IPointRepository, PointRepository>();
        services.AddScoped<DbSeeder>();
        return services;
    }
}

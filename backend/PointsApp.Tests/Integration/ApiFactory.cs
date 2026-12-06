using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PointsApp.Infrastructure.Persistence;
using Testcontainers.PostgreSql;

namespace PointsApp.Tests.Integration;

/// <summary>
/// Runs the real API (migrations included) against a throw-away PostGIS container.
/// Same multi-arch image as docker-compose, so it runs natively on Apple Silicon and x86.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _db = new PostgreSqlBuilder("imresamu/postgis:16-3.4")
        .WithDatabase("points")
        .WithUsername("points")
        .WithPassword("points")
        .Build();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing"); // no demo seed
        builder.UseSetting("ConnectionStrings:Points", _db.GetConnectionString());
    }

    public async Task ResetAsync()
    {
        await using var scope = Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlRawAsync("TRUNCATE points");
    }

    // xUnit creates class fixtures even when every test is skipped; without Docker there is nothing to start.
    public Task InitializeAsync() => DockerRequired.IsAvailable ? _db.StartAsync() : Task.CompletedTask;

    async Task IAsyncLifetime.DisposeAsync()
    {
        await base.DisposeAsync();
        if (DockerRequired.IsAvailable)
            await _db.DisposeAsync();
    }
}

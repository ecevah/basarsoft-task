using DotNet.Testcontainers.Configurations;

namespace PointsApp.Tests.Integration;

/// <summary>
/// Integration tests need a Docker daemon: Testcontainers starts a throw-away PostGIS container for them. Without one
/// they are reported as skipped, with the reason, instead of 31 failures with a socket stack trace.
/// </summary>
internal static class DockerRequired
{
    public const string SkipReason =
        "Docker çalışmıyor: integration testler Testcontainers ile geçici bir PostGIS container'ı açar. " +
        "Docker'ı başlatıp `dotnet test` komutunu tekrar çalıştırın.";

    private static readonly Lazy<bool> Available = new(Probe);

    public static bool IsAvailable => Available.Value;

    /// <summary>Uses Testcontainers' own endpoint discovery (DOCKER_HOST, Docker Desktop, Colima…), then pings it.</summary>
    private static bool Probe()
    {
        try
        {
            var endpoint = TestcontainersSettings.OS.DockerEndpointAuthConfig;
            if (endpoint is null)
                return false;
            using var client = endpoint.GetDockerClientBuilder(Guid.Empty).Build();
            return client.System.PingAsync().Wait(TimeSpan.FromSeconds(5));
        }
        catch (Exception)
        {
            return false;
        }
    }
}

/// <summary>[Fact] that is skipped when Docker is not available.</summary>
public sealed class DockerFactAttribute : FactAttribute
{
    public DockerFactAttribute()
    {
        if (!DockerRequired.IsAvailable)
            Skip = DockerRequired.SkipReason;
    }
}

/// <summary>[Theory] that is skipped when Docker is not available.</summary>
public sealed class DockerTheoryAttribute : TheoryAttribute
{
    public DockerTheoryAttribute()
    {
        if (!DockerRequired.IsAvailable)
            Skip = DockerRequired.SkipReason;
    }
}

using NetTopologySuite.Geometries;
using PointsApp.Application.Domain;

namespace PointsApp.Application.Points;

public sealed record PointFilter(string? Name, string? Code, PointCategory? Category);

public sealed record Bbox(double MinLon, double MinLat, double MaxLon, double MaxLat);

public interface IPointRepository
{
    Task<MapPoint?> FindAsync(Guid id, CancellationToken ct);

    /// <summary>Filtered + sorted list; <paramref name="skip"/>/<paramref name="take"/> null means "everything" (export).</summary>
    Task<(IReadOnlyList<MapPoint> Items, int Total)> ListAsync(
        PointFilter filter, PointSortField sort, bool descending, int? skip, int? take, CancellationToken ct);

    /// <summary>The points with these ids that still exist, in no particular order.</summary>
    Task<IReadOnlyList<MapPoint>> FindManyAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct);

    Task<bool> CodeExistsAsync(string code, Guid? excludeId, CancellationToken ct);

    /// <summary>Closest point within <paramref name="meters"/> geodesic metres of (lon, lat), ignoring <paramref name="excludeId"/>.</summary>
    Task<NearestPoint?> FindNearestAsync(double lon, double lat, double meters, Guid? excludeId, CancellationToken ct);

    Task<IReadOnlyList<MapPoint>> InBboxAsync(Bbox? bbox, CancellationToken ct);

    /// <summary>Points within <paramref name="meters"/> geodesic metres of (lon, lat), nearest first.</summary>
    Task<IReadOnlyList<(MapPoint Point, double DistanceMeters)>> WithinDistanceAsync(double lon, double lat, double meters, CancellationToken ct);

    /// <summary>Points covered by the polygon, boundary included (ST_Covers).</summary>
    Task<IReadOnlyList<MapPoint>> CoveredByAsync(Polygon polygon, CancellationToken ct);

    void Add(MapPoint point);
    void Remove(MapPoint point);
    Task SaveChangesAsync(CancellationToken ct);
}

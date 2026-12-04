using PointsApp.Application.Domain;

namespace PointsApp.Application.Points;

public sealed record PointDto(
    Guid Id,
    string Name,
    string Code,
    string? Description,
    string Category,
    double Lon,
    double Lat,
    double X3857,
    double Y3857,
    DateTimeOffset CreatedAt,
    DateTimeOffset? UpdatedAt)
{
    public static PointDto From(MapPoint p) => new(
        p.Id, p.Name, p.Code, p.Description, p.Category.ToString(),
        p.Location.X, p.Location.Y, p.X3857, p.Y3857, p.CreatedAt, p.UpdatedAt);
}

public sealed record PointWithDistanceDto(PointDto Point, double DistanceMeters);

/// <summary>
/// Body of both POST and PUT: since the location is editable (R9) create and update carry the same fields.
/// Only EPSG:4326 is accepted; EPSG:3857 is always derived by the database. Nullable so that a missing field
/// is reported as a validation error instead of silently becoming 0.
/// </summary>
public sealed record PointRequest(
    string? Name,
    string? Code,
    string? Description,
    string? Category,
    double? Lon,
    double? Lat);

public sealed record PointQuery
{
    public string? Name { get; init; }
    public string? Code { get; init; }
    public string? Category { get; init; }
    public string? Sort { get; init; }
    public string? Dir { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 50;
}

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public sealed record ItemsResult<T>(IReadOnlyList<T> Items);

public sealed record BufferRequest(double? Lon, double? Lat, int? RadiusMeters);

public sealed record BufferResultItem(
    Guid Id, string Name, string Code, string? Description, string Category,
    double Lon, double Lat, double X3857, double Y3857, DateTimeOffset CreatedAt, DateTimeOffset? UpdatedAt,
    double DistanceMeters)
{
    public static BufferResultItem From(PointWithDistanceDto r) => new(
        r.Point.Id, r.Point.Name, r.Point.Code, r.Point.Description, r.Point.Category,
        r.Point.Lon, r.Point.Lat, r.Point.X3857, r.Point.Y3857, r.Point.CreatedAt, r.Point.UpdatedAt,
        Math.Round(r.DistanceMeters, 1));
}

/// <summary>GeoJSON Polygon geometry object (RFC 7946 §3.1.6), positions in [lon, lat].</summary>
public sealed record GeoJsonPolygon(string? Type, double[][][]? Coordinates);

public sealed record WithinRequest(GeoJsonPolygon? Geometry);

public sealed record NearestPoint(Guid Id, string Name, string Code, double DistanceMeters);

/// <summary>Body of POST /api/points/export: the points listed in a spatial result panel, in display order.</summary>
public sealed record ExportByIdsRequest(IReadOnlyList<Guid>? Ids);

public sealed record ExportFile(byte[] Content, string ContentType, string FileName);

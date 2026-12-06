using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using Npgsql;
using PointsApp.Application.Domain;
using PointsApp.Application.Points;

namespace PointsApp.Infrastructure.Persistence;

/// <summary>
/// Metre-based queries are raw SQL on purpose. They use ST_DWithin on <c>location::geography</c>, the same
/// expression as the <c>ix_points_location_geog</c> index, so PostgreSQL can use it; an equivalent-looking
/// <c>ST_Distance(...) &lt; r</c> cannot use any index (see db/explain/index-pitfalls-10k.txt).
/// All values go through EF's interpolated parameters (FromSql/SqlQuery), never string concatenation.
/// </summary>
public sealed class PointRepository(AppDbContext db) : IPointRepository
{
    public Task<MapPoint?> FindAsync(Guid id, CancellationToken ct) =>
        db.Points.FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<(IReadOnlyList<MapPoint> Items, int Total)> ListAsync(
        PointFilter filter, PointSortField sort, bool descending, int? skip, int? take, CancellationToken ct)
    {
        var query = db.Points.AsNoTracking();
        // Turkish I: the database's case folding pairs I/i and İ/i̇, so "KIZILAY" would miss "Kızılay". Both the column
        // and the search term go through lower(translate(x, 'İIı', 'iii')), translate first, then lower.
        if (filter.Name is not null)
        {
            var pattern = Contains(filter.Name);
            query = query.Where(p => EF.Functions.Like(
                AppDbContext.Translate(p.Name, TurkishIs, PlainIs).ToLower(),
                AppDbContext.Translate(pattern, TurkishIs, PlainIs).ToLower(),
                LikeEscape));
        }
        if (filter.Code is not null)
        {
            var pattern = Contains(filter.Code);
            query = query.Where(p => EF.Functions.Like(
                AppDbContext.Translate(p.Code, TurkishIs, PlainIs).ToLower(),
                AppDbContext.Translate(pattern, TurkishIs, PlainIs).ToLower(),
                LikeEscape));
        }
        if (filter.Category is { } category)
            query = query.Where(p => p.Category == category);

        var total = await query.CountAsync(ct);

        query = (sort, descending) switch
        {
            (PointSortField.Name, false) => query.OrderBy(p => p.Name),
            (PointSortField.Name, true) => query.OrderByDescending(p => p.Name),
            (PointSortField.Code, false) => query.OrderBy(p => p.Code),
            (PointSortField.Code, true) => query.OrderByDescending(p => p.Code),
            (PointSortField.Category, false) => query.OrderBy(p => p.Category),
            (PointSortField.Category, true) => query.OrderByDescending(p => p.Category),
            // Npgsql translates Location.Y / Location.X to ST_Y(location) / ST_X(location).
            (PointSortField.Lat, false) => query.OrderBy(p => p.Location.Y),
            (PointSortField.Lat, true) => query.OrderByDescending(p => p.Location.Y),
            (PointSortField.Lon, false) => query.OrderBy(p => p.Location.X),
            (PointSortField.Lon, true) => query.OrderByDescending(p => p.Location.X),
            (_, false) => query.OrderBy(p => p.CreatedAt),
            (_, true) => query.OrderByDescending(p => p.CreatedAt),
        };
        // Tie-breaker keeps paging stable when the sort key has duplicates (e.g. category).
        query = ((IOrderedQueryable<MapPoint>)query).ThenBy(p => p.Id);

        if (skip is not null) query = query.Skip(skip.Value);
        if (take is not null) query = query.Take(take.Value);

        return (await query.ToListAsync(ct), total);
    }

    public async Task<IReadOnlyList<MapPoint>> FindManyAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
        await db.Points.AsNoTracking().Where(p => ids.Contains(p.Id)).ToListAsync(ct); // id = ANY(@ids)

    public Task<bool> CodeExistsAsync(string code, Guid? excludeId, CancellationToken ct)
    {
        var exclude = excludeId ?? Guid.Empty;
        // lower(code) = lower(@code): case-insensitive, and the same expression as the unique ix_points_code index.
        return db.Points.AnyAsync(p => p.Code.ToLower() == code.ToLower() && p.Id != exclude, ct);
    }

    public async Task<NearestPoint?> FindNearestAsync(double lon, double lat, double meters, Guid? excludeId, CancellationToken ct)
    {
        var exclude = excludeId ?? Guid.Empty;
        // Column aliases are snake_case because the context's naming convention also applies to SqlQuery results.
        return await db.Database.SqlQuery<NearestPoint>($"""
            SELECT id, name, code,
                   ST_Distance(location::geography, ST_SetSRID(ST_MakePoint({lon}, {lat}), 4326)::geography) AS distance_meters
            FROM points
            WHERE ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint({lon}, {lat}), 4326)::geography, {meters})
              AND id <> {exclude}
            """)
            .OrderBy(n => n.DistanceMeters)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<MapPoint>> InBboxAsync(Bbox? bbox, CancellationToken ct)
    {
        if (bbox is null)
            return await db.Points.AsNoTracking().ToListAsync(ct);

        // `&&` is a bounding-box overlap test served by the GIST index on the geometry column.
        return await db.Points.FromSql($"""
                SELECT * FROM points
                WHERE location && ST_MakeEnvelope({bbox.MinLon}, {bbox.MinLat}, {bbox.MaxLon}, {bbox.MaxLat}, 4326)
                """)
            .AsNoTracking()
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<(MapPoint Point, double DistanceMeters)>> WithinDistanceAsync(
        double lon, double lat, double meters, CancellationToken ct)
    {
        var hits = await db.Database.SqlQuery<IdDistance>($"""
            SELECT id,
                   ST_Distance(location::geography, ST_SetSRID(ST_MakePoint({lon}, {lat}), 4326)::geography) AS distance_meters
            FROM points
            WHERE ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint({lon}, {lat}), 4326)::geography, {meters})
            """).ToListAsync(ct);

        var ids = hits.Select(h => h.Id).ToList();
        var points = await db.Points.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        return hits
            .Where(h => points.ContainsKey(h.Id))
            .OrderBy(h => h.DistanceMeters)
            .Select(h => (points[h.Id], h.DistanceMeters))
            .ToList();
    }

    public async Task<IReadOnlyList<MapPoint>> CoveredByAsync(Polygon polygon, CancellationToken ct) =>
        // Npgsql translates Covers to ST_Covers(@polygon, location): unlike ST_Within it keeps points that lie
        // exactly on the boundary, and it is index-assisted like ST_Within.
        await db.Points.AsNoTracking()
            .Where(p => polygon.Covers(p.Location))
            .OrderBy(p => p.Name)
            .ToListAsync(ct);

    public void Add(MapPoint point) => db.Points.Add(point);

    public void Remove(MapPoint point) => db.Points.Remove(point);

    public async Task SaveChangesAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "ix_points_code" })
        {
            // Two requests passed the code check at the same time: the unique index is the final arbiter.
            var code = db.ChangeTracker.Entries<MapPoint>().Select(e => e.Entity.Code).FirstOrDefault() ?? "";
            throw PointService.DuplicateCode(code);
        }
    }

    private const string TurkishIs = "İIı";
    private const string PlainIs = "iii";
    // Without an explicit escape character Npgsql emits ESCAPE '', and Contains()'s backslashes would be literal.
    private const string LikeEscape = @"\";

    /// <summary>Escapes LIKE wildcards so user input is matched literally, then wraps it in %…%.</summary>
    private static string Contains(string term) =>
        "%" + term.Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_") + "%";

    private sealed record IdDistance(Guid Id, double DistanceMeters);
}

using System.Globalization;
using FluentValidation;
using Microsoft.Extensions.Options;
using PointsApp.Application.Common;
using PointsApp.Application.Domain;
using PointsApp.Application.Geo;

namespace PointsApp.Application.Points;

public sealed class PointService(
    IPointRepository repository,
    IValidator<PointRequest> pointValidator,
    IValidator<PointQuery> queryValidator,
    IValidator<BufferRequest> bufferValidator,
    IValidator<WithinRequest> withinValidator,
    IValidator<ExportByIdsRequest> exportByIdsValidator,
    IOptions<PointsOptions> options,
    TimeProvider clock)
{
    private readonly PointsOptions _options = options.Value;

    public async Task<PointDto> GetAsync(Guid id, CancellationToken ct) =>
        PointDto.From(await FindOrThrowAsync(id, ct));

    public async Task<PagedResult<PointDto>> ListAsync(PointQuery query, CancellationToken ct)
    {
        await queryValidator.ValidateAndThrowAsync(query, ct);
        var (items, total) = await repository.ListAsync(
            ToFilter(query), PointSorting.ParseField(query.Sort), PointSorting.IsDescending(query.Dir),
            (query.Page - 1) * query.PageSize, query.PageSize, ct);
        return new PagedResult<PointDto>(items.Select(PointDto.From).ToList(), total, query.Page, query.PageSize);
    }

    public async Task<PointDto> CreateAsync(PointRequest request, bool force, CancellationToken ct)
    {
        await pointValidator.ValidateAndThrowAsync(request, ct);
        var location = Wgs84.Point(request.Lon!.Value, request.Lat!.Value);

        await EnsureCodeIsFreeAsync(request.Code!.Trim(), excludeId: null, ct);
        if (!force)
            await EnsureNotNearDuplicateAsync(location.X, location.Y, excludeId: null, ct);

        var point = MapPoint.Create(request.Name!, request.Code, request.Description, ParseCategory(request.Category),
            location, clock.GetUtcNow());
        repository.Add(point);
        await repository.SaveChangesAsync(ct); // x3857/y3857 are read back from the database here
        return PointDto.From(point);
    }

    public async Task<PointDto> UpdateAsync(Guid id, PointRequest request, bool force, CancellationToken ct)
    {
        await pointValidator.ValidateAndThrowAsync(request, ct);
        var point = await FindOrThrowAsync(id, ct);
        var location = Wgs84.Point(request.Lon!.Value, request.Lat!.Value);

        // Both checks exclude the record itself, otherwise saving an unchanged record would conflict with itself.
        await EnsureCodeIsFreeAsync(request.Code!.Trim(), excludeId: id, ct);
        var moved = !point.Location.EqualsExact(location);
        if (moved && !force)
            await EnsureNotNearDuplicateAsync(location.X, location.Y, excludeId: id, ct);

        point.Update(request.Name!, request.Code, request.Description, ParseCategory(request.Category),
            location, clock.GetUtcNow());
        await repository.SaveChangesAsync(ct);
        return PointDto.From(point);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        var point = await FindOrThrowAsync(id, ct);
        repository.Remove(point);
        await repository.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<PointDto>> FeaturesAsync(string? bbox, CancellationToken ct) =>
        (await repository.InBboxAsync(ParseBbox(bbox), ct)).Select(PointDto.From).ToList();

    public async Task<ExportFile> ExportAsync(PointQuery query, string? format, CancellationToken ct)
    {
        var normalized = format?.ToLowerInvariant();
        if (normalized is not ("geojson" or "csv"))
            throw ValidationError("format", "Format 'geojson' veya 'csv' olmalıdır.");

        // Same filters and order as the table, without paging: what the table shows is what gets exported.
        await queryValidator.ValidateAndThrowAsync(query with { Page = 1, PageSize = 1 }, ct);
        var (items, _) = await repository.ListAsync(
            ToFilter(query), PointSorting.ParseField(query.Sort), PointSorting.IsDescending(query.Dir), null, null, ct);
        var dtos = items.Select(PointDto.From).ToList();
        var stamp = clock.GetUtcNow().ToString("yyyyMMdd-HHmm", CultureInfo.InvariantCulture);

        return normalized == "geojson"
            ? new ExportFile(GeoJsonWriter.WriteFeatureCollection(dtos), "application/geo+json", $"points-{stamp}.geojson")
            : new ExportFile(PointCsvWriter.Write(dtos), "text/csv; charset=utf-8", $"points-{stamp}.csv");
    }

    /// <summary>
    /// GeoJSON of the given points in the given order (a spatial result panel's list). Ids of points deleted in the
    /// meantime are skipped: the file contains what still exists.
    /// </summary>
    public async Task<ExportFile> ExportByIdsAsync(ExportByIdsRequest request, CancellationToken ct)
    {
        await exportByIdsValidator.ValidateAndThrowAsync(request, ct);
        var ids = request.Ids!.Distinct().ToList();
        var byId = (await repository.FindManyAsync(ids, ct)).ToDictionary(p => p.Id);
        var dtos = ids.Where(byId.ContainsKey).Select(id => PointDto.From(byId[id])).ToList();
        var stamp = clock.GetUtcNow().ToString("yyyyMMdd-HHmm", CultureInfo.InvariantCulture);
        return new ExportFile(GeoJsonWriter.WriteFeatureCollection(dtos), "application/geo+json", $"points-selection-{stamp}.geojson");
    }

    public async Task<IReadOnlyList<BufferResultItem>> BufferAsync(BufferRequest request, CancellationToken ct)
    {
        await bufferValidator.ValidateAndThrowAsync(request, ct);
        var rows = await repository.WithinDistanceAsync(request.Lon!.Value, request.Lat!.Value, request.RadiusMeters!.Value, ct);
        return rows.Select(r => BufferResultItem.From(new PointWithDistanceDto(PointDto.From(r.Point), r.DistanceMeters))).ToList();
    }

    public async Task<IReadOnlyList<PointDto>> WithinAsync(WithinRequest request, CancellationToken ct)
    {
        await withinValidator.ValidateAndThrowAsync(request, ct);
        var polygon = PolygonFactory.Create(request.Geometry!);
        return (await repository.CoveredByAsync(polygon, ct)).Select(PointDto.From).ToList();
    }

    private async Task<MapPoint> FindOrThrowAsync(Guid id, CancellationToken ct) =>
        await repository.FindAsync(id, ct) ?? throw new NotFoundException("Nokta", id);

    private async Task EnsureCodeIsFreeAsync(string code, Guid? excludeId, CancellationToken ct)
    {
        if (await repository.CodeExistsAsync(code, excludeId, ct))
            throw DuplicateCode(code);
    }

    private async Task EnsureNotNearDuplicateAsync(double lon, double lat, Guid? excludeId, CancellationToken ct)
    {
        var nearest = await repository.FindNearestAsync(lon, lat, _options.DuplicateThresholdMeters, excludeId, ct);
        if (nearest is null)
            return;

        var distance = Math.Round(nearest.DistanceMeters, 1);
        throw new ConflictException(
            ProblemTypes.NearDuplicate,
            "Yakında kayıtlı nokta var",
            string.Create(CultureInfo.InvariantCulture, $"Seçilen konuma {distance} m uzaklıkta '{nearest.Name}' kayıtlı."),
            new Dictionary<string, object?> { ["nearest"] = nearest with { DistanceMeters = distance } });
    }

    public static ConflictException DuplicateCode(string code) => new(
        ProblemTypes.DuplicateCode,
        "Kod zaten kullanılıyor",
        $"'{code}' kodu başka bir kayıtta kullanılıyor.",
        new Dictionary<string, object?> { ["errors"] = new Dictionary<string, string[]> { ["code"] = ["Bu kod zaten kullanılıyor."] } });

    private static PointCategory ParseCategory(string? value) =>
        Categories.TryParse(value, out var category) ? category : throw new InvalidOperationException("Category was validated.");

    private static PointFilter ToFilter(PointQuery q) => new(
        string.IsNullOrWhiteSpace(q.Name) ? null : q.Name.Trim(),
        string.IsNullOrWhiteSpace(q.Code) ? null : q.Code.Trim(),
        Categories.TryParse(q.Category, out var c) ? c : null);

    /// <summary>Parses "minLon,minLat,maxLon,maxLat" (EPSG:4326). Null/empty means the whole layer.</summary>
    private static Bbox? ParseBbox(string? bbox)
    {
        if (string.IsNullOrWhiteSpace(bbox))
            return null;

        const string message = "bbox 'minLon,minLat,maxLon,maxLat' biçiminde, EPSG:4326 derece cinsinden olmalıdır.";
        var parts = bbox.Split(',');
        if (parts.Length != 4)
            throw ValidationError("bbox", message);

        var v = new double[4];
        for (var i = 0; i < 4; i++)
            if (!double.TryParse(parts[i], NumberStyles.Float, CultureInfo.InvariantCulture, out v[i]) || !double.IsFinite(v[i]))
                throw ValidationError("bbox", message);

        // OpenLayers can request slightly beyond the world when zoomed out; clamp instead of rejecting.
        var box = new Bbox(Math.Max(v[0], -180), Math.Max(v[1], -90), Math.Min(v[2], 180), Math.Min(v[3], 90));
        if (box.MinLon > box.MaxLon || box.MinLat > box.MaxLat)
            throw ValidationError("bbox", message);
        return box;
    }

    private static ValidationException ValidationError(string field, string message) =>
        new([new FluentValidation.Results.ValidationFailure(field, message)]);
}

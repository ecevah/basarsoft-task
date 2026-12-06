using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using PointsApp.Application.Geo;
using PointsApp.Application.Points;
using PointsApp.Infrastructure.Persistence;

namespace PointsApp.Tests.Integration;

public class PointsApiTests(ApiFactory factory) : IClassFixture<ApiFactory>, IAsyncLifetime
{
    private readonly HttpClient _client = factory.CreateClient();

    // 1 degree of latitude ≈ 111 320 m; close enough for placing test points tens of metres apart.
    private const double MetresPerDegreeLat = 111_320;

    public Task InitializeAsync() => factory.ResetAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    // ---------- create / near-duplicate / duplicate code ----------

    [DockerFact]
    public async Task Create_returns_201_with_both_coordinate_systems()
    {
        var response = await Post(Point("D-001", 32.85, 39.93));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotNull(response.Headers.Location);
        var dto = (await response.Content.ReadFromJsonAsync<PointDto>())!;
        Assert.Equal(32.85, dto.Lon);
        Assert.Equal(39.93, dto.Lat);
        var (x, y) = WebMercator.FromWgs84(32.85, 39.93);
        Assert.Equal(x, dto.X3857, 1e-3);
        Assert.Equal(y, dto.Y3857, 1e-3);
        Assert.True(dto.CreatedAt > DateTimeOffset.UtcNow.AddMinutes(-1));
    }

    [DockerFact]
    public async Task Create_then_near_duplicate_returns_409_and_force_returns_201()
    {
        await Created(Point("D-001", 32.85, 39.93, "Ankara Depo"));

        var near = Point("D-002", 32.85, 39.93 + 5 / MetresPerDegreeLat);
        var conflict = await Post(near);

        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);
        var problem = await Problem(conflict);
        Assert.Equal("https://points.local/problems/near-duplicate", problem.GetProperty("type").GetString());
        Assert.Contains("'Ankara Depo'", problem.GetProperty("detail").GetString());
        var nearest = problem.GetProperty("nearest");
        Assert.Equal("D-001", nearest.GetProperty("code").GetString());
        Assert.InRange(nearest.GetProperty("distanceMeters").GetDouble(), 4.5, 5.5);

        Assert.Equal(HttpStatusCode.Created, (await Post(near, force: true)).StatusCode);
    }

    [DockerFact]
    public async Task Duplicate_code_returns_409_even_with_force()
    {
        await Created(Point("D-001", 32.85, 39.93));

        var response = await Post(Point("D-001", 30.0, 38.0), force: true);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var problem = await Problem(response);
        Assert.Equal("https://points.local/problems/duplicate-code", problem.GetProperty("type").GetString());
        Assert.Equal("Bu kod zaten kullanılıyor.", problem.GetProperty("errors").GetProperty("code")[0].GetString());
    }

    [DockerFact]
    public async Task Duplicate_code_ignores_case()
    {
        await Created(Point("D-001", 32.85, 39.93));

        var response = await Post(Point("d-001", 30.0, 38.0));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("https://points.local/problems/duplicate-code", (await Problem(response)).GetProperty("type").GetString());
    }

    [DockerFact]
    public async Task Database_rejects_codes_that_differ_only_in_case()
    {
        // Bypasses the API's check: the unique index on lower(code) is the final arbiter.
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        const string insert = "INSERT INTO points (id, name, code, category, location) " +
                              "VALUES (gen_random_uuid(), 'Test', {0}, 'Depo', ST_SetSRID(ST_MakePoint(30, 38), 4326))";
        await db.Database.ExecuteSqlRawAsync(insert, "ABC-1");

        var ex = await Assert.ThrowsAsync<PostgresException>(() => db.Database.ExecuteSqlRawAsync(insert, "abc-1"));
        Assert.Equal(PostgresErrorCodes.UniqueViolation, ex.SqlState);
        Assert.Equal("ix_points_code", ex.ConstraintName);
    }

    [DockerFact]
    public async Task Invalid_body_returns_validation_problem_with_field_errors()
    {
        var response = await _client.PostAsJsonAsync("/api/points", new { });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await Problem(response)).GetProperty("errors");
        foreach (var field in new[] { "name", "code", "category", "lon", "lat" })
            Assert.True(errors.TryGetProperty(field, out _), $"missing error for {field}");
    }

    // ---------- read / update / delete ----------

    [DockerFact]
    public async Task Get_missing_returns_404_problem()
    {
        var response = await _client.GetAsync($"/api/points/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await Problem(response);
        Assert.Equal(404, problem.GetProperty("status").GetInt32());
        Assert.True(problem.TryGetProperty("traceId", out _));
    }

    [DockerFact]
    public async Task Update_same_code_and_location_returns_200()
    {
        var created = await Created(Point("D-001", 32.85, 39.93));

        var response = await Put(created.Id, Point("D-001", 32.85, 39.93, "Yeni ad"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = (await response.Content.ReadFromJsonAsync<PointDto>())!;
        Assert.Equal("Yeni ad", dto.Name);
        Assert.NotNull(dto.UpdatedAt);
    }

    [DockerFact]
    public async Task Update_code_taken_by_other_returns_409()
    {
        await Created(Point("D-001", 32.85, 39.93));
        var other = await Created(Point("D-002", 30.0, 38.0));

        var response = await Put(other.Id, Point("D-001", 30.0, 38.0));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("https://points.local/problems/duplicate-code", (await Problem(response)).GetProperty("type").GetString());
    }

    [DockerFact]
    public async Task Update_location_near_other_returns_409_then_force_200_and_moves_3857()
    {
        await Created(Point("D-001", 32.85, 39.93));
        var other = await Created(Point("D-002", 30.0, 38.0));
        var moved = Point("D-002", 32.85, 39.93 + 3 / MetresPerDegreeLat);

        Assert.Equal(HttpStatusCode.Conflict, (await Put(other.Id, moved)).StatusCode);

        var response = await Put(other.Id, moved, force: true);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = (await response.Content.ReadFromJsonAsync<PointDto>())!;
        var (x, y) = WebMercator.FromWgs84(moved.Lon!.Value, moved.Lat!.Value);
        Assert.Equal(x, dto.X3857, 1e-3); // generated columns follow the new location
        Assert.Equal(y, dto.Y3857, 1e-3);
    }

    [DockerFact]
    public async Task Delete_returns_204_then_404()
    {
        var created = await Created(Point("D-001", 32.85, 39.93));

        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync($"/api/points/{created.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.DeleteAsync($"/api/points/{created.Id}")).StatusCode);
    }

    // ---------- health ----------

    [DockerFact]
    public async Task Health_reports_healthy_when_the_database_is_reachable()
    {
        var response = await _client.GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }

    // ---------- list / features / export ----------

    [DockerFact]
    public async Task List_filters_sorts_and_pages_on_the_server()
    {
        await Created(Point("D-001", 32.85, 39.93, "Ankara Depo", "Depo"));
        await Created(Point("B-001", 30.71, 36.88, "Antalya Bayi", "Bayi"));
        await Created(Point("B-002", 35.32, 36.99, "Adana Bayi", "Bayi"));

        var page = (await _client.GetFromJsonAsync<PagedResult<PointDto>>("/api/points?category=Bayi&sort=name&dir=asc&pageSize=1"))!;
        Assert.Equal(2, page.Total);
        Assert.Equal("Adana Bayi", Assert.Single(page.Items).Name);

        var byName = (await _client.GetFromJsonAsync<PagedResult<PointDto>>("/api/points?name=ANKARA"))!;
        Assert.Equal("D-001", Assert.Single(byName.Items).Code);

        var byCode = (await _client.GetFromJsonAsync<PagedResult<PointDto>>("/api/points?code=b-00"))!;
        Assert.Equal(2, byCode.Total);

        var wildcard = (await _client.GetFromJsonAsync<PagedResult<PointDto>>("/api/points?code=_"))!;
        Assert.Equal(0, wildcard.Total); // '_' is matched literally, not as a LIKE wildcard

        await Created(Point("Z_9", 29.0, 41.0, "Alt Çizgili Kod"));
        var literal = (await _client.GetFromJsonAsync<PagedResult<PointDto>>("/api/points?code=z_9"))!;
        Assert.Equal("Z_9", Assert.Single(literal.Items).Code); // and it still matches a real '_'

        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync("/api/points?sort=location")).StatusCode);
    }

    [DockerFact]
    public async Task List_sorts_by_latitude_and_longitude()
    {
        await Created(Point("ANK", 32.85, 39.93));
        await Created(Point("ANT", 30.71, 36.88));
        await Created(Point("IST", 28.98, 41.01));

        async Task<string[]> Codes(string query) =>
            (await _client.GetFromJsonAsync<PagedResult<PointDto>>($"/api/points?{query}"))!.Items.Select(p => p.Code).ToArray();

        Assert.Equal(["ANT", "ANK", "IST"], await Codes("sort=lat&dir=asc"));
        Assert.Equal(["IST", "ANK", "ANT"], await Codes("sort=lat&dir=desc"));
        Assert.Equal(["IST", "ANT", "ANK"], await Codes("sort=lon&dir=asc"));
    }

    [DockerTheory]
    [InlineData("kizilay", "K-001")]
    [InlineData("KIZILAY", "K-001")]
    [InlineData("kızılay", "K-001")]
    [InlineData("izmir", "I-001")]
    [InlineData("IZMIR", "I-001")]
    [InlineData("İZMİR", "I-001")]
    public async Task Name_search_folds_turkish_dotted_and_dotless_i(string term, string expectedCode)
    {
        await Created(Point("K-001", 32.85, 39.92, "Kızılay Bölge Ofisi", "Ofis"));
        await Created(Point("I-001", 27.14, 38.43, "İzmir Depo", "Depo"));
        await Created(Point("A-001", 30.71, 36.88, "Antalya Bayi", "Bayi"));

        var result = (await _client.GetFromJsonAsync<PagedResult<PointDto>>($"/api/points?name={Uri.EscapeDataString(term)}"))!;

        Assert.Equal(expectedCode, Assert.Single(result.Items).Code);
    }

    [DockerFact]
    public async Task Features_returns_rfc7946_collection_limited_to_bbox()
    {
        await Created(Point("D-001", 32.85, 39.93));
        await Created(Point("O-001", 27.14, 38.43));

        var json = JsonDocument.Parse(await _client.GetStringAsync("/api/points/features?bbox=32,39,34,41")).RootElement;

        Assert.Equal("FeatureCollection", json.GetProperty("type").GetString());
        var feature = Assert.Single(json.GetProperty("features").EnumerateArray());
        Assert.Equal("D-001", feature.GetProperty("properties").GetProperty("code").GetString());
        Assert.Equal(32.85, feature.GetProperty("geometry").GetProperty("coordinates")[0].GetDouble());

        Assert.Equal(HttpStatusCode.BadRequest, (await _client.GetAsync("/api/points/features?bbox=1,2,3")).StatusCode);
    }

    [DockerFact]
    public async Task Export_csv_uses_table_filters_and_utf8_bom()
    {
        await Created(Point("O-001", 29.01, 41.08, "Levent Ofis", "Ofis"));
        await Created(Point("D-001", 32.85, 39.93, "Ankara Depo", "Depo"));

        var response = await _client.GetAsync("/api/points/export?format=csv&category=Ofis");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("attachment", response.Content.Headers.ContentDisposition?.DispositionType);
        var bytes = await response.Content.ReadAsByteArrayAsync();
        Assert.Equal(new byte[] { 0xEF, 0xBB, 0xBF }, bytes[..3]);
        var lines = Encoding.UTF8.GetString(bytes[3..]).Trim().Split("\r\n");
        Assert.Equal(2, lines.Length);
        Assert.Contains(";O-001;", lines[1]);
    }

    [DockerFact]
    public async Task Export_geojson_has_geo_json_content_type()
    {
        await Created(Point("O-001", 29.01, 41.08));
        var response = await _client.GetAsync("/api/points/export?format=geojson");
        Assert.Equal("application/geo+json", response.Content.Headers.ContentType?.MediaType);
        Assert.EndsWith(".geojson", response.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
    }

    // ---------- spatial ----------

    /// <summary>
    /// The key GIS test. In EPSG:3857 "metres" are stretched by 1/cos(φ) (≈1.28 at İzmir), so a naive 500-unit
    /// circle in 3857 covers only ≈390 m on the ground and would miss the 450 m point. The geography query must
    /// include the point 450 m north and exclude the one 550 m north.
    /// </summary>
    [DockerFact]
    public async Task Export_by_ids_returns_those_points_in_order_and_rejects_empty_or_oversized_lists()
    {
        var a = await Created(Point("D-001", 32.85, 39.93));
        await Created(Point("D-002", 30.71, 36.88));
        var c = await Created(Point("D-003", 27.14, 38.43));

        var response = await _client.PostAsJsonAsync("/api/points/export", new { ids = new[] { c.Id, a.Id, Guid.NewGuid() } });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/geo+json", response.Content.Headers.ContentType!.MediaType);
        var features = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement.GetProperty("features");
        Assert.Equal(["D-003", "D-001"], features.EnumerateArray().Select(f => f.GetProperty("properties").GetProperty("code").GetString()));

        var empty = await _client.PostAsJsonAsync("/api/points/export", new { ids = Array.Empty<Guid>() });
        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);

        var tooMany = await _client.PostAsJsonAsync("/api/points/export", new { ids = Enumerable.Range(0, 10_001).Select(_ => Guid.NewGuid()) });
        Assert.Equal(HttpStatusCode.BadRequest, tooMany.StatusCode);
        var problem = JsonDocument.Parse(await tooMany.Content.ReadAsStringAsync()).RootElement;
        Assert.True(problem.GetProperty("errors").TryGetProperty("ids", out _));

        var max = await _client.PostAsJsonAsync("/api/points/export", new { ids = Enumerable.Range(0, 10_000).Select(_ => Guid.NewGuid()) });
        Assert.Equal(HttpStatusCode.OK, max.StatusCode); // exactly the limit is allowed
    }

    [DockerFact]
    public async Task Buffer_500_is_geodesic()
    {
        const double lon = 27.1428, lat = 38.4237;
        await Created(Point("IN-450", lon, lat + 450 / MetresPerDegreeLat));
        await Created(Point("OUT-550", lon, lat + 550 / MetresPerDegreeLat));

        var response = await _client.PostAsJsonAsync("/api/spatial/buffer", new BufferRequest(lon, lat, 500));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var items = (await response.Content.ReadFromJsonAsync<ItemsResult<BufferResultItem>>())!.Items;
        var hit = Assert.Single(items);
        Assert.Equal("IN-450", hit.Code);
        Assert.InRange(hit.DistanceMeters, 440, 455);
    }

    [DockerFact]
    public async Task Buffer_results_are_sorted_by_distance()
    {
        const double lon = 27.1428, lat = 38.4237;
        await Created(Point("FAR", lon, lat + 800 / MetresPerDegreeLat));
        await Created(Point("NEAR", lon, lat + 100 / MetresPerDegreeLat));

        var items = (await (await _client.PostAsJsonAsync("/api/spatial/buffer", new BufferRequest(lon, lat, 1000)))
            .Content.ReadFromJsonAsync<ItemsResult<BufferResultItem>>())!.Items;

        Assert.Equal(["NEAR", "FAR"], items.Select(i => i.Code));
    }

    [DockerFact]
    public async Task Buffer_with_unsupported_radius_returns_400()
    {
        var response = await _client.PostAsJsonAsync("/api/spatial/buffer", new BufferRequest(27.14, 38.42, 750));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.True((await Problem(response)).GetProperty("errors").TryGetProperty("radiusMeters", out _));
    }

    /// <summary>
    /// Points exactly on the polygon boundary must be returned (ST_Covers, not ST_Within). The polygon is built
    /// directly in EPSG:4326 and the boundary points share its exact coordinates, so no floating-point noise
    /// from a projection round-trip can make this test flaky.
    /// </summary>
    [DockerFact]
    public async Task Within_includes_boundary_point()
    {
        await Created(Point("CORNER", 27.0, 38.4));
        await Created(Point("EDGE", 27.0, 38.45));
        await Created(Point("INSIDE", 27.05, 38.45));
        await Created(Point("OUTSIDE", 26.99, 38.45));

        var items = await Within(Square(27.0, 38.4, 27.1, 38.5));

        Assert.Equal(["CORNER", "EDGE", "INSIDE"], items.Select(i => i.Code).Order());
    }

    [DockerFact]
    public async Task Within_valid_polygon_with_srid_returns_200()
    {
        await Created(Point("INSIDE", 27.05, 38.45));
        // Triangle: exercises the GeoJSON -> NTS path with the SRID 4326 factory (no "mixed SRID" error).
        var response = await _client.PostAsJsonAsync("/api/spatial/within",
            new WithinRequest(new GeoJsonPolygon("Polygon", [[[27.0, 38.4], [27.2, 38.4], [27.0, 38.6], [27.0, 38.4]]])));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Single((await response.Content.ReadFromJsonAsync<ItemsResult<PointDto>>())!.Items);
    }

    [DockerFact]
    public async Task Within_invalid_polygon_returns_400()
    {
        double[][] bowTie = [[27.0, 38.4], [27.1, 38.5], [27.1, 38.4], [27.0, 38.5], [27.0, 38.4]];
        var response = await _client.PostAsJsonAsync("/api/spatial/within", new WithinRequest(new GeoJsonPolygon("Polygon", [bowTie])));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var errors = (await Problem(response)).GetProperty("errors");
        Assert.Equal("Geçersiz poligon (kenarlar kesişiyor).", errors.GetProperty("geometry.coordinates")[0].GetString());
    }

    /// <summary>The C# formula and PostGIS/PROJ (generated columns) must agree to within 1 mm, in metres.</summary>
    [DockerTheory]
    [InlineData(32.8597, 39.9334)]
    [InlineData(27.1428, 38.4237)]
    [InlineData(43.3800, 38.5010)]
    [InlineData(-73.9857, 40.7484)]
    [InlineData(10.0, 80.0)]
    public async Task Mercator_matches_postgis(double lon, double lat)
    {
        var dto = await Created(Point("M-" + Guid.NewGuid().ToString("N")[..8], lon, lat));
        var (x, y) = WebMercator.FromWgs84(lon, lat);

        Assert.Equal(x, dto.X3857, 1e-3);
        Assert.Equal(y, dto.Y3857, 1e-3);
    }

    // ---------- helpers ----------

    private static PointRequest Point(string code, double lon, double lat, string? name = null, string category = "Depo") =>
        new(name ?? $"Nokta {code}", code, null, category, lon, lat);

    private static double[][] Square(double minLon, double minLat, double maxLon, double maxLat) =>
        [[minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat]];

    private Task<HttpResponseMessage> Post(PointRequest p, bool force = false) =>
        _client.PostAsJsonAsync($"/api/points?force={force.ToString().ToLowerInvariant()}", p);

    private Task<HttpResponseMessage> Put(Guid id, PointRequest p, bool force = false) =>
        _client.PutAsJsonAsync($"/api/points/{id}?force={force.ToString().ToLowerInvariant()}", p);

    private async Task<PointDto> Created(PointRequest p)
    {
        var response = await Post(p, force: true);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<PointDto>())!;
    }

    private async Task<IReadOnlyList<PointDto>> Within(double[][] ring)
    {
        var response = await _client.PostAsJsonAsync("/api/spatial/within", new WithinRequest(new GeoJsonPolygon("Polygon", [ring])));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<ItemsResult<PointDto>>())!.Items;
    }

    private static async Task<JsonElement> Problem(HttpResponseMessage response) =>
        JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
}

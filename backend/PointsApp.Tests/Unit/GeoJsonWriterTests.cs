using System.Text;
using System.Text.Json;
using PointsApp.Application.Geo;
using PointsApp.Application.Points;

namespace PointsApp.Tests.Unit;

public class GeoJsonWriterTests
{
    private static readonly PointDto Ankara = new(
        Guid.Parse("11111111-2222-3333-4444-555555555555"), "Ankara Depo", "D-001", null, "Depo",
        32.859712345678, 39.933412345678, 3657925.07, 4856268.86,
        new DateTimeOffset(2026, 12, 4, 10, 0, 0, TimeSpan.Zero), null);

    private static JsonElement Write(params PointDto[] points) =>
        JsonDocument.Parse(GeoJsonWriter.WriteFeatureCollection(points)).RootElement;

    [Fact]
    public void Writes_a_feature_collection_without_crs()
    {
        var root = Write(Ankara);
        Assert.Equal("FeatureCollection", root.GetProperty("type").GetString());
        Assert.False(root.TryGetProperty("crs", out _));
        Assert.False(root.GetProperty("features")[0].TryGetProperty("crs", out _));
    }

    [Fact]
    public void Coordinates_are_lon_lat_rounded_to_7_decimals()
    {
        var coords = Write(Ankara).GetProperty("features")[0].GetProperty("geometry").GetProperty("coordinates");
        Assert.Equal("Point", Write(Ankara).GetProperty("features")[0].GetProperty("geometry").GetProperty("type").GetString());
        Assert.Equal(2, coords.GetArrayLength());
        Assert.Equal(32.8597123, coords[0].GetDouble()); // lon first
        Assert.Equal(39.9334123, coords[1].GetDouble());
    }

    [Fact]
    public void Id_is_top_level_and_attributes_are_in_properties()
    {
        var feature = Write(Ankara).GetProperty("features")[0];
        Assert.Equal(Ankara.Id.ToString(), feature.GetProperty("id").GetString());
        var props = feature.GetProperty("properties");
        Assert.False(props.TryGetProperty("id", out _));
        Assert.Equal("Ankara Depo", props.GetProperty("name").GetString());
        Assert.Equal("D-001", props.GetProperty("code").GetString());
        Assert.Equal(JsonValueKind.Null, props.GetProperty("description").ValueKind);
        Assert.Equal("2026-12-04T10:00:00.0000000Z", props.GetProperty("createdAt").GetString());
    }

    [Fact]
    public void Empty_input_gives_empty_features_array() =>
        Assert.Equal(0, Write().GetProperty("features").GetArrayLength());
}

public class PointCsvWriterTests
{
    [Fact]
    public void Starts_with_utf8_bom_and_uses_semicolons()
    {
        var p = new PointDto(Guid.Empty, "Kadıköy; \"Merkez\"", "M-001", null, "Musteri", 29.026, 40.99, 1, 2,
            new DateTimeOffset(2026, 12, 4, 0, 0, 0, TimeSpan.Zero), null);
        var bytes = PointCsvWriter.Write([p]);

        Assert.Equal(new byte[] { 0xEF, 0xBB, 0xBF }, bytes[..3]);
        var lines = Encoding.UTF8.GetString(bytes[3..]).Split("\r\n");
        Assert.Equal("id;name;code;category;lat;lon;x3857;y3857;createdAt", lines[0]);
        Assert.Equal($"{Guid.Empty};\"Kadıköy; \"\"Merkez\"\"\";M-001;Musteri;40.99;29.026;1;2;2026-12-04T00:00:00.0000000Z", lines[1]);
    }
}

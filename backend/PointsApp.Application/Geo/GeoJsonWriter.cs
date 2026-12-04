using System.Globalization;
using System.Text.Encodings.Web;
using System.Text.Json;
using PointsApp.Application.Points;

namespace PointsApp.Application.Geo;

/// <summary>
/// RFC 7946 FeatureCollection writer: positions are [lon, lat]; no "crs" member (WGS84 is implied by the RFC);
/// the feature id is a top-level member; coordinates are rounded to 7 decimals (~1 cm).
/// </summary>
public static class GeoJsonWriter
{
    private const int CoordinateDecimals = 7;

    // Keep Turkish characters readable in the downloaded file; the output is JSON, never embedded in HTML.
    private static readonly JsonWriterOptions WriterOptions = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public static byte[] WriteFeatureCollection(IEnumerable<PointDto> points)
    {
        using var stream = new MemoryStream();
        using (var w = new Utf8JsonWriter(stream, WriterOptions))
        {
            w.WriteStartObject();
            w.WriteString("type", "FeatureCollection");
            w.WriteStartArray("features");
            foreach (var p in points)
                WriteFeature(w, p);
            w.WriteEndArray();
            w.WriteEndObject();
        }
        return stream.ToArray();
    }

    private static void WriteFeature(Utf8JsonWriter w, PointDto p)
    {
        w.WriteStartObject();
        w.WriteString("type", "Feature");
        w.WriteString("id", p.Id);

        w.WriteStartObject("geometry");
        w.WriteString("type", "Point");
        w.WriteStartArray("coordinates");
        w.WriteNumberValue(Math.Round(p.Lon, CoordinateDecimals));
        w.WriteNumberValue(Math.Round(p.Lat, CoordinateDecimals));
        w.WriteEndArray();
        w.WriteEndObject();

        w.WriteStartObject("properties");
        w.WriteString("name", p.Name);
        w.WriteString("code", p.Code);
        w.WriteString("category", p.Category);
        if (p.Description is null) w.WriteNull("description"); else w.WriteString("description", p.Description);
        w.WriteNumber("x3857", Math.Round(p.X3857, 3));
        w.WriteNumber("y3857", Math.Round(p.Y3857, 3));
        w.WriteString("createdAt", p.CreatedAt.UtcDateTime.ToString("O", CultureInfo.InvariantCulture));
        if (p.UpdatedAt is null) w.WriteNull("updatedAt"); else w.WriteString("updatedAt", p.UpdatedAt.Value.UtcDateTime.ToString("O", CultureInfo.InvariantCulture));
        w.WriteEndObject();

        w.WriteEndObject();
    }
}

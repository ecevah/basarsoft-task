using System.Globalization;
using System.Text;

namespace PointsApp.Application.Points;

/// <summary>
/// CSV export: UTF-8 with BOM (so Excel shows Turkish characters correctly) and ';' as separator
/// (Excel's default list separator in tr-TR, where ',' is the decimal mark). Numbers use '.' (invariant culture).
/// </summary>
public static class PointCsvWriter
{
    private const char Separator = ';';
    private static readonly string[] Header = ["id", "name", "code", "category", "lat", "lon", "x3857", "y3857", "createdAt"];

    public static byte[] Write(IEnumerable<PointDto> points)
    {
        var sb = new StringBuilder();
        sb.AppendJoin(Separator, Header).Append("\r\n");
        foreach (var p in points)
        {
            sb.AppendJoin(Separator,
                p.Id.ToString(),
                Escape(p.Name),
                Escape(p.Code),
                p.Category,
                Number(p.Lat, 7),
                Number(p.Lon, 7),
                Number(p.X3857, 3),
                Number(p.Y3857, 3),
                p.CreatedAt.UtcDateTime.ToString("O", CultureInfo.InvariantCulture));
            sb.Append("\r\n");
        }

        var encoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: true);
        return [.. encoding.GetPreamble(), .. encoding.GetBytes(sb.ToString())];
    }

    private static string Number(double value, int decimals) =>
        Math.Round(value, decimals).ToString(CultureInfo.InvariantCulture);

    /// <summary>RFC 4180 quoting: wrap in quotes when the value contains the separator, a quote or a line break.</summary>
    private static string Escape(string value) =>
        value.IndexOfAny([Separator, '"', '\r', '\n']) >= 0 ? $"\"{value.Replace("\"", "\"\"")}\"" : value;
}

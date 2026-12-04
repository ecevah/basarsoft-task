using FluentValidation;
using Microsoft.Extensions.Options;
using PointsApp.Application.Common;
using PointsApp.Application.Domain;
using PointsApp.Application.Geo;

namespace PointsApp.Application.Points;

public static class ValidationMessages
{
    public const string Name = "Nokta adı 2–100 karakter olmalıdır.";
    public const string CodeFormat = "Kod sadece harf, rakam, - ve _ içerebilir.";
    public const string CodeLength = "Kod 1–50 karakter olmalıdır.";
    public const string Description = "Açıklama en fazla 500 karakter olabilir.";
    public const string Category = "Geçerli bir kategori seçiniz.";
    public const string Lon = "Boylam -180 ile 180 arasında olmalıdır.";
    public const string Lat = "Enlem -85.0511 ile 85.0511 arasında olmalıdır (Web Mercator sınırı).";
    public const string Radius = "Buffer yarıçapı 500, 1000 veya 5000 m olmalıdır.";
    public const string PolygonType = "Geometri tipi 'Polygon' olmalıdır.";
    public const string PolygonRing = "Poligonun dış halkası kapalı olmalı ve en az 4 köşe noktası içermelidir.";
    public const string PolygonInvalid = "Geçersiz poligon (kenarlar kesişiyor).";
    public const string ExportIdsEmpty = "Dışa aktarılacak en az bir nokta seçilmelidir.";
    public const string ExportIdsTooMany = "Tek seferde en fazla 10000 nokta dışa aktarılabilir.";
}

internal static class CoordinateRules
{
    public static void Lon<T>(IRuleBuilderInitial<T, double?> rule) =>
        rule.NotNull().WithMessage(ValidationMessages.Lon)
            .InclusiveBetween(-180, 180).WithMessage(ValidationMessages.Lon);

    public static void Lat<T>(IRuleBuilderInitial<T, double?> rule) =>
        rule.NotNull().WithMessage(ValidationMessages.Lat)
            .InclusiveBetween(-WebMercator.MaxLatitude, WebMercator.MaxLatitude).WithMessage(ValidationMessages.Lat);
}

public sealed class PointRequestValidator : AbstractValidator<PointRequest>
{
    public PointRequestValidator()
    {
        RuleFor(x => x.Name)
            .Must(n => n?.Trim().Length is >= 2 and <= 100).WithMessage(ValidationMessages.Name);

        RuleFor(x => x.Code)
            .Cascade(CascadeMode.Stop)
            .Must(c => c?.Trim().Length is >= 1 and <= 50).WithMessage(ValidationMessages.CodeLength)
            .Matches("^[A-Za-z0-9_-]+$").WithMessage(ValidationMessages.CodeFormat);

        RuleFor(x => x.Description)
            .MaximumLength(500).WithMessage(ValidationMessages.Description);

        RuleFor(x => x.Category)
            .Must(c => Categories.TryParse(c, out _)).WithMessage(ValidationMessages.Category);

        CoordinateRules.Lon(RuleFor(x => x.Lon));
        CoordinateRules.Lat(RuleFor(x => x.Lat));
    }
}

public sealed class PointQueryValidator : AbstractValidator<PointQuery>
{
    public PointQueryValidator()
    {
        RuleFor(x => x.Sort)
            .Must(s => string.IsNullOrWhiteSpace(s) || PointSorting.Fields.ContainsKey(s))
            .WithMessage($"Sıralama alanı şunlardan biri olmalıdır: {string.Join(", ", PointSorting.Fields.Keys)}.");
        RuleFor(x => x.Dir)
            .Must(d => string.IsNullOrWhiteSpace(d) || PointSorting.Directions.Contains(d))
            .WithMessage("Sıralama yönü 'asc' veya 'desc' olmalıdır.");
        RuleFor(x => x.Category)
            .Must(c => string.IsNullOrWhiteSpace(c) || Categories.TryParse(c, out _))
            .WithMessage(ValidationMessages.Category);
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1).WithMessage("Sayfa numarası 1 veya daha büyük olmalıdır.");
        RuleFor(x => x.PageSize).InclusiveBetween(1, 200).WithMessage("Sayfa boyutu 1–200 arasında olmalıdır.");
    }
}

public sealed class BufferRequestValidator : AbstractValidator<BufferRequest>
{
    public static readonly IReadOnlySet<int> AllowedRadii = new HashSet<int> { 500, 1000, 5000 };

    public BufferRequestValidator()
    {
        CoordinateRules.Lon(RuleFor(x => x.Lon));
        CoordinateRules.Lat(RuleFor(x => x.Lat));
        RuleFor(x => x.RadiusMeters)
            .Must(r => r is not null && AllowedRadii.Contains(r.Value)).WithMessage(ValidationMessages.Radius);
    }
}

public sealed class ExportByIdsRequestValidator : AbstractValidator<ExportByIdsRequest>
{
    /// <summary>Upper bound for one request; also keeps the body well under nginx's 1 MB default (~40 bytes per id).</summary>
    public const int MaxIds = 10_000;

    public ExportByIdsRequestValidator()
    {
        RuleFor(x => x.Ids)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage(ValidationMessages.ExportIdsEmpty)
            .Must(ids => ids!.Count <= MaxIds).WithMessage(ValidationMessages.ExportIdsTooMany);
    }
}

public sealed class WithinRequestValidator : AbstractValidator<WithinRequest>
{
    public WithinRequestValidator(IOptions<PointsOptions> options)
    {
        var maxVertices = options.Value.MaxPolygonVertices;

        RuleFor(x => x.Geometry).NotNull().WithMessage("Geometri zorunludur.");

        When(x => x.Geometry is not null, () =>
        {
            RuleFor(x => x.Geometry!.Type)
                .Equal("Polygon").WithMessage(ValidationMessages.PolygonType)
                .OverridePropertyName("geometry.type");

            RuleFor(x => x.Geometry!.Coordinates)
                .Cascade(CascadeMode.Stop)
                .Must(HaveValidPositions).WithMessage("Koordinatlar [boylam, enlem] çiftleri olmalı ve geçerli aralıkta bulunmalıdır.")
                .Must(HaveClosedRings).WithMessage(ValidationMessages.PolygonRing)
                .Must(c => c!.Sum(r => r.Length) <= maxVertices).WithMessage($"Poligon en fazla {maxVertices} köşe noktası içerebilir.")
                .Must(BeValidPolygon).WithMessage(ValidationMessages.PolygonInvalid)
                .OverridePropertyName("geometry.coordinates");
        });
    }

    private static bool HaveValidPositions(double[][][]? rings) =>
        rings is { Length: > 0 } && rings.All(r => r is not null && r.All(p =>
            p is { Length: >= 2 } && p[0] is >= -180 and <= 180 && p[1] is >= -90 and <= 90));

    private static bool HaveClosedRings(double[][][]? rings) =>
        rings!.All(r => r.Length >= 4 && r[0][0] == r[^1][0] && r[0][1] == r[^1][1]);

    /// <summary>NTS IsValid rejects self-intersecting rings ("bow-tie" polygons) that PostGIS would mis-evaluate.</summary>
    private static bool BeValidPolygon(WithinRequest request, double[][][]? _) =>
        PolygonFactory.Create(request.Geometry!).IsValid;
}

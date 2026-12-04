using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using PointsApp.Application.Domain;
using PointsApp.Application.Geo;

namespace PointsApp.Infrastructure.Persistence;

/// <summary>
/// Development demo data: 30 hand-picked points on land in Turkish cities, balanced across categories.
/// The 10k performance data set lives in db/seed-10k.sql and is never used for demos or screenshots.
/// </summary>
public sealed class DbSeeder(AppDbContext db, TimeProvider clock, ILogger<DbSeeder> logger)
{
    private static readonly (string Name, string Code, PointCategory Category, double Lon, double Lat, string? Description)[] Seed =
    [
        ("İstanbul Hadımköy Depo", "D-001", PointCategory.Depo, 28.6380, 41.0960, "Marmara bölge ana deposu"),
        ("Ankara Sincan Depo", "D-002", PointCategory.Depo, 32.5770, 39.9690, "İç Anadolu dağıtım merkezi"),
        ("İzmir Kemalpaşa Depo", "D-003", PointCategory.Depo, 27.4170, 38.4260, "Ege bölge deposu"),
        ("Bursa Nilüfer Depo", "D-004", PointCategory.Depo, 28.9640, 40.2130, null),
        ("Konya Selçuklu Depo", "D-005", PointCategory.Depo, 32.4880, 37.9450, null),
        ("Gaziantep Başpınar Depo", "D-006", PointCategory.Depo, 37.3250, 37.1500, "Güneydoğu aktarma deposu"),
        ("Kayseri Melikgazi Depo", "D-007", PointCategory.Depo, 35.4870, 38.7310, null),
        ("Erzurum Palandöken Depo", "D-008", PointCategory.Depo, 41.2700, 39.8750, "Doğu Anadolu deposu"),

        ("Antalya Muratpaşa Bayi", "B-001", PointCategory.Bayi, 30.7130, 36.8870, null),
        ("Adana Seyhan Bayi", "B-002", PointCategory.Bayi, 35.3210, 36.9910, null),
        ("Trabzon Ortahisar Bayi", "B-003", PointCategory.Bayi, 39.7170, 41.0050, "Karadeniz bayisi"),
        ("Samsun İlkadım Bayi", "B-004", PointCategory.Bayi, 36.3310, 41.2870, null),
        ("Eskişehir Tepebaşı Bayi", "B-005", PointCategory.Bayi, 30.5160, 39.7770, null),
        ("Diyarbakır Bağlar Bayi", "B-006", PointCategory.Bayi, 40.2000, 37.9140, null),
        ("Denizli Merkezefendi Bayi", "B-007", PointCategory.Bayi, 29.0860, 37.7760, null),
        ("Mersin Yenişehir Bayi", "B-008", PointCategory.Bayi, 34.6100, 36.7900, null),

        ("Kadıköy Müşteri", "M-001", PointCategory.Musteri, 29.0260, 40.9900, null),
        ("Çankaya Müşteri", "M-002", PointCategory.Musteri, 32.8600, 39.9100, "Kurumsal müşteri"),
        ("Karşıyaka Müşteri", "M-003", PointCategory.Musteri, 27.1110, 38.4570, null),
        ("Adapazarı Müşteri", "M-004", PointCategory.Musteri, 30.4030, 40.7810, null),
        ("Battalgazi Müşteri", "M-005", PointCategory.Musteri, 38.3090, 38.3550, null),
        ("Van İpekyolu Müşteri", "M-006", PointCategory.Musteri, 43.3800, 38.5010, null),
        ("Edirne Merkez Müşteri", "M-007", PointCategory.Musteri, 26.5560, 41.6770, null),

        ("Levent Genel Müdürlük", "O-001", PointCategory.Ofis, 29.0110, 41.0820, "Genel müdürlük binası"),
        ("Kızılay Bölge Ofisi", "O-002", PointCategory.Ofis, 32.8540, 39.9200, null),
        ("Alsancak Bölge Ofisi", "O-003", PointCategory.Ofis, 27.1430, 38.4370, null),
        ("İzmit Ofis", "O-004", PointCategory.Ofis, 29.9190, 40.7660, null),
        ("Kars Merkez Ofis", "O-005", PointCategory.Ofis, 40.6010, 40.6080, null),
        ("Şanlıurfa Haliliye Ofis", "O-006", PointCategory.Ofis, 38.7930, 37.1590, null),
        ("Bodrum Ofis", "O-007", PointCategory.Ofis, 27.4290, 37.0380, null),
    ];

    public async Task SeedAsync(CancellationToken ct = default)
    {
        if (await db.Points.AnyAsync(ct))
            return;

        var now = clock.GetUtcNow();
        // Spread creation times so the default "newest first" table order is meaningful.
        var points = Seed.Select((s, i) => MapPoint.Create(
            s.Name, s.Code, s.Description, s.Category, Wgs84.Point(s.Lon, s.Lat), now.AddHours(-(Seed.Length - i))));

        db.Points.AddRange(points);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Seeded {Count} demo points", Seed.Length);
    }
}

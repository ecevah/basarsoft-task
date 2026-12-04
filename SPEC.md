# SPEC — Başarsoft Aday Ödevi: OpenLayers CBS Web Harita Uygulaması

> Bu dosya projenin **tek doğruluk kaynağıdır**. Kod bu dokümana uyar; doküman koda değil.
> Teslim: **6 Aralık 2026 23:59** — iç hedef **Pazar 22:00**.

---

## 0. Öncelik etiketleri

- **[MUST]** Ödevde zorunlu. Eksikse ödev eksik sayılır.
- **[SHOULD]** Ödevde yazmıyor ama değerlendirici bekler (CBS ekibi refleksi).
- **[COULD]** Ödevdeki opsiyonel liste. Sadece MUST + SHOULD bittikten sonra.

### 0.1 Revizyon kaydı

| # | Konu | Karar |
|---|---|---|
| R1 | .NET sürümü | .NET 10 LTS (EF Core 10, Npgsql 10, NTS). Swagger: `Swashbuckle.AspNetCore`. |
| R2 | Flutter | Kapsamdan çıkarıldı. `mobile/` yok. |
| R3 | PostGIS imajı | `imresamu/postgis:16-3.4` (amd64 + arm64). `postgis/postgis` arm64 yayınlamıyor; `platform:` sabitlenmez. |
| R4 | 10k seed + EXPLAIN | MUST. Seçici sorgularla `EXPLAIN ANALYZE` çıktıları README'ye girer. |
| R5 | 3857 saklama | `x3857`/`y3857` PostgreSQL **generated column** (`ST_Transform(location,3857)`). Tek kaynak `location`. C# `WebMercator` ile PostGIS sonucu 1 mm toleransla test edilir. |
| R6 | Poligon sınırı | `ST_Within` yerine `ST_Covers(@polygon, location)` — sınırdaki noktalar dahil. |
| R9 | PUT ile konum | PUT `lon`/`lat` da günceller. Duplicate-code ve near-duplicate kontrolleri kendi kaydını hariç tutar (`id <> @id`). |
| R11 | SRID | Tek `GeometryFactory(PrecisionModel, 4326)`; bütün NTS geometrileri bundan üretilir. |
| R12 | Seed ayrımı | Demo/ekran görüntüsü 30 gerçekçi nokta ile. 10k seed sadece performans ölçümü için. |

---

## 1. Teknoloji yığını

| Katman | Teknoloji | Not |
|---|---|---|
| Backend | ASP.NET Core 10 Web API (controllers) | .NET 10 LTS |
| ORM | EF Core 10 + Npgsql + NetTopologySuite | `geometry(Point,4326)` |
| DB | PostgreSQL 16 + PostGIS 3.4 (Docker, `imresamu/postgis`) | GIST index |
| Validasyon | FluentValidation | |
| Log | Serilog (console + request logging) | |
| Test | xUnit, WebApplicationFactory, Testcontainers.PostgreSql | |
| Frontend | React 18 + TypeScript + Vite | |
| Harita | OpenLayers 9+ (`ol`) | OSM base layer |
| UI | Mantine v7 (Modal, Table, Form, Notifications) | |
| Container | docker-compose: db + api + web (nginx) | `docker compose up --build` |

**Eklenmeyecekler (bilinçli):** Redux, TanStack Query, Turf.js, authentication. Gerekçeleri README'de.

---

## 2. Repo yapısı

```
basarsoft/
├── SPEC.md
├── README.md
├── docker-compose.yml
├── db/
│   ├── seed-10k.sql                  # performans senaryosu (R4)
│   └── explain/                      # EXPLAIN ANALYZE çıktıları
├── backend/
│   ├── PointsApp.sln
│   ├── PointsApp.Api/                # Controllers, ErrorHandling, Program.cs, Dockerfile
│   ├── PointsApp.Application/        # Domain, Geo, Points, Common
│   ├── PointsApp.Infrastructure/     # Persistence (DbContext, Migrations, Repository, Seeder), DI
│   └── PointsApp.Tests/              # Unit + Integration
└── frontend/                         # React + Vite + OpenLayers
```

Bağımlılık yönü: `Api → Application, Infrastructure` · `Infrastructure → Application` · `Application → (hiçbiri)`.

---

## 3. Veri modeli

### 3.1 Tablo `points`

| Kolon | Tip | Kısıt |
|---|---|---|
| id | uuid | PK |
| name | varchar(100) | NOT NULL |
| code | varchar(50) | NOT NULL, UNIQUE |
| description | varchar(500) | NULL |
| category | varchar(20) | NOT NULL (`Depo` / `Bayi` / `Musteri` / `Ofis`) |
| location | geometry(Point,4326) | NOT NULL — **tek doğruluk kaynağı** |
| x3857 | double precision | GENERATED ALWAYS AS (`ST_X(ST_Transform(location,3857))`) STORED |
| y3857 | double precision | GENERATED ALWAYS AS (`ST_Y(ST_Transform(location,3857))`) STORED |
| created_at | timestamptz | NOT NULL default now() |
| updated_at | timestamptz | NULL |

### 3.2 Index'ler

```sql
CREATE INDEX ix_points_location      ON points USING gist (location);              -- bbox, covers
CREATE INDEX ix_points_location_geog ON points USING gist ((location::geography)); -- buffer, yakınlık (metre)
CREATE UNIQUE INDEX ix_points_code   ON points (code);
CREATE INDEX ix_points_category      ON points (category);
```

`ix_points_location_geog` EF modelinde tanımlanamaz; migration'a `migrationBuilder.Sql(...)` ile eklenir. `location::geography` cast'i geometry index'ini kullanamaz; bu index olmazsa buffer sorgusu tüm tabloyu tarar. Sorgular index ifadesiyle **birebir aynı** yazılır (`location::geography`).

### 3.3 Koordinat kuralları

1. Client'tan **sadece** `lon` ve `lat` (EPSG:4326) alınır.
2. 3857 değerleri DB tarafından generated column olarak hesaplanır. Client'ın gönderdiği 3857 değerine güvenilmez, alınmaz.
3. Geçerli aralık: `lon ∈ [-180, 180]`, `lat ∈ [-85.05112878, 85.05112878]` (Web Mercator sınırı).
4. Dönüşüm formülü (R = 6378137), `WebMercator` sınıfında:
   - `x = R · λ`, `y = R · ln(tan(π/4 + φ/2))`
   - ters: `λ = x / R`, `φ = 2·atan(e^(y/R)) − π/2`
5. Frontend görüntüleme için `ol/proj` kullanır. C# formülü ile PostGIS sonucu 1 mm toleransla aynı çıkmalıdır (integration testi).

### 3.4 Seed

- **[MUST]** `DbSeeder`: Development ortamında tablo boşsa ~30 gerçekçi nokta (seçme şehirler, 4 kategori dengeli).
- **[MUST]** `db/seed-10k.sql`: TR bbox (lon 26–45, lat 36–42) içinde `generate_series` ile 10.000 nokta. Sadece performans ölçümü için (R12).

---

## 4. API sözleşmesi

Base path `/api`. JSON camelCase. Tarihler ISO-8601 UTC. Bütün hatalar **RFC 7807 ProblemDetails**.

### 4.1 Tipler

```ts
type Category = 'Depo' | 'Bayi' | 'Musteri' | 'Ofis';

interface PointDto {
  id: string; name: string; code: string; description: string | null; category: Category;
  lon: number; lat: number;        // EPSG:4326
  x3857: number; y3857: number;    // EPSG:3857
  createdAt: string; updatedAt: string | null;
}

interface CreatePointRequest { name: string; code: string; description?: string | null; category: Category; lon: number; lat: number; }
interface UpdatePointRequest { name: string; code: string; description?: string | null; category: Category; lon: number; lat: number; }
interface PagedResult<T> { items: T[]; total: number; page: number; pageSize: number; }
```

### 4.2 Endpoint'ler

| # | Method | Path | Amaç | Başarılı | Hatalar |
|---|---|---|---|---|---|
| 1 | GET | `/api/points` | Tablo: filtre + sıralama + sayfalama | 200 `PagedResult<PointDto>` | 400 |
| 2 | GET | `/api/points/{id}` | Tek kayıt | 200 | 404 |
| 3 | POST | `/api/points?force=false` | Ekle | 201 + `Location` | 400, 409 `near-duplicate`, 409 `duplicate-code` |
| 4 | PUT | `/api/points/{id}?force=false` | Güncelle (konum dahil) | 200 | 400, 404, 409 `near-duplicate`, 409 `duplicate-code` |
| 5 | DELETE | `/api/points/{id}` | Sil | 204 | 404 |
| 6 | GET | `/api/points/features?bbox=minLon,minLat,maxLon,maxLat` | Harita katmanı (GeoJSON) | 200 FeatureCollection | 400 |
| 7 | POST | `/api/spatial/buffer` | Buffer sorgusu | 200 `{ items }` | 400 |
| 8 | POST | `/api/spatial/within` | Dikdörtgen/poligon içi | 200 `{ items }` | 400 |
| 9 | GET | `/api/points/export?format=geojson\|csv&<filtreler>` | Dışa aktarma | 200 dosya | 400 |
| 10 | GET | `/api/meta/categories` | Kategori listesi | 200 | — |
| 11 | GET | `/api/health` | DB ping | 200 | 503 |

### 4.3 Endpoint ayrıntıları

**#1** — `name` (ILIKE), `code` (ILIKE), `category` (eşitlik), `sort` (`name|code|category|createdAt`, varsayılan `createdAt`), `dir` (`asc|desc`, varsayılan `desc`), `page` (≥1), `pageSize` (1–200, varsayılan 50). Bilinmeyen `sort` → 400 (whitelist).

**#3 POST** — sırayla:
1. Validasyon → 400 `ValidationProblemDetails`.
2. `code` varsa → 409 `https://points.local/problems/duplicate-code`.
3. `force=false` ve `DuplicateThresholdMeters` (10 m) içinde nokta varsa → 409 `https://points.local/problems/near-duplicate` + `nearest { id, name, code, distanceMeters }`.
4. `force=true` yakınlığı atlar; kod benzersizliği her zaman kontrol edilir.
5. Insert → 201 `PointDto` (3857 DB'den okunur).

**#4 PUT** — aynı kurallar; her iki kontrol de `id <> @id` ile kendi kaydını hariç tutar. Yakınlık kontrolü sadece konum değiştiyse çalışır.

**Yakınlık sorgusu:**
```sql
SELECT id, name, code,
       ST_Distance(location::geography, ST_SetSRID(ST_MakePoint(@lon, @lat), 4326)::geography) AS d
FROM points
WHERE ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint(@lon, @lat), 4326)::geography, @threshold)
ORDER BY d LIMIT 1;
```

**#6** — `bbox` 4326; yoksa tümü. `location && ST_MakeEnvelope(..., 4326)`. RFC 7946 FeatureCollection.

**#7** — `{ lon, lat, radiusMeters }`, `radiusMeters ∈ {500, 1000, 5000}`. `ST_DWithin(location::geography, center::geography, @r)`, mesafeye göre sıralı, `distanceMeters` eklenir.

**#8** — `{ geometry: Polygon }`. Validasyon: `type === "Polygon"`, halka kapalı, ≥4 pozisyon, ≤1000 vertex, NTS `IsValid`, SRID 4326. Sorgu: `ST_Covers(@polygon, location)`.

**#9** — #1 filtreleri, sayfalamasız. GeoJSON (`application/geo+json`) veya CSV (UTF-8 BOM, `;`, `id;name;code;category;lat;lon;x3857;y3857;createdAt`).

---

## 5. İş kuralları ve CBS doğruluğu

### 5.1 Validasyon

| Alan | Kural | Mesaj |
|---|---|---|
| name | trim sonrası 2–100, zorunlu | "Nokta adı 2–100 karakter olmalıdır." |
| code | 1–50, `^[A-Za-z0-9_-]+$`, zorunlu, benzersiz | "Kod sadece harf, rakam, - ve _ içerebilir." |
| description | ≤ 500 | "Açıklama en fazla 500 karakter olabilir." |
| category | enum | "Geçerli bir kategori seçiniz." |
| lon | [-180, 180] | |
| lat | [-85.0511, 85.0511] | |

### 5.2 Buffer neden geography?

EPSG:3857'de ölçek faktörü 1/cos(φ); Türkiye'de 1.24–1.35. 3857'de 500 birimlik daire İzmir'de ~390 m'dir. Mesafe/buffer her zaman `geography` üzerinden. Frontend: `Polygon.circular(...)` + transform. **YASAK:** `new Circle(center3857, radius)`.

### 5.3 Poligon kenarları — bilinen sınırlama
Poligon 3857'de çizilir, sorgu 4326'da çalışır; düz kenarlar birebir aynı değildir. Şehir ölçeğinde ihmal edilebilir.

### 5.4 Konum güncelleme
PUT konumu da günceller (R9). 3857 generated column ile otomatik güncellenir.

### 5.5 Türkçe arama
`ILIKE` Türkçe `İ/ı` eşleşmesini düzgün yapmayabilir; bilinen sınırlama.

### 5.6 GeoJSON (RFC 7946)
`[lon, lat]`; `crs` yazılmaz; `id` üst seviyede; ≤7 ondalık.

---

## 6. Hata yönetimi

- `GlobalExceptionHandler` (`IExceptionHandler`): FluentValidation → 400, NotFound → 404, Conflict → 409, bad request → 400, diğer → 500 (+`traceId`, genel mesaj).
- Serilog request logging; 400/409 Warning, 500 Error.
- Başlangıçta `MigrateAsync`, 5 deneme × 2 sn retry.
- Frontend: `ApiError`, ağ hatası bildirimi, alan hataları, near-duplicate onayı, ErrorBoundary.

---

## 7. Frontend tasarımı

- Toolbar: [Add Point] [Query Points] [Buffer ▾500|1000|5000] [Rectangle] [Polygon] [Export ▾] [Layers]; alt bar mouse + son tıklama (4326/3857).
- Map `useEffect` içinde bir kez kurulur, `setMap` ile state'e konur; cleanup `map.setTarget(undefined)`. Tool hook'ları cleanup'ta `removeInteraction` + `unByKey`.
- Katmanlar: OSM, il sınırları (geoBoundaries TUR ADM1), noktalar (bbox strategy + Cluster), sketch, highlight.
- Akışlar A0–A9 (açılış, ekleme, sorgu tablosu, popup, buffer, dikdörtgen, poligon, tıklama koordinatı, export, katman paneli) — kabul kriterleri orijinal SPEC'teki gibi.

---

## 8. Performans

GIST (geometry + geography) index'leri; bbox strategy; sunucu tarafı sayfalama; cluster + stil cache. 10k seed + `ANALYZE` sonrası seçici sorgularda `EXPLAIN ANALYZE` README'de. Geniş bbox'ta seq scan beklenen davranıştır.

---

## 9. Test planı

| Test | Tür |
|---|---|
| `WebMercatorTests` | unit |
| `ValidatorTests` | unit |
| `GeoJsonWriterTests` | unit |
| near-duplicate / duplicate-code / update (self hariç) | integration |
| `Buffer_500_is_geodesic` (450 m var, 550 m yok) | integration |
| `Within_includes_boundary_point`, geçersiz/geçerli poligon | integration |
| `Mercator_matches_postgis` (1 mm) | integration |
| `Get_missing_returns_404_problem` | integration |

Testcontainers: `imresamu/postgis:16-3.4`.

---

## 10. Docker

`docker compose up --build` → `http://localhost:8080`. `db` healthcheck; `api` (sdk:10.0 → aspnet:10.0, `:5080`); `web` (node → nginx, `/api/` proxy + SPA fallback). Geliştirmede sadece `db` container'ı.

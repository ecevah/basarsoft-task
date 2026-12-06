# Başarsoft Aday Ödevi — OpenLayers CBS Web Harita Uygulaması

Türkiye üzerinde nokta verisi yöneten tek sayfalık bir CBS uygulaması: OSM altlığında noktalar eklenir,
sorgulanır, güncellenir, silinir; buffer, dikdörtgen ve poligon ile mekânsal seçim yapılır; sonuçlar GeoJSON/CSV
olarak dışa aktarılır. Backend ASP.NET Core 10 + PostgreSQL/PostGIS, frontend React 18 + OpenLayers 10.

## Ekran görüntüleri

![Genel görünüm: Türkiye, cluster'lar, lejant, altta fare ve son tıklama koordinatları](docs/screenshots/01-genel.webp)

| | |
|---|---|
| ![Nokta popup'ı: iki koordinat sistemi, açıklama, düzenle ve sil](docs/screenshots/02-nokta-popup.webp) | ![Nokta ekleme formu](docs/screenshots/03-nokta-ekle.webp) |
| Nokta popup'ı (4326 ve 3857) | Nokta ekleme |
| ![Noktaları sorgula tablosu](docs/screenshots/04-sorgu.webp) | ![5000 m tampon, merkez Kızılay Bölge Ofisi'ne yapışmış](docs/screenshots/05-buffer.webp) |
| Noktaları sorgula | Tampon (5000 m, merkez noktaya yapışık) |
| ![Marmara üzerinde poligon sorgusu](docs/screenshots/06-poligon.webp) | ![Ankara–İstanbul jeodezik uzunluk ölçümü](docs/screenshots/07-olcum.webp) |
| Poligon sorgusu | Jeodezik uzunluk ölçümü |
| ![Katmanlar paneli: il sınırları açık, altlık önizlemeleri](docs/screenshots/08-katmanlar.webp) | ![Telefonda tampon sonucu alt panelde](docs/screenshots/09-mobil.webp) |
| Katmanlar ve altlıklar | Telefon (390 px) |

## Hızlı başlangıç (Docker)

```bash
docker compose up --build
```

- Uygulama: http://localhost:8080
- API dokümantasyonu (Swagger): http://localhost:8080/swagger

İlk açılışta veritabanı migration'ları uygulanır ve tablo boşsa 30 demo noktası eklenir. Veriyi sıfırlamak için
`docker compose down -v`. Host portları doluysa: `WEB_PORT=8081 DB_PORT=5434 docker compose up --build`.

## Geliştirme ortamı

Gereksinimler: .NET 10 SDK, Node.js 20.19+ (22.12+ veya 24 önerilir), Docker.

```bash
docker compose up -d db
```

```bash
dotnet run --project backend/PointsApp.Api
```

```bash
cd frontend && npm ci && npm run dev
```

| Servis | Adres |
|---|---|
| Frontend (Vite) | http://localhost:5173 (`/api` isteklerini API'ye yönlendirir, CORS gerekmez) |
| API | http://localhost:5080, Swagger: http://localhost:5080/swagger |
| PostgreSQL/PostGIS | `localhost:5433` (5432'deki yerel bir Postgres ile çakışmasın diye) |

Development ortamında API, migration'ları uygular ve 30 demo noktasını ekler (`Points:SeedDemoData`).

## Ödev gereksinimleri

Ödev PDF'indeki maddelerin nasıl karşılandığı. "Elle" yazan satırlar tarayıcıda doğrulandı.

| # | Gereksinim | Nasıl karşılandı | Doğrulama |
|---|---|---|---|
| 1 | Harita açılması | Tek sayfa; üstte toolbar, altında OpenLayers 10 haritası, OSM altlığı, açılışta Türkiye görünümü; alt çubukta fare konumu 4326 ve 3857 olarak | Elle |
| 2 | Nokta ekleme | "Add Point" (title: Nokta ekle) → haritaya tıklama → modal (ad, kod, açıklama, kategori); kayıtta id, 4326 `location`, 3857 generated kolonlar, `created_at`; 10 m içinde nokta varsa uyarı ve onayla ekleme | Integration (ekleme, 409 → `force`), elle |
| 3 | Listeleme / sorgulama | "Query Points" (title: Noktaları sorgula) modal'ı: ad, numara, kategori, enlem, boylam, tarih kolonları; ad/kategori/numara filtresi, sıralama ve sayfalama sunucuda; satıra tıklayınca harita oraya gider ve nokta vurgulanır | Integration (filtre, sıralama, sayfalama, Türkçe arama), elle |
| 4 | Haritada gösterim | Açılışta bbox ile tüm noktalar; kategoriye göre renk; cluster, zoom 17'de tamamen çözülür; cluster'a tıklayınca yakınlaşır | Integration (bbox GeoJSON), elle |
| 5 | Güncelleme ve silme | Noktaya tıklayınca popup; düzenleme (konum dahil) ve onaylı silme | Integration (güncelleme 3 senaryo, silme), elle |
| 6 | Mekânsal sorgu | A: 500/1000/5000 m jeodezik buffer, mesafeye göre sıralı liste; B: dikdörtgen; C: serbest poligon (Backspace ile son köşe geri alınır); bulunanlar listelenir ve vurgulanır | Integration (jeodezik buffer, sıralama, sınırdaki noktalar, geçersiz poligon), elle |
| 7 | Koordinat sistemi | Tıklanan nokta 4326 ve 3857 olarak gösterilir; iki sistem de saklanır (3857 veritabanında türetilir) | Unit (`WebMercator`), integration (C# ↔ PostGIS ≤ 1 mm) |
| 8 | Dışa aktarma | Tablodaki filtrelerle GeoJSON (RFC 7946) ve CSV; mekânsal sonuç panelinden seçili noktaların GeoJSON'u | Unit (GeoJSON/CSV yazıcı), integration (3 export testi) |
| 9 | Katman yönetimi | OSM altlığı (ve üç alternatif + "Altlık yok"), nokta katmanı, Türkiye il sınırları (geoBoundaries); haritanın sağ altındaki "Katmanlar" (Layers) ile açma/kapama | Elle |
| 10 | Teknik beklentiler | Katmanlı backend, RFC 7807 hata yanıtları, istemci ve sunucuda aynı form kuralları, README | 99 backend + 6 frontend test, `npm run build` + `npm run lint` uyarısız |

Ayrıntılı eşleme (alt madde → endpoint, dosya, test): [docs/requirements-map.md](docs/requirements-map.md)

**Opsiyonel geliştirmeler:**

| Madde | Durum | Not |
|---|---|---|
| WKT / GeoJSON import | Yapılmadı | Süre zorunlu maddelere ve PostGIS kanıtlarına ayrıldı |
| Docker container | Yapıldı | db + api + web (nginx), `docker compose up --build` |
| Ölçüm aracı | Yapıldı | "Ölçüm ▾" → Uzunluk / Alan; `ol/sphere` ile jeodezik uzunluk ve alan, etiket şeklin üstünde |
| Undo / Redo | Undo yapıldı | Poligon ve ölçüm çiziminde Backspace son köşeyi geri alır; redo yok |
| Sunucu tarafında bbox filtreli sorgu | Yapıldı | `GET /api/points/features?bbox=`, GIST index |
| 10 000+ kayıt performans yaklaşımı | Yapıldı | GIST index'ler, cluster, bbox stratejisi; EXPLAIN ve ölçümler aşağıda |
| Basit authentication | Yapılmadı | Ödevin kapsamında değil (Bilinçli tercihler) |
| Loglama | Yapıldı | Serilog, istek başına tek satır; 4xx Warning, 5xx Error |
| Unit / integration test | Yapıldı | 99 backend testi (integration'lar gerçek PostGIS ile, Testcontainers) + 6 frontend testi (Vitest) |

## Mimari

```
backend/
  PointsApp.Api/             controller'lar, ProblemDetails hata yönetimi, Serilog, Swagger
  PointsApp.Application/     domain (MapPoint), validasyon (FluentValidation), PointService, GeoJSON/CSV yazıcılar,
                             koordinat dönüşümü (WebMercator), tek GeometryFactory (SRID 4326)
  PointsApp.Infrastructure/  EF Core + Npgsql/NetTopologySuite, migration, PostGIS sorguları, seed
  PointsApp.Tests/           unit testler + Testcontainers ile gerçek PostGIS üzerinde integration testler
frontend/src/
  api/          fetch sarmalayıcı (ProblemDetails → ApiError), points / spatial istemcileri
  map/          harita kurulumu, katmanlar, altlıklar, stiller, MapContext, highlight/sketch hook'ları
  tools/        araç durumu ve araç hook'ları (Add Point, buffer imleci, dikdörtgen/poligon çizimi, ölçüm)
  components/   toolbar, form modal'ı, popup, sorgu tablosu, sonuç paneli, katman paneli, ErrorBoundary
db/             10k performans seed'i, EXPLAIN betikleri ve çıktıları, performans ölçümü
```

Bağımlılık yönü `Api → Application ← Infrastructure`: Application, veritabanını `IPointRepository` arayüzü
üzerinden görür; PostGIS'e özgü SQL yalnızca Infrastructure'dadır.

## Teknolojiler

| Teknoloji | Sürüm | Neden seçildi |
|---|---|---|
| .NET / ASP.NET Core | 10.0 (LTS) | Güncel LTS sürüm; controller'lar, ProblemDetails ve DI çerçevenin içinde geliyor. |
| EF Core | 10.0.15 | Şema ve migration'lar kodla birlikte sürümleniyor; basit CRUD ve filtreler LINQ ile tip güvenli yazılıyor. |
| Npgsql EF Core provider + NetTopologySuite | 10.0.4 (NTS 2.6.0) | PostGIS `geometry` kolonunu NTS `Point`/`Polygon` olarak eşliyor; `ST_DWithin`, `ST_Covers`, `&&` LINQ'ten ya da parametreli SQL'den çağrılıyor. |
| EFCore.NamingConventions | 10.0.1 | Tablo, kolon ve index adlarını snake_case üretiyor; SQL'de ve `psql`'de tırnak gerekmiyor. |
| FluentValidation | 12.2.0 | Kurallar ve Türkçe mesajlar tek yerde; birim testi kolay ve 400 yanıtında alan bazlı hataya dönüşüyor. |
| Serilog.AspNetCore | 10.0.0 | Her isteğe tek satır log (süre, durum kodu); 4xx Warning, 5xx Error seviyesinde. |
| Swashbuckle.AspNetCore | 11.0.1 | .NET 10 şablonu Swagger UI içermiyor; `/swagger` ile API elle denenebiliyor. |
| PostgreSQL + PostGIS | 16.4 + 3.4.3 (`imresamu/postgis:16-3.4`) | Mekânsal index (GIST), geography ile metre cinsinden mesafe, `ST_Transform`. İmaj amd64 ve arm64 için yayınlandığından Apple Silicon'da emülasyonsuz çalışıyor. |
| React | 18.3.1 | Bileşen yapısı ve hook'lar; harita yaşam döngüsü effect/cleanup ile yönetiliyor. |
| OpenLayers | 10.11.0 | Ödevin istediği kütüphane; cluster, `Draw`/`createBox`, `MousePosition`, `Overlay`, `ol/proj` dönüşümleri hazır geliyor. |
| Mantine (core, form, hooks, modals, notifications) | 7.17.8 | Modal, tablo, form, bildirim ve onay pencereleri için hazır, erişilebilir bileşenler; ayrı bir CSS framework'üne gerek bırakmıyor. |
| Plus Jakarta Sans (`@fontsource-variable`) | 5.3.0 | Arayüz yazı tipi. Pakete gömülü (self-hosted): font CDN'i gerekmez, Docker build'i çevrimdışı çalışır; latin-ext alt kümesi Türkçe karakterleri kapsar. |
| Tabler Icons (`@tabler/icons-react`) | 3.55.0 | Araç çubuğu ve düğme ikonları; yalnızca kullanılan ikonlar bundle'a girer. |
| TypeScript | 7.0.2 | API tipleri (`PointDto`, `ProblemDetails`) frontend'de derleme zamanında kontrol ediliyor. |
| Vite | 8.4.1 | Hızlı geliştirme sunucusu ve `/api` proxy'si (CORS gerekmiyor); production build'de React/OL/Mantine ayrı chunk'lara bölünüyor. |
| oxlint | 1.96.0 | Hızlı lint; `npm run lint`. |
| nginx | 1.27 (alpine) | Production'da statik dosyaları sunuyor; `/api` ve `/swagger`'ı API container'ına aktarıyor; gzip, `/assets` için uzun cache, SPA fallback. |
| Docker / Docker Compose | — | `docker compose up --build` ile db + api + web tek komutla ayağa kalkıyor. |
| xUnit + Microsoft.AspNetCore.Mvc.Testing | 2.9.3 + 10.0.15 | API, gerçek HTTP pipeline'ı ile bellekte ayağa kaldırılıp test ediliyor. |
| Testcontainers.PostgreSql | 4.17.0 | Integration testler gerçek bir PostGIS container'ında koşuyor; mekânsal SQL mock'lanmıyor. |

## API

| Method | Yol | Amaç |
|---|---|---|
| GET | `/api/points?name=&code=&category=&sort=&dir=&page=&pageSize=` | Tablo: filtre, sıralama, sayfalama (sunucu tarafında) |
| GET | `/api/points/{id}` | Tek kayıt |
| POST | `/api/points?force=false` | Ekle; 10 m içinde nokta varsa 409 `near-duplicate`, `force=true` ile yine de eklenir |
| PUT | `/api/points/{id}?force=false` | Güncelle (konum dahil) |
| DELETE | `/api/points/{id}` | Sil |
| GET | `/api/points/features?bbox=minLon,minLat,maxLon,maxLat` | Harita katmanı, RFC 7946 FeatureCollection |
| POST | `/api/spatial/buffer` | `{ lon, lat, radiusMeters }` (500/1000/5000), en yakından sıralı, `distanceMeters` ile |
| POST | `/api/spatial/within` | `{ geometry: Polygon }` (GeoJSON, EPSG:4326), sınırdaki noktalar dahil |
| GET | `/api/points/export?format=geojson\|csv&<tablo filtreleri>` | Dışa aktarma (CSV: UTF-8 BOM, `;` ayraç) |
| POST | `/api/points/export` | `{ ids: [...] }` ile seçili noktaların GeoJSON'u (mekânsal sonuç paneli); en fazla 10 000 id, fazlası 400 |
| GET | `/api/meta/categories` | Kategori listesi |
| GET | `/api/health` | Veritabanı kontrolü (ASP.NET Core health check, `AddDbContextCheck<AppDbContext>`): 200 `Healthy` / 503 `Unhealthy` |

Her hata RFC 7807 ProblemDetails olarak döner (`type`, `title`, `detail`, `traceId`; 400'de alan bazında
`errors`). Kod çakışması 409 `duplicate-code`, yakın nokta 409 `near-duplicate` (en yakın kayıt `nearest` alanında).
Frontend bu yapıyı okuyarak alan hatalarını form alanlarının altında, yakın nokta uyarısını onay penceresinde gösterir.

## CBS kararları

- **Koordinatlar:** Kaynak veri `location geometry(Point, 4326)`'dır. PDF iki koordinat sisteminin de
  saklanmasını istediği için `x3857`/`y3857` kolonları var; ama bunlar PostgreSQL **generated column**'dur
  (`ST_X(ST_Transform(location, 3857))`). Değeri veritabanı türetir, uygulama yazamaz; iki sistemin birbirinden
  kopması mümkün değildir. C# tarafındaki `WebMercator` dönüşümü, bir integration testinde PostGIS'in hesabıyla
  1 mm toleransla karşılaştırılır.
- **Mesafe her zaman geography ile:** EPSG:3857'de ölçek 1/cos(enlem)'dir; Türkiye'de 1,24–1,35. 3857'de
  "500 birim" çizilen bir daire İzmir'de yaklaşık 390 m'dir. Buffer ve yakınlık kontrolü bu yüzden
  `ST_DWithin(location::geography, …)` ile metre cinsinden yapılır. Haritadaki daire de aynı şekilde jeodezik
  çizilir (`Polygon.circular` → 3857'ye dönüşüm); `new Circle(merkez3857, yarıçap)` kullanılmaz.
- **Poligon içi `ST_Covers`:** `ST_Within` sınırın tam üstündeki noktayı dışarıda sayar. Kullanıcı
  açısından kenara denk gelen nokta seçilmiş olmalıdır; `ST_Covers(@polygon, location)` sınırı dahil eder ve aynı
  GIST index'i kullanır. Bir integration testi köşedeki ve kenardaki noktaların bulunduğunu doğrular.
- **Poligon kenarları sıklaştırılır:** Kullanıcı kenarları EPSG:3857'de düz çizer, PostGIS ise 4326 geometrisinde
  kenarı enlem/boylam düzleminde düz kabul eder. Enlem Mercator y'sine doğrusal bağlı olmadığından yalnızca köşeleri
  dönüştürmek eğik kenarları büker: 26°D 36°K → 45°D 42°K kenarının ortasında sapma ~7 km'dir ve ekranda poligonun
  içinde görünen nokta dışarıda sayılır. İstemci eğik kenarlara 3857'de her 0,1° enlemde bir ara köşe ekleyip sonra
  dönüştürür (kalan sapma ~2 m; köşe sayısı API sınırı olan 1000'in altında tutulur). Yatay ve dikey kenarlar iki
  sistemde de düz olduğundan dikdörtgen 5 köşe olarak gider (`toGeoJsonPolygon`).
- **Geçersiz poligon:** Kendini kesen poligon (NTS `IsValid`) 400 ile reddedilir; arayüz "Geçersiz poligon
  (kenarlar kesişiyor)." bildirimi gösterir. Doğrulama tek yerde, sunucudadır.
- **Konum güncelleme:** PUT konumu da günceller (PDF "kayıt bilgileri güncellenebilmeli" diyor, konumu hariç
  tutmuyor). Kod ve yakınlık kontrolleri kaydın kendisini hariç tutar; yoksa kodunu değiştirmeden kaydeden
  kullanıcı kendi koduyla çakışırdı. 3857 kolonları generated column olduğu için kendiliğinden güncellenir.
- **Tek GeometryFactory (SRID 4326):** NetTopologySuite'te varsayılan SRID 0'dır ve SRID'i 0 olan bir geometri
  PostGIS'te "mixed SRID" hatası verir. Bütün geometriler (nokta, buffer merkezi, poligon) tek bir SRID 4326
  fabrikasından üretilir; bunu da bir integration testi kontrol eder.
- **Türkçe arama:** Ad/kod aramasında kolon ve terim `lower(translate(x, 'İIı', 'iii'))` ile normalize edilir; "kizilay", "KIZILAY", "kızılay" aynı kaydı bulur.
  `LIKE '%…%'` B-tree index kullanamaz; veri büyürse çözüm `pg_trgm` + aynı ifade üzerinde GIN trigram index'tir,
  10 bin kayıtta gereksiz (liste sorgusu 12 ms altında).
- **GeoJSON (RFC 7946):** `[boylam, enlem]` sırası, `crs` yazılmaz, `id` feature'ın üst seviyesindedir, en fazla
  7 ondalık. Export dosyası geojson.io gibi araçlarda doğrudan açılır.

## React yaşam döngüsü

Harita `MapView`'in `useEffect`'i içinde bir kez kurulur ve `setState` ile context'e konur; ref yalnızca imperatif
erişim içindir. Ref'e konsaydı değişimi render tetiklemezdi ve `useEffect(…, [map])` bekleyen araç hook'ları ilk
render'da `null` görüp bir daha çalışmazdı. Effect'in cleanup'ı `map.setTarget(undefined)` ve `map.dispose()`
çağırır: StrictMode development'ta effect'i mount → unmount → mount sırasıyla iki kez çalıştırır, cleanup olmasa aynı
div'e iki harita bağlanırdı. Her araç hook'u eklediğini kendi cleanup'ında geri alır (`removeInteraction`,
`unByKey`, keydown dinleyicisi, imleç sınıfı). Haritadaki tek `singleclick` dinleyicisi aktif araca göre dağıtım
yapar. Araçlar arasında (ölçüm araçları dahil) 50 kez geçiş yapıldıktan sonra etkileşim (9), katman (5) ve dinleyici (12)
sayılarının değişmediği tarayıcıda doğrulandı.

## Arayüz davranış notları

- **Mekânsal sorgu sonuçları "Temizle"ye kadar kalır.** Buffer, dikdörtgen veya poligon sorgusunun sonuç paneli,
  çizilen şekil ve vurgulanan noktalar araç değiştirildiğinde ya da Esc'e basıldığında silinmez; panel
  "Temizle" (veya ✕) ile kapanır. Yeni bir mekânsal sorgu öncekinin yerini alır. Böylece kullanıcı sonuçlara
  bakarken haritada gezinebilir veya bir noktanın popup'ını açabilir. Paneldeki "GeoJSON indir" yalnızca o
  sonuçtaki noktaları id listesiyle (`POST /api/points/export`) dışa aktarır.
- **Buffer merkezi noktaya yapışır.** Buffer aracıyla tıklanan pikselin ~6 px yakınında tek bir nokta (tek elemanlı
  cluster dahil) varsa merkez o noktanın koordinatı olur ve panel başlığında noktanın adı görünür; yoksa tıklanan
  yer merkez alınır.
- **"Son tıklama" her tıklamada güncellenir:** araç aktif değilken bir noktaya ya da cluster'a tıklamak da dahil.
- **Koordinat satırının yüksekliği içeriğe göre değişmez.** Harita ekranın geri kalanını kapladığı için satır ilk
  koordinat yazıldığında uzasaydı harita dokunma ile tıklama olayı arasında küçülür, OpenLayers tıklamayı parmağın
  ~20 px uzağına koyardı (telefonda tampon merkezi noktaya yapışmıyordu). Değer her zaman en uzun hâlinin (66
  karakter) genişliğini ayırır; telefonda iki sistem iki ayrı satırdadır.
- **Ölçüm aracı jeodeziktir.** "Ölçüm ▾" → Uzunluk (çizgi) veya Alan (poligon): köşelere tıklanır, çift
  tıklayarak bitirilir; Backspace son köşeyi geri alır, Esc araçtan çıkar. Değer `ol/sphere`'in `getLength` /
  `getArea` fonksiyonlarıyla küre üzerinde hesaplanır; EPSG:3857'deki düzlemsel ölçü Türkiye'de uzunluğu ~%30,
  alanı ~%65 büyük gösterirdi (Ankara–İstanbul: 351 km yerine 462 km). Etiket çizginin son köşesinde, poligonun
  içinde durur; ölçüm bir sonrakine başlanana ya da araçtan çıkılana kadar kalır. Ölçüm sunucuya gitmez.
  `ol/sphere` küre üzerinde ölçer; PostGIS geography elipsoid kullanır, aradaki fark binde birkaç düzeyindedir
  (Ankara–İstanbul: küre 351,14 km, elipsoid `ST_Distance(geography)` 351,87 km, fark binde 2).
- **Düzen ödevdeki gibi: üstte araç çubuğu, altında harita.** Araç çubuğu ve harita ayrı birer karttır; haritaya
  ait her şey (zoom, katmanlar, lejant, ölçek, atıf, sonuç paneli, araç ipucu) harita kartının içinde durur.
- **Ödevin adını verdiği iki düğme ödevdeki gibi yazılır.** "Add Point" ve "Query Points" ödev metninde tırnak
  içinde geçtiği için görünür metinleri İngilizcedir; Türkçe karşılıkları `aria-label`'da ve üzerine gelince çıkan
  başlıktadır, ör. "Add Point (Nokta ekle)". Diğer düğmeler Türkçedir ("Tampon", "Dikdörtgen", "Poligon", "Ölçüm",
  "Dışa aktar", "Katmanlar"); onların başlığı da ödevdeki adı içerir, ör. "Tampon (Buffer)". Araç çubuğu her genişlikte tek satırdır: ~1344 px altında
  Dışa aktar, ~1072 px altında bütün düğmeler yalnızca ikon olur. Dolu düğmelerde beyaz metin kontrastı 5,0:1,
  soluk metinde 5,4:1 (WCAG AA).
- **Katmanlar ve altlık haritanın sağ altındaki "Katmanlar" düğmesinden seçilir.** Düğme zoom düğmeleriyle aynı
  görünümdedir; açılan panelde katman kutuları ve her altlık için küçük bir önizleme karesi vardır, adı üzerine
  gelince görünür (dokunmatik ekranda seçilinin adı altta yazar). Önizlemeler her servisin gerçek bir karosudur (z6, İç
  Anadolu), haritayla aynı sunucudan gelir; lisansları dağıtımı kapsamadığı için repoya kopyalanmadı. Varsayılan
  OpenStreetMap; ayrıca Esri uydu görüntüsü, OSM Humanitarian (HOT), OpenTopoMap ve "Altlık yok". Haritada tek bir altlık katmanı vardır, seçimde yalnızca kaynağı değişir
  (katman ve etkileşim sayısı sabit kalır); her kaynak bir kez oluşturulur, geri dönüşte karolar yeniden inmez.
  Seçim tarayıcıda (`localStorage`) hatırlanır; okunamazsa (ör. Safari gizli mod) sessizce OSM açılır. Atıf metni
  her altlıkta haritanın sağ altında açık durur (`attributionsCollapsible: false`; OpenLayers OSM dışındaki
  kaynaklarda atfı varsayılan olarak "i" düğmesinin arkasına gizler). Kaynaklar ve lisansları: [Altlıklar](#altlıklar).
- **Vurgu statik bir halkadır.** Bulunan noktalar kırmızı bir halkayla işaretlenir; nabız (pulse) animasyonu bilinçli
  olarak eklenmedi.

## Veri modeli

Tek tablo, `points` (`\d points` çıktısıyla karşılaştırıldı):

| Kolon | Tip | Kısıt / varsayılan |
|---|---|---|
| `id` | `uuid` | PRIMARY KEY (`pk_points`); uygulama üretir |
| `name` | `varchar(100)` | NOT NULL |
| `code` | `varchar(50)` | NOT NULL, büyük/küçük harfe duyarsız UNIQUE (`ix_points_code`, `lower(code)`) |
| `description` | `varchar(500)` | NULL olabilir |
| `category` | `varchar(20)` | NOT NULL; enum adı metin olarak (`Ofis`, `Depo`, `Bayi`, `Musteri`) |
| `location` | `geometry(Point,4326)` | NOT NULL; kaynak koordinat (boylam, enlem) |
| `x3857` | `double precision` | NOT NULL, `GENERATED ALWAYS AS (ST_X(ST_Transform(location, 3857))) STORED` |
| `y3857` | `double precision` | NOT NULL, `GENERATED ALWAYS AS (ST_Y(ST_Transform(location, 3857))) STORED` |
| `created_at` | `timestamptz` | NOT NULL, varsayılan `now()` |
| `updated_at` | `timestamptz` | NULL olabilir; güncellemede dolar |

Index'ler ve hangi sorgu için oldukları:

| Index | Tür | Kullanan sorgu |
|---|---|---|
| `ix_points_location` | GIST, `location` | Harita katmanının bbox sorgusu (`location && ST_MakeEnvelope(…)`) ve poligon/dikdörtgen seçimi (`ST_Covers(@polygon, location)`) |
| `ix_points_location_geog` | GIST, `(location::geography)` ifadesi | Metre cinsinden mesafe: buffer (`ST_DWithin(location::geography, …)`) ve eklemede/güncellemede 10 m yakınlık kontrolü |
| `ix_points_code` | B-tree, UNIQUE, ifade: `lower(code)` | Kod tekilliğini büyük/küçük harften bağımsız olarak veritabanı düzeyinde garanti eder ("ABC-1" varken "abc-1" eklenemez); kod çakışması kontrolü (`lower(code) = lower(@code) AND id <> @id`) bu index'ten okunur. EF ifade index'ini modelleyemediği için `CaseInsensitiveCodeIndex` migration'ında SQL ile oluşturulur |
| `ix_points_category` | B-tree | Tablodaki kategori filtresi (`category = @category`) |

`pk_points` tek kayıt okuma/güncelleme/silme ve id listesiyle export (`id = ANY(@ids)`) içindir. Ad ve kod araması
`lower(translate(…)) LIKE '%…%'` biçiminde olduğu için bu index'leri kullanamaz; 10 bin satırda liste sorgusu
12 ms altında kaldığından (Performans bölümü) trigram index eklenmedi. `x3857`/`y3857` index'lenmez: sorgular
4326 `location` üzerinden çalışır, bu kolonlar yalnızca okunur.

## Mekânsal indeksler ve EXPLAIN (10 030 nokta)

`points` tablosunda iki GIST index vardır: `ix_points_location` (geometry, 4326) bbox ve poligon sorgularında,
`ix_points_location_geog` (`(location::geography)` ifadesi üzerinde) metre cinsinden mesafe sorgularında kullanılır.

**Neden `::geography` expression index:** Buffer ve yakınlık kontrolü metre cinsinden çalıştığı için sorgu
`ST_DWithin(location::geography, …)` ile yazılır. Geometry üzerindeki GIST index bu cast edilmiş ifadeye
uygulanamaz; tek başına kalsa planner tabloyu baştan sona tarardı. Bu yüzden aynı ifade üzerine ayrı bir expression
index tanımlandı ve sorgular bu ifadeyle aynı yazıldı; aşağıdaki planlar index'in kullanıldığını gösteriyor.

Ölçüm `db/seed-10k.sql` (10 000 rastgele nokta) + `ANALYZE points;` sonrasında, uygulamanın sorgularıyla aynı
ifadelerle yapıldı (`db/explain.sql`). Tam çıktı: [`db/explain/explain-10k.txt`](db/explain/explain-10k.txt).

| Sorgu (endpoint) | Plan | Çalışma süresi |
|---|---|---:|
| Küçük bbox, İzmir ~zoom 12 (`GET /api/points/features`) | Bitmap Index Scan on `ix_points_location` | 0,12 ms |
| 5000 m buffer (`POST /api/spatial/buffer`) | Index Scan using `ix_points_location_geog` | 7,0 ms |
| 10 m yakınlık kontrolü (`POST /api/points`) | Index Scan using `ix_points_location_geog` | 0,06 ms |
| Küçük poligon, `ST_Covers` (`POST /api/spatial/within`) | Bitmap Index Scan on `ix_points_location` | 0,11 ms |
| Tüm Türkiye bbox | Seq Scan | 2,3 ms |

Seçici sorgularda planner index'i kullanıyor (Bitmap Index Scan de index kullanımıdır). Tüm Türkiye bbox'ı
tablonun neredeyse tamamını döndürdüğü için orada sequential scan beklenen ve doğru plandır; index üzerinden
gitmek daha pahalı olurdu.

**Index'i devre dışı bırakan yazımlar** ([`db/explain/index-pitfalls-10k.txt`](db/explain/index-pitfalls-10k.txt),
`db/explain-pitfalls.sql`), aynı 5000 m buffer sorgusuyla:

| Yazım | Plan | Süre |
|---|---|---:|
| `geography(location)`: parse edildikten sonra `location::geography` ile aynı ifade | Index Scan (`ix_points_location_geog`) | 5,6 ms |
| `ST_Distance(location::geography, …) < 5000`: index'i kullanabilen bir koşul değil | Seq Scan | 41,2 ms |
| Expression index olmadan (geri alınan bir transaction içinde drop edildi) | Seq Scan | 13,5 ms |

10 bin satırda fark milisaniyeler düzeyinde; index taraması logaritmik, tam tarama doğrusal büyüdüğü için
fark veri arttıkça açılır.

10k veri yalnızca ölçüm içindir: rastgele noktaların bir kısmı denize ve komşu ülkelere düşer. Demo ve ekran
görüntüleri 30 gerçekçi noktalık seed ile yapılır; ölçümden sonra `db/seed-10k-remove.sql` ile kaldırılır.

Tekrar üretmek için:

```bash
docker compose exec -T db psql -U points -d points < db/seed-10k.sql
docker compose exec -T db psql -U points -d points < db/explain.sql
docker compose exec -T db psql -U points -d points < db/seed-10k-remove.sql
```

## Performans (10 030 nokta)

API ölçümü `db/perf/measure-api.sh` ile yapıldı: her istek için 5 ısınma ve 20 ölçüm; süre HTTP + EF Core/Npgsql
+ PostGIS + JSON'u kapsar. Makine: Apple M3 Pro, API Release build, PostGIS Docker'da, localhost.
Ham çıktı: [`db/perf/api-10k.txt`](db/perf/api-10k.txt).

| İstek | medyan ms | p95 ms | yanıt KB |
|---|---:|---:|---:|
| features — Türkiye görünümü (zoom 6) | 21.9 | 26.3 | 3165.6 |
| features — İzmir merkezi (zoom ~12) | 3.2 | 3.9 | 1.3 |
| liste — ilk sayfa (20, createdAt desc) | 7.5 | 8.2 | 5.7 |
| liste — ad filtresi + ada göre sıralama | 11.9 | 12.5 | 5.7 |
| buffer — İzmir 5000 m | 5.8 | 6.5 | 0.9 |
| within — İzmir çevresi küçük poligon | 4.1 | 4.5 | 3.4 |
| export — tüm noktalar GeoJSON | 25.9 | 32.5 | 3165.6 |
| export — tüm noktalar CSV | 20.5 | 27.6 | 1392.5 |

Tarayıcıda ([`db/perf/browser-10k.md`](db/perf/browser-10k.md)), production build ile açılışta DOMContentLoaded
30–57 ms'de, 10 030 noktalık `features` yanıtı 83–135 ms'de tamamlandı. İstemci tarafında yükleme, GeoJSON parse ve
cluster hesabı (dev build) medyan 95 ms, tek kare çizimi 2 ms sürdü.

**Sınırlama:** Açılış görünümü (zoom 6) tüm Türkiye'yi kapsadığı için bbox stratejisi burada hiçbir şeyi elemez ve
bütün noktalar istenir: 10k noktada yanıt 3,1 MB, nginx gzip ile ~619 KB. Bu ölçekte sorun değil; çok daha büyük
veride sunucu tarafı cluster ya da vector tile gerekir.

## Bilinçli tercihler

- **Swagger production'da da açık:** `docker compose` ile çalışırken API dokümantasyonu nginx üzerinden
  `http://localhost:8080/swagger` adresinde erişilebilir; değerlendirme kolaylığı için açık bırakıldı.
- **Redux yok:** Paylaşılan durum yalnızca harita nesnesi (context) ve `App`'teki birkaç state'ten ibaret;
  global bir store eklenecek kadar durum yok.
- **TanStack Query yok:** Az sayıda istek var ve her biri tek bir yerde kullanılıyor. Sorgu tablosu, eski bir
  yanıtın yenisinin üzerine yazmasını sorgu anahtarıyla engelliyor; mekânsal sorgular sıra numarasıyla.
- **Turf.js yok:** Mekânsal hesapların hepsi PostGIS'te yapılıyor; istemcide gereken tek geometri (jeodezik daire)
  OpenLayers'ın `Polygon.circular`'ı ile çiziliyor.
- **Kimlik doğrulama yok:** Ödevin kapsamında değil.

## Testler

```bash
cd backend && dotnet test
```

**Integration testler için Docker çalışıyor olmalıdır.** Testcontainers her çalıştırmada geçici bir PostGIS
container'ı açar. Docker yoksa 35 integration test başarısız sayılmaz, gerekçesiyle birlikte *skipped* olarak
raporlanır; yalnızca 64 unit test koşar. 99 testin tamamı için önce Docker'ı başlatın.


- **Unit:** `WebMercator` dönüşümü (Ankara referans değeri PostGIS'ten alındı); validasyon kuralları (alan
  sınırları, kod biçimi, sıralama whitelist'i, sayfalama, buffer yarıçapı, poligon kapalılığı/geçerliliği/köşe
  sayısı); GeoJSON yazıcı (`crs` yok, `[boylam, enlem]` ve 7 ondalık, `id` üst seviyede); CSV yazıcı (BOM, `;`).
- **Integration (gerçek PostGIS):** ekleme ve iki koordinat sistemi, yakın nokta 409 → `force` 201, kod çakışması (büyük/küçük harf duyarsız, `lower(code)` index'i doğrudan SQL ile de),
  alan hataları, 404 ProblemDetails, güncellemede kendini hariç tutma (aynı kod/konum 200, başkasının kodu 409,
  başkasına yakın konum 409 → `force` 200 ve 3857'nin değişmesi), silme, liste filtre/sıralama/sayfalama, Türkçe İ/ı araması, bbox
  GeoJSON, CSV/GeoJSON export, id listesiyle export (sıra, boş liste ve 10 000 sınırı), buffer'ın jeodezik olması (450 m var, 550 m yok) ve mesafe sırası, desteklenmeyen
  yarıçap, poligon sınırındaki noktalar, SRID'li geçerli poligon, geçersiz poligon, C# ↔ PostGIS Mercator eşitliği.

Frontend'de Vitest ile `toGeoJsonPolygon` test edilir: uzun eğik kenarın ~50 m içindeki nokta sıklaştırılmış
halkada içeride kalır (yalnızca köşe dönüşümünde dışarıda kalır), dikdörtgen 5 köşe kalır, çıktı her durumda kapalı
ve en fazla 1000 köşedir. Diğer akışlar tarayıcıda elle doğrulandı. Test, tip kontrolü ve lint:
`cd frontend && npm test && npm run build && npm run lint`.

## Bilinen sınırlamalar

- **Açılış görünümünde tüm noktalar istenir:** Ayrıntısı Performans bölümünde.
- **Aynı koordinattaki noktalar:** Yakın nokta uyarısı onaylanarak aynı yere birden fazla nokta eklenebilir.
  Bunlar en yakın zoomda da tek cluster olarak kalır; tıklanınca popup "1 / N aynı konumda" ile aralarında gezdirir.

## Üçüncü taraf veri ve lisans

- **İl sınırları katmanı** (`frontend/public/data/tr-provinces.geojson`): geoBoundaries gbOpen TUR ADM1 verisinden
  türetilmiş, mapshaper ile sadeleştirilmiş veridir. Kaynak: OpenStreetMap, © OpenStreetMap contributors, via geoBoundaries.
  Bu dosya **CC BY-SA 2.0** lisansıyla dağıtılır ve **projenin kod lisansından ayrıdır**: kod lisansı bu dosyayı
  kapsamaz, CC BY-SA 2.0 de kodu kapsamaz. Ayrıntılar ve işleme adımları: [`frontend/public/data/SOURCE.md`](frontend/public/data/SOURCE.md).
- **Yazı tipi:** Plus Jakarta Sans, SIL Open Font License 1.1 (`@fontsource-variable/plus-jakarta-sans`).
- **Harita altlıkları:** aşağıda; seçili altlığın atıf metni haritanın sağ altında gösterilir.

### Altlıklar

Hepsi API anahtarı gerektirmeyen ücretsiz karo servisleridir; atıf metni her kaynağın istediği biçimdedir.

| Altlık | Karo URL'si | Lisans / kullanım koşulu | Haritadaki atıf |
|---|---|---|---|
| OpenStreetMap (varsayılan) | `https://tile.openstreetmap.org/{z}/{x}/{y}.png` | Veri ODbL; [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/): yoğun kullanım ve toplu indirme yok | © OpenStreetMap contributors |
| Uydu (Esri World Imagery) | `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` | Esri kullanım koşulları. **Burada demo/değerlendirme amaçlı** kullanılıyor; üretimde ArcGIS hesabı/lisansı gerekir | Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community |
| OSM Humanitarian (HOT) | `https://{a-c}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png` | Veri ODbL; OpenStreetMap France'ın karo kullanım koşulları (yoğun kullanım yok) | © OpenStreetMap contributors, tiles style by Humanitarian OpenStreetMap Team hosted by OpenStreetMap France |
| OpenTopoMap | `https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png` | Stil CC-BY-SA 3.0, veri ODbL + SRTM; hız sınırlı gönüllü sunucu, en fazla zoom 17 | Map data: © OpenStreetMap contributors, SRTM \| Map style: © OpenTopoMap (CC-BY-SA) |
| Altlık yok | — | — | — |

CARTO altlıkları (Positron, Dark Matter) eklenmedi: artık API anahtarı istiyorlar.

# Gereksinim → Uygulama Eşleme Tablosu

> Kaynak: *Başarsoft Aday Ödev* PDF'i. Durum teslim öncesi `main` dalına göredir (backend, frontend ve Docker tamam).
> README'deki "Ödev gereksinimleri" tablosu bu dosyanın özetidir.
> Testler `backend/PointsApp.Tests` altındadır. `Unit/…` birim testi, `PointsApiTests.…` Testcontainers + PostGIS üzerinde çalışan integration testidir.

**Durum anahtarı:** ✅ tamam (backend testli, arayüz tarayıcıda doğrulandı) · ✖ bilinçli olarak yapılmadı

Kısaltmalar: `App/` = `backend/PointsApp.Application/`, `Infra/` = `backend/PointsApp.Infrastructure/`, `Api/` = `backend/PointsApp.Api/`, `web/` = `frontend/src/`

---

## Zorunlu gereksinimler

### 1. Harita Açılması

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| Tek sayfa uygulama | — | — | `web/App.tsx` | elle (tarayıcı) | ✅ |
| Üstte toolbar, altında harita | — | — | `web/components/Toolbar.tsx`, `web/App.tsx` | elle (tarayıcı) | ✅ |
| OpenLayers 6+ | — | — | `ol` paketi, `web/map/createMap.ts` | — | ✅ |
| OSM base layer | — | — | `web/map/layers.ts` | elle (tarayıcı) | ✅ |
| Açılışta Türkiye geneline uygun zoom | — | — | `web/map/createMap.ts` (`center: fromLonLat([35.2, 39])`, `zoom: 6`) | elle (tarayıcı) | ✅ |
| Mouse konumuna göre anlık koordinat | — | — | `web/components/CoordinateBar.tsx` (`MousePosition`, 4326 + 3857) | elle (tarayıcı) | ✅ |

### 2. Nokta Ekleme

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| "Add Point" düğmesi (title: "Nokta ekle") → haritaya tıklayarak ekleme | `POST /api/points` | `Api/Controllers/PointsController.cs` (`Create`) | `web/tools/useAddPointTool.ts` | `PointsApiTests.Create_returns_201_with_both_coordinate_systems` | ✅ |
| Modal: Ad, Numara/Kod, Açıklama, Kategori | `POST /api/points`, `GET /api/meta/categories` | `App/Points/Dtos.cs` (`PointRequest`), `Api/Controllers/MetaController.cs` | `web/components/PointFormModal.tsx` | `Unit/PointRequestValidatorTests.*` | ✅ |
| Kayıtta: id, ad, numara, açıklama, kategori | — | `App/Domain/MapPoint.cs`, `Infra/Persistence/AppDbContext.cs`, migration `InitialCreate` | — | `PointsApiTests.Create_returns_201_with_both_coordinate_systems` | ✅ |
| Kayıtta: koordinat EPSG:4326 | — | `location geometry(Point,4326)`: `AppDbContext.cs` | — | `PointsApiTests.Create_returns_201_with_both_coordinate_systems` | ✅ |
| Kayıtta: koordinat EPSG:3857 | — | `x3857`/`y3857` generated column: `AppDbContext.cs` (`HasComputedColumnSql`) | — | `PointsApiTests.Mercator_matches_postgis`, `PointsApiTests.Create_returns_201_with_both_coordinate_systems` | ✅ |
| Kayıtta: oluşturulma tarihi | — | `created_at`: `MapPoint.cs`, `AppDbContext.cs` | — | `PointsApiTests.Create_returns_201_with_both_coordinate_systems` | ✅ |
| Çok yakına ikinci kez eklemede uyarı | `POST /api/points?force=` → 409 `near-duplicate` | `App/Points/PointService.cs` (`EnsureNotNearDuplicateAsync`), `Infra/Persistence/PointRepository.cs` (`FindNearestAsync`, `ST_DWithin` geography, 10 m) | `web/components/PointFormModal.tsx` (onay dialog'u → `force=true`) | `PointsApiTests.Create_then_near_duplicate_returns_409_and_force_returns_201` | ✅ |
| Veri backend API üzerinden saklanır | `/api/points` | `PointsController.cs`, `PointService.cs`, `PointRepository.cs`, PostgreSQL/PostGIS | `web/api/points.ts` | `PointsApiTests.*` | ✅ |

### 3. Nokta Listeleme / Sorgulama

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| "Query Points" düğmesi (title: "Noktaları sorgula") → modal + tablo | `GET /api/points` | `PointsController.cs` (`List`), `PointService.cs` (`ListAsync`) | `web/components/QueryModal.tsx` | `PointsApiTests.List_filters_sorts_and_pages_on_the_server` | ✅ |
| Kolonlar: Ad, Numara, Kategori, Enlem, Boylam, Oluşturulma Tarihi | `GET /api/points` | `App/Points/Dtos.cs` (`PointDto`) | `QueryModal.tsx` | `PointsApiTests.List_filters_sorts_and_pages_on_the_server` | ✅ |
| İsme göre filtreleme | `GET /api/points?name=` (LIKE, `lower(translate(…, 'İIı', 'iii'))`) | `PointRepository.cs` (`ListAsync`) | `QueryModal.tsx` (300 ms debounce) | `PointsApiTests.List_filters_sorts_and_pages_on_the_server`, `PointsApiTests.Name_search_folds_turkish_dotted_and_dotless_i` | ✅ |
| Kategoriye göre filtreleme | `GET /api/points?category=` | `PointRepository.cs` (`ListAsync`) | `QueryModal.tsx` | `PointsApiTests.List_filters_sorts_and_pages_on_the_server` | ✅ |
| Numaraya göre arama | `GET /api/points?code=` (LIKE, Türkçe İ/ı normalizasyonu, `%`/`_` kaçışlı) | `PointRepository.cs` (`ListAsync`, `Contains`) | `QueryModal.tsx` | `PointsApiTests.List_filters_sorts_and_pages_on_the_server` | ✅ |
| Sıralama (ad, numara, kategori, enlem, boylam, tarih) | `GET /api/points?sort=&dir=` (whitelist) | `App/Points/PointSorting.cs`, `PointRepository.cs` | `QueryModal.tsx` (kolon başlığı + ok) | `PointsApiTests.List_filters_sorts_and_pages_on_the_server`, `PointsApiTests.List_sorts_by_latitude_and_longitude`, `Unit/PointQueryValidatorTests.*` | ✅ |
| Satıra tıklayınca bul, merkeze al, vurgula | — (satırdaki `x3857`/`y3857` kullanılır) | `PointDto` | `QueryModal.tsx` + `view.animate` + highlight katmanı (`web/map/layers.ts`) | elle (tarayıcı) | ✅ |

### 4. Haritada Gösterim

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| Açılışta tüm noktalar haritada | `GET /api/points/features?bbox=` (GeoJSON) | `PointsController.cs` (`Features`), `PointRepository.cs` (`InBboxAsync`), `App/Geo/GeoJsonWriter.cs` | `web/map/layers.ts` (`VectorSource` + `bbox` strategy) | `PointsApiTests.Features_returns_rfc7946_collection_limited_to_bbox` | ✅ |
| Kategoriye göre farklı stil/icon | — (`properties.category`) | `GeoJsonWriter.cs` | `web/map/styles.ts` | elle (tarayıcı) | ✅ |
| Çok sayıda noktada cluster | — | — | `web/map/layers.ts` (`ol/source/Cluster`) | elle (tarayıcı) | ✅ |
| Zoom artınca cluster çözülür | — | — | `Cluster` + `styles.ts`; çok elemanlı cluster tıklamasında `view.fit` | elle (tarayıcı) | ✅ |

### 5. Nokta Güncelleme ve Silme

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| Noktaya tıklayınca detay popup | `GET /api/points/{id}` | `PointsController.cs` (`Get`) | `web/components/PointPopup.tsx` (`Overlay`) | `PointsApiTests.Get_missing_returns_404_problem` | ✅ |
| Popup'ta kayıt bilgileri görüntüleme | `GET /api/points/{id}` | `PointDto` | `PointPopup.tsx` | — | ✅ |
| Güncelleme (konum dahil, R9) | `PUT /api/points/{id}?force=` | `PointService.cs` (`UpdateAsync`; kod ve yakınlık kontrolleri kaydın kendisini hariç tutar) | `PointFormModal.tsx` (edit modu) | `PointsApiTests.Update_same_code_and_location_returns_200`, `PointsApiTests.Update_code_taken_by_other_returns_409`, `PointsApiTests.Update_location_near_other_returns_409_then_force_200_and_moves_3857` | ✅ |
| Silme | `DELETE /api/points/{id}` | `PointsController.cs` (`Delete`), `PointService.cs` (`DeleteAsync`) | `PointPopup.tsx` | `PointsApiTests.Delete_returns_204_then_404` | ✅ |
| Silmede kullanıcı onayı | — | — | `PointPopup.tsx` (Mantine onay modal'ı) | elle (tarayıcı) | ✅ |

### 6. Mekansal Sorgu

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| A – Haritada nokta seçme | `POST /api/spatial/buffer` | `Api/Controllers/SpatialController.cs` | `web/App.tsx` (buffer tıklaması; ~6 px içinde tek nokta varsa merkez o noktaya yapışır), `web/tools/useCrosshairCursor.ts` | elle (tarayıcı) | ✅ |
| A – 500 / 1000 / 5000 m buffer | `POST /api/spatial/buffer` (`radiusMeters ∈ {500,1000,5000}`) | `App/Points/Validators.cs` (`BufferRequestValidator`), `PointRepository.cs` (`WithinDistanceAsync`, `ST_DWithin` geography) | `web/App.tsx` (`Polygon.circular`, jeodezik), `web/map/useSketchGeometry.ts` | `PointsApiTests.Buffer_500_is_geodesic`, `PointsApiTests.Buffer_with_unsupported_radius_returns_400`, `Unit/BufferRequestValidatorTests.*` | ✅ |
| A – Buffer içindeki noktaları listeleme | `POST /api/spatial/buffer` (mesafeye göre sıralı, `distanceMeters`) | `PointService.cs` (`BufferAsync`) | `web/components/SpatialResultPanel.tsx` | `PointsApiTests.Buffer_results_are_sorted_by_distance` | ✅ |
| B – Dikdörtgen çizerek seçim | `POST /api/spatial/within` (5 köşeli Polygon olarak) | `SpatialController.cs`, `PointRepository.cs` (`CoveredByAsync`, `ST_Covers`) | `web/tools/useDrawSelectTool.ts` (`createBox`) | `PointsApiTests.Within_includes_boundary_point` (eksene paralel dikdörtgen) | ✅ |
| B – Alan içindeki noktaları listeleme | `POST /api/spatial/within` | `PointService.cs` (`WithinAsync`) | `SpatialResultPanel.tsx` | `PointsApiTests.Within_includes_boundary_point` | ✅ |
| C – Serbest poligon çizme | `POST /api/spatial/within` | `App/Geo/PolygonFactory.cs`, `WithinRequestValidator` (kapalı halka, ≤1000 köşe, `IsValid`) | `useDrawSelectTool.ts` (`Draw type: 'Polygon'`) | `PointsApiTests.Within_valid_polygon_with_srid_returns_200`, `PointsApiTests.Within_invalid_polygon_returns_400`, `Unit/WithinRequestValidatorTests.*` | ✅ |
| C – Poligon içindekiler bulunur **ve vurgulanır** | `POST /api/spatial/within` | `PointRepository.cs` (`CoveredByAsync`) | `SpatialResultPanel.tsx` + highlight katmanı | `PointsApiTests.Within_includes_boundary_point` | ✅ |

### 7. Koordinat Sistemi ve Dönüşüm

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| Tıklamada 3857 ve 4326 gösterimi | — | — | `web/components/CoordinateBar.tsx` ("Son tıklama" satırı; araç aktif değilken nokta/cluster tıklamasında da güncellenir), `web/map/format.ts` | elle (tarayıcı) | ✅ |
| Kaydederken iki koordinat da tutulur | `POST`/`PUT /api/points` | `location` (4326) + `x3857`/`y3857` generated column: `AppDbContext.cs` | `PointFormModal.tsx` (iki koordinat salt okunur gösterilir) | `PointsApiTests.Create_returns_201_with_both_coordinate_systems`, `PointsApiTests.Update_location_near_other_returns_409_then_force_200_and_moves_3857` | ✅ |
| Dönüşüm mantığı doğru | — | `App/Geo/WebMercator.cs` (formül), PostGIS `ST_Transform` (generated column) | `ol/proj` (`fromLonLat` / `toLonLat`) | `Unit/WebMercatorTests.*` (Ankara değeri PostGIS'ten alındı), `PointsApiTests.Mercator_matches_postgis` (C# ↔ PostGIS ≤ 1 mm) | ✅ |

### 8. Veri Dışa Aktarma

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| Listelenen noktaları GeoJSON olarak dışa aktarma | `GET /api/points/export?format=geojson&<tablo filtreleri>` | `PointService.cs` (`ExportAsync`), `GeoJsonWriter.cs` | `Toolbar.tsx` (Dışa aktar ▾) + `QueryModal.tsx` | `PointsApiTests.Export_geojson_has_geo_json_content_type` | ✅ |
| CSV export (isteğe bağlı) | `GET /api/points/export?format=csv` | `App/Points/PointCsvWriter.cs` (UTF-8 BOM, `;`) | `Toolbar.tsx` + `QueryModal.tsx` | `PointsApiTests.Export_csv_uses_table_filters_and_utf8_bom`, `Unit/PointCsvWriterTests.Starts_with_utf8_bom_and_uses_semicolons` | ✅ |
| Mekânsal sonuçları GeoJSON olarak dışa aktarma | `POST /api/points/export` (`{ ids }`, en fazla 10 000) | `PointService.cs` (`ExportByIdsAsync`), `Validators.cs` (`ExportByIdsRequestValidator`), `GeoJsonWriter.cs` | `web/components/SpatialResultPanel.tsx` ("GeoJSON indir"), `web/api/client.ts` (`requestFile`) | `PointsApiTests.Export_by_ids_returns_those_points_in_order_and_rejects_empty_or_oversized_lists` | ✅ |
| GeoJSON standarda uygun (RFC 7946) | — | `GeoJsonWriter.cs` (`[lon, lat]`, `crs` yok, `id` üst seviyede, 7 ondalık) | — | `Unit/GeoJsonWriterTests.*` | ✅ |

### 9. Katman Yönetimi

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| OSM base layer (+ Esri uydu, HOT, OpenTopoMap, "Altlık yok") | — | — | `web/map/basemaps.ts` (tek altlık katmanı, kaynak değişimi, `localStorage`), `web/map/layers.ts` | elle (tarayıcı): her altlıkta karolar hatasız, doğru atıf; açılışta OSM; 5 katman / 9 etkileşim sabit | ✅ |
| Nokta katmanı | `GET /api/points/features` | `PointsController.cs` (`Features`) | `web/map/layers.ts` | `PointsApiTests.Features_returns_rfc7946_collection_limited_to_bbox` | ✅ |
| Yardımcı katman: Türkiye il sınırları | — (statik dosya) | — | `frontend/public/data/tr-provinces.geojson` (geoBoundaries TUR ADM1, mapshaper ile sadeleştirilmiş) | elle (tarayıcı) | ✅ |
| Katmanları açma/kapama | — | — | `web/components/LayerPanel.tsx` (haritanın sağ altında "Katmanlar"; katmanlar için `layer.setVisible`, altlık için önizleme kareleri) | elle (tarayıcı) | ✅ |

### 10. Teknik Beklentiler

| Alt madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| Katmanlı / düzenli proje yapısı | — | `Api → Application, Infrastructure`, `Infrastructure → Application`, `Application → —` | `web/api`, `web/map`, `web/tools`, `web/components` | — | ✅ |
| Temiz kod | — | tümü | tümü | — | ✅ |
| Tekrarsız yapı | — | `PointRequest` (POST ve PUT ortak), `PointRequestValidator`, tek `Wgs84.Factory`, `GeoJsonWriter` (features + export ortak) | `PointFormModal.tsx` (create + edit ortak) | — | ✅ |
| Anlamlı API endpoint tasarımı | 12 endpoint (README "API" tablosu), Swagger `/swagger` | `Api/Controllers/*` | — | `PointsApiTests.*` | ✅ |
| Hata yönetimi | tüm endpoint'ler → RFC 7807 ProblemDetails + `traceId` | `Api/ErrorHandling/GlobalExceptionHandler.cs`, `Api/ErrorHandling/InvalidRequestBody.cs`, `App/Common/Exceptions.cs` | `web/api/client.ts` (`ApiError`), ErrorBoundary, ağ hatası bildirimi | `PointsApiTests.Get_missing_returns_404_problem`, `PointsApiTests.Invalid_body_returns_validation_problem_with_field_errors`, `PointsApiTests.Duplicate_code_returns_409_even_with_force` | ✅ |
| Form validasyonları | 400 `ValidationProblemDetails` (alan bazlı) | `App/Points/Validators.cs` (FluentValidation) | `PointFormModal.tsx` (aynı kurallar client tarafında, hatalar alan altında) | `Unit/PointRequestValidatorTests.*`, `PointsApiTests.Invalid_body_returns_validation_problem_with_field_errors` | ✅ |
| README dosyası | — | — | `README.md` | — | ✅ |
| Kurulum adımları | — | `docker-compose.yml` (db + api + web) | `README.md` | `docker compose up --build`, temiz volume ile 0 ERR | ✅ |
| Kullanılan teknolojilerin açıklanması | — | `SPEC.md` §1 | `README.md` ("Teknolojiler" tablosu) | — | ✅ |

---

## Opsiyonel geliştirmeler

| Madde | Endpoint | Backend dosyası | Frontend | Test | Durum |
|---|---|---|---|---|---|
| WKT / GeoJSON import | — | — | — | — | ✖ Kapsam dışı: süre MUST maddelerine ve kanıtlanabilir PostGIS kalitesine ayrıldı. README'de belirtildi. |
| Docker container | — | `docker-compose.yml` (`db`: `imresamu/postgis:16-3.4`, amd64 + arm64) | `api` + `web` (nginx) servisleri, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf` | `docker compose up --build`, temiz volume | ✅ |
| Ölçüm aracı (uzunluk / alan) | — (istemci tarafı) | — | `web/tools/useMeasureTool.ts` (`Draw` LineString/Polygon, `ol/sphere` `getLength`/`getArea`, etiket şeklin üstünde), `web/components/Toolbar.tsx` (Ölçüm ▾) | elle (tarayıcı): Ankara–İstanbul 351,14 km (haversine ile aynı), 30–34°D × 38–40°K kutusu ≈ 77 390 km²; 50 araç geçişinden sonra 9 etkileşim | ✅ |
| Undo/Redo (çizim sırasında) | — | — | `web/tools/useDrawSelectTool.ts`, `web/tools/useMeasureTool.ts` (`Backspace` → `draw.removeLastPoint()`; redo yok) | elle (tarayıcı) | ✅ undo · ✖ redo |
| Sunucu tarafında bbox filtreli sorgu | `GET /api/points/features?bbox=minLon,minLat,maxLon,maxLat` | `PointRepository.cs` (`InBboxAsync`, `location && ST_MakeEnvelope`, GIST) | `VectorSource` `bbox` strategy + `transformExtent` | `PointsApiTests.Features_returns_rfc7946_collection_limited_to_bbox` | ✅ |
| 10.000+ kayıt performans yaklaşımı | aynı endpoint'ler | `db/seed-10k.sql`, `db/explain.sql`, `db/explain-pitfalls.sql`, GIST index'leri (`ix_points_location`, `ix_points_location_geog`), sunucu tarafı sayfalama | cluster (zoom 17'de çözülür) + stil cache + bbox strategy | Kanıt: `db/explain/explain-10k.txt`, `db/explain/index-pitfalls-10k.txt`, `db/perf/api-10k.txt`, `db/perf/browser-10k.md` (otomatik test değil) | ✅ README'de EXPLAIN ve performans tabloları |
| Basit authentication | — | — | — | — | ✖ Bilinçli olarak yok. README'de belirtildi. |
| Loglama | tüm istekler | `Api/Program.cs` (Serilog, `UseSerilogRequestLogging`: 4xx → Warning, 5xx → Error), `GlobalExceptionHandler.cs` (500'de stack trace) | — | Otomatik test yok, elle doğrulandı (smoke test logu) | ✅ |
| Unit / integration test | — | `backend/PointsApp.Tests` (xUnit, WebApplicationFactory, Testcontainers) | — | 96 backend testi (`dotnet test backend`), 6 frontend testi (`npm test`) | ✅ |

---

## Kararlar (onay sırasında netleşti)

1. **Undo:** Eklendi: poligon çizerken `Backspace` son köşeyi siler (`draw.removeLastPoint()`). Redo kapsam dışı.
2. **Madde 3 – filtre/sıralama testi:** Tek integration testinde kalıyor (`List_filters_sorts_and_pages_on_the_server`).
3. **Frontend satırları:** "(manuel)" olarak kalıyor. Pazar günkü temiz klon smoke testinde (SPEC §13 kontrol listesi) doğrulanacak.

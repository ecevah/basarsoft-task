# Başarsoft Aday Ödevi — OpenLayers CBS Web Harita Uygulaması

> README is being written; the full version (setup, architecture, API, GIS decisions, tests, performance) comes with the delivery.

## Arayüz davranış notları

- **Mekânsal sorgu sonuçları "Temizle"ye kadar kalır.** Buffer, dikdörtgen veya poligon sorgusunun sonuç paneli,
  çizilen şekil ve vurgulanan noktalar araç değiştirildiğinde ya da Esc'e basıldığında silinmez; panel
  "Temizle" (veya ✕) ile kapanır. Yeni bir mekânsal sorgu öncekinin yerini alır. Böylece kullanıcı sonuçlara
  bakarken haritada gezinebilir veya bir noktanın popup'ını açabilir.
- **Vurgu statik bir halkadır.** Bulunan noktalar kırmızı bir halkayla işaretlenir; nabız (pulse) animasyonu bilinçli
  olarak eklenmedi.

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

## Üçüncü taraf veri ve lisans

- **İl sınırları katmanı** (`frontend/public/data/tr-provinces.geojson`): geoBoundaries gbOpen TUR ADM1 verisinden
  türetilmiş, mapshaper ile sadeleştirilmiş veridir. Kaynak: OpenStreetMap, © OpenStreetMap contributors, via geoBoundaries.
  Bu dosya **CC BY-SA 2.0** lisansıyla dağıtılır ve **projenin kod lisansından ayrıdır**: kod lisansı bu dosyayı
  kapsamaz, CC BY-SA 2.0 de kodu kapsamaz. Ayrıntılar ve işleme adımları: [`frontend/public/data/SOURCE.md`](frontend/public/data/SOURCE.md).
- **Harita altlığı:** © OpenStreetMap contributors (haritanın sağ altında gösterilir).

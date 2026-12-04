# Başarsoft Aday Ödevi — OpenLayers CBS Web Harita Uygulaması

> README is being written; the full version (setup, architecture, API, GIS decisions, tests, performance) comes with the delivery.

## Arayüz davranış notları

- **Mekânsal sorgu sonuçları "Temizle"ye kadar kalır.** Buffer, dikdörtgen veya poligon sorgusunun sonuç paneli,
  çizilen şekil ve vurgulanan noktalar araç değiştirildiğinde ya da Esc'e basıldığında silinmez; panel
  "Temizle" (veya ✕) ile kapanır. Yeni bir mekânsal sorgu öncekinin yerini alır. Böylece kullanıcı sonuçlara
  bakarken haritada gezinebilir veya bir noktanın popup'ını açabilir.
- **Vurgu statik bir halkadır.** Bulunan noktalar kırmızı bir halkayla işaretlenir; nabız (pulse) animasyonu bilinçli
  olarak eklenmedi.

## Bilinçli tercihler

- **Swagger production'da da açık:** `docker compose` ile çalışırken API dokümantasyonu nginx üzerinden
  `http://localhost:8080/swagger` adresinde erişilebilir; değerlendirme kolaylığı için açık bırakıldı.

## Üçüncü taraf veri ve lisans

- **İl sınırları katmanı** (`frontend/public/data/tr-provinces.geojson`): geoBoundaries gbOpen TUR ADM1 verisinden
  türetilmiş, mapshaper ile sadeleştirilmiş veridir. Kaynak: OpenStreetMap, © OpenStreetMap contributors, via geoBoundaries.
  Bu dosya **CC BY-SA 2.0** lisansıyla dağıtılır ve **projenin kod lisansından ayrıdır**: kod lisansı bu dosyayı
  kapsamaz, CC BY-SA 2.0 de kodu kapsamaz. Ayrıntılar ve işleme adımları: [`frontend/public/data/SOURCE.md`](frontend/public/data/SOURCE.md).
- **Harita altlığı:** © OpenStreetMap contributors (haritanın sağ altında gösterilir).

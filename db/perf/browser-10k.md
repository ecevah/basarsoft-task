# Tarayıcı ölçümü — 10 030 nokta (db/seed-10k.sql)

Makine: Apple M3 Pro, 18 GB · API: Release build · tarayıcı: Claude masaüstü uygulamasının Chromium tabanlı
tarayıcı paneli, **görünür** sekme (gizli sekmede zamanlayıcılar kısıldığı için ölçüm geçersiz sayıldı) ·
harita boyutu 1024 × 683 px, açılış görünümü zoom 6 (tüm Türkiye, 10 030 noktanın hepsi istenir).

## Production build (`npm run build` + `vite preview`), 3 açılış

| Ölçüm (navigasyon başlangıcından) | 1. açılış | 2. | 3. |
|---|---:|---:|---:|
| DOMContentLoaded | 57 ms | 37 ms | 30 ms |
| `/api/points/features` yanıtı tamamlandı | 135 ms | 90 ms | 83 ms |

`features` yanıtı sıkıştırılmadan 3,1 MB; Docker kurulumunda nginx gzip ile ~619 KB gönderir.

## İstemci tarafı (dev build, `window.__map` ile), 5 tekrar

| Ölçüm | medyan |
|---|---:|
| `pointsSource.refresh()` → `featuresloadend` (istek + GeoJSON parse + 4326→3857 + cluster) | 95 ms |
| Tek kare çizimi (`map.renderSync()`, 146 cluster/nokta) | 2 ms |

Dev build sıkıştırılmamış ve optimize edilmemiş kod çalıştırır; production'da istemci süresi bundan kısa olmalıdır.
Ölçümler localhost üzerindedir (ağ gecikmesi yok).

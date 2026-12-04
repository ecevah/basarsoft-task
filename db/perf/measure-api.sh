#!/usr/bin/env bash
# End-to-end API timings (HTTP + EF/Npgsql + PostGIS + JSON), run after db/seed-10k.sql.
# Each request: 5 warm-up runs (lets .NET's tiered JIT settle), then N measured runs; prints median, p95 and size.
#
# Usage: db/perf/measure-api.sh [base-url] [runs]     default: http://localhost:5080 20
set -euo pipefail
BASE=${1:-http://localhost:5080}
RUNS=${2:-20}

measure() { # label method path [json-body]
  local label=$1 method=$2 path=$3 body=${4:-}
  local args=(-s -o /dev/null -w '%{time_total} %{size_download}\n' -X "$method" "$BASE$path")
  [[ -n $body ]] && args+=(-H 'Content-Type: application/json' -d "$body")
  for _ in 1 2 3 4 5; do curl "${args[@]}" >/dev/null; done # warm-up
  for _ in $(seq "$RUNS"); do curl "${args[@]}"; done | sort -n | awk -v label="$label" -v n="$RUNS" '
    { t[NR] = $1 * 1000; size = $2 }
    END {
      p95 = int(n * 0.95 + 0.5); if (p95 < 1) p95 = 1
      median = (n % 2) ? t[(n + 1) / 2] : (t[n / 2] + t[n / 2 + 1]) / 2
      printf "| %s | %.1f | %.1f | %.1f |\n", label, median, t[p95], size / 1024
    }'
}

echo "Base: $BASE · runs per request: $RUNS · $(date -u +%Y-%m-%dT%H:%MZ)"
echo
echo "| İstek | medyan ms | p95 ms | yanıt KB |"
echo "|---|---:|---:|---:|"
measure "features — Türkiye görünümü (zoom 6)"     GET  "/api/points/features?bbox=21.752734,31.069430,48.647266,46.132288"
measure "features — İzmir merkezi (zoom ~12)"       GET  "/api/points/features?bbox=27.05,38.38,27.25,38.50"
measure "liste — ilk sayfa (20, createdAt desc)"   GET  "/api/points?page=1&pageSize=20"
measure "liste — ad filtresi + ada göre sıralama"  GET  "/api/points?name=nokta%2012&sort=name&dir=asc&page=1&pageSize=20"
measure "buffer — İzmir 5000 m"                    POST "/api/spatial/buffer" '{"lon":27.1428,"lat":38.4237,"radiusMeters":5000}'
measure "within — İzmir çevresi küçük poligon"      POST "/api/spatial/within" '{"geometry":{"type":"Polygon","coordinates":[[[27.0,38.3],[27.4,38.3],[27.3,38.6],[27.0,38.5],[27.0,38.3]]]}}'
measure "export — tüm noktalar GeoJSON"            GET  "/api/points/export?format=geojson"
measure "export — tüm noktalar CSV"                GET  "/api/points/export?format=csv"

# The Docker setup serves these through nginx with gzip; the compressed size is what actually crosses the network.
gz=$(curl -s "$BASE/api/points/features?bbox=21.752734,31.069430,48.647266,46.132288" | gzip -c | wc -c)
echo
echo "features (Türkiye görünümü) gzip ile: $(awk -v b="$gz" 'BEGIN { printf "%.1f", b / 1024 }') KB"

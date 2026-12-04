-- EXPLAIN ANALYZE for the app's spatial queries, run after db/seed-10k.sql.
-- The predicates are written exactly like PointRepository's SQL (same expressions, literal values).
\pset pager off

\echo '=== 1. Small bbox (İzmir centre, ~zoom 12) — map layer, GET /api/points/features ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM points
WHERE location && ST_MakeEnvelope(27.05, 38.38, 27.25, 38.50, 4326);

\echo '=== 2. 5000 m buffer around İzmir — POST /api/spatial/buffer ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, ST_Distance(location::geography, ST_SetSRID(ST_MakePoint(27.1428, 38.4237), 4326)::geography) AS distance_meters
FROM points
WHERE ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint(27.1428, 38.4237), 4326)::geography, 5000);

\echo '=== 3. Near-duplicate check (10 m) — POST /api/points ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name, code, ST_Distance(location::geography, ST_SetSRID(ST_MakePoint(32.85, 39.93), 4326)::geography) AS distance_meters
FROM points
WHERE ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint(32.85, 39.93), 4326)::geography, 10)
ORDER BY distance_meters
LIMIT 1;

\echo '=== 4. Small polygon (ST_Covers) — POST /api/spatial/within ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM points
WHERE ST_Covers(ST_GeomFromText('POLYGON((27.0 38.3, 27.4 38.3, 27.3 38.6, 27.0 38.5, 27.0 38.3))', 4326), location);

\echo '=== 5. Whole-Turkey bbox — not selective, a sequential scan is the right plan ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM points
WHERE location && ST_MakeEnvelope(25.6, 35.8, 44.9, 42.2, 4326);

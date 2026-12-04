-- Performance data set: 10 000 points spread uniformly over Turkey's bounding box (lon 26–45, lat 36–42).
-- Only for EXPLAIN / timing measurements: a uniform box also covers sea and neighbouring countries,
-- so it is never used for demos or screenshots (those use the 30 hand-picked DbSeeder points).
--
-- Run:     docker compose exec -T db psql -U points -d points < db/seed-10k.sql
-- Remove:  docker compose exec -T db psql -U points -d points < db/seed-10k-remove.sql
--
-- x3857 / y3857 are generated columns, so only `location` is inserted.

BEGIN;

DELETE FROM points WHERE code LIKE 'P-%';

SELECT setseed(0.42); -- same "random" points on every run, so measurements are comparable

INSERT INTO points (id, name, code, description, category, location, created_at)
SELECT gen_random_uuid(),
       'Perf Nokta ' || g,
       'P-' || lpad(g::text, 5, '0'),
       NULL,
       (ARRAY['Depo', 'Bayi', 'Musteri', 'Ofis'])[1 + g % 4],
       ST_SetSRID(ST_MakePoint(26 + random() * 19, 36 + random() * 6), 4326),
       now() - make_interval(mins => g)
FROM generate_series(1, 10000) AS g;

COMMIT;

-- Fresh statistics: without them the planner guesses row counts and may pick a sequential scan.
ANALYZE points;

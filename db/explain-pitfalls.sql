-- What does and does not use ix_points_location_geog. Run after db/seed-10k.sql.
\pset pager off
\echo '=== A. geography(location): same expression as location::geography after parsing -> index is used ==='
EXPLAIN ANALYZE SELECT id FROM points
WHERE ST_DWithin(geography(location), ST_SetSRID(ST_MakePoint(27.1428, 38.4237), 4326)::geography, 5000);

\echo '=== B. ST_Distance(...) < r: not an index-aware predicate -> sequential scan ==='
EXPLAIN ANALYZE SELECT id FROM points
WHERE ST_Distance(location::geography, ST_SetSRID(ST_MakePoint(27.1428, 38.4237), 4326)::geography) < 5000;

\echo '=== C. Without the expression index (dropped inside a rolled-back transaction) -> sequential scan ==='
BEGIN;
DROP INDEX ix_points_location_geog;
EXPLAIN ANALYZE SELECT id FROM points
WHERE ST_DWithin(location::geography, ST_SetSRID(ST_MakePoint(27.1428, 38.4237), 4326)::geography, 5000);
ROLLBACK;

-- Removes the performance data set and leaves the 30 demo points.
DELETE FROM points WHERE code LIKE 'P-%';
ANALYZE points;

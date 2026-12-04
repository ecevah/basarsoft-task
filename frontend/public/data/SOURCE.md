# tr-provinces.geojson

- Source: geoBoundaries gbOpen, TUR ADM1 (81 provinces), simplified release — https://www.geoboundaries.org/
  (derived from OpenStreetMap, boundary year 2021).
- License: Creative Commons Attribution-ShareAlike 2.0, as stated by geoBoundaries (licence source: https://www.openstreetmap.org/copyright).
  Attribution: "© OpenStreetMap contributors, via geoBoundaries".
- Processing: `mapshaper -simplify 25% keep-shapes -filter-fields shapeName,shapeISO -rename-fields name=shapeName,iso=shapeISO precision=0.0001`
  (1.55 MB → 0.29 MB). Display only, not used for any computation.

import { useSyncExternalStore } from 'react';
import type { ObjectEvent } from 'ol/Object';
import type TileLayer from 'ol/layer/Tile';
import OSM from 'ol/source/OSM';
import type TileSource from 'ol/source/Tile';
import XYZ from 'ol/source/XYZ';

/**
 * Free basemaps that need no API key (CARTO is not offered: its tiles now require a key). Attribution text is the one
 * each provider asks for; OpenLayers shows it in the map's attribution control. Licences are listed in the README.
 */
export const BASEMAP_KEYS = ['osm', 'esri', 'hot', 'topo', 'none'] as const;
export type BasemapKey = (typeof BASEMAP_KEYS)[number];

export const DEFAULT_BASEMAP: BasemapKey = 'osm';

export const BASEMAP_TITLES: Record<BasemapKey, string> = {
  osm: 'OpenStreetMap',
  esri: 'Uydu (Esri World Imagery)',
  hot: 'OSM Humanitarian (HOT)',
  topo: 'OpenTopoMap (topoğrafik)',
  none: 'Altlık yok',
};

// attributionsCollapsible: false keeps the credit always on the map, as OSM's own source does; by default OpenLayers
// hides the attribution of other sources behind an "i" button.
const SOURCES: Record<Exclude<BasemapKey, 'none'>, () => TileSource> = {
  osm: () => new OSM(), // brings its own "© OpenStreetMap contributors"
  esri: () =>
    new XYZ({
      url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      maxZoom: 19,
      attributionsCollapsible: false,
      attributions: 'Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    }),
  hot: () =>
    new XYZ({
      url: 'https://{a-c}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      maxZoom: 19,
      attributionsCollapsible: false,
      attributions:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, tiles style by ' +
        '<a href="https://www.hotosm.org/">Humanitarian OpenStreetMap Team</a> hosted by ' +
        '<a href="https://openstreetmap.fr/">OpenStreetMap France</a>',
    }),
  topo: () =>
    new XYZ({
      url: 'https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png',
      maxZoom: 17,
      attributionsCollapsible: false,
      attributions:
        'Map data: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | ' +
        'Map style: © <a href="https://opentopomap.org">OpenTopoMap</a> ' +
        '(<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)',
    }),
};

/**
 * Preview for the switcher: one real tile of each basemap, z6/x37/y24 (central Anatolia, Ankara–Kayseri), loaded
 * from the same server as the map, so it shows exactly how that basemap looks. Esri orders the path {z}/{y}/{x}.
 * Tiles are not copied into the repo: their licences cover display, not redistribution.
 */
export const BASEMAP_THUMBNAILS: Record<Exclude<BasemapKey, 'none'>, string> = {
  osm: 'https://tile.openstreetmap.org/6/37/24.png',
  esri: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/6/24/37',
  hot: 'https://a.tile.openstreetmap.fr/hot/6/37/24.png',
  topo: 'https://a.tile.opentopomap.org/6/37/24.png',
};

const STORAGE_KEY = 'points-app.basemap';

function isBasemapKey(value: unknown): value is BasemapKey {
  return typeof value === 'string' && (BASEMAP_KEYS as readonly string[]).includes(value);
}

/** The saved choice, or OSM. localStorage can throw (e.g. Safari private mode); that also means OSM. */
export function loadBasemap(): BasemapKey {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isBasemapKey(saved) ? saved : DEFAULT_BASEMAP;
  } catch {
    return DEFAULT_BASEMAP;
  }
}

function saveBasemap(key: BasemapKey) {
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // Not remembered across reloads; the switch itself still works.
  }
}

/**
 * One base TileLayer whose source is swapped, so the map always has the same layers. Each source is created once per
 * layer and reused, so switching back does not refetch tiles the source already holds. The key is stored on the
 * layer itself ('basemap' property), which is what the switcher reads.
 */
const cache = new WeakMap<TileLayer<TileSource>, Map<BasemapKey, TileSource>>();

export function setBasemap(layer: TileLayer<TileSource>, key: BasemapKey, { remember = true } = {}) {
  if (key !== 'none') {
    let sources = cache.get(layer);
    if (!sources) cache.set(layer, (sources = new Map()));
    let source = sources.get(key);
    if (!source) sources.set(key, (source = SOURCES[key]()));
    layer.setSource(source);
  }
  layer.setVisible(key !== 'none');
  layer.set('basemap', key);
  if (remember) saveBasemap(key);
}

/** Current basemap of the layer; re-renders when it changes (same idea as useLayerVisible). */
export function useBasemap(layer: TileLayer<TileSource> | undefined): BasemapKey {
  return useSyncExternalStore(
    (notify) => {
      if (!layer) return () => {};
      // OL fires 'propertychange' for every layer.set(); only the basemap key matters here.
      const onChange = (event: ObjectEvent) => {
        if (event.key === 'basemap') notify();
      };
      layer.on('propertychange', onChange);
      return () => layer.un('propertychange', onChange);
    },
    () => (isBasemapKey(layer?.get('basemap')) ? (layer!.get('basemap') as BasemapKey) : DEFAULT_BASEMAP),
  );
}

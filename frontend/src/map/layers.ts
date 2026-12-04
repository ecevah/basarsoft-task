import type Feature from 'ol/Feature';
import type OlMap from 'ol/Map';
import type { EventsKey } from 'ol/events';
import GeoJSON from 'ol/format/GeoJSON';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { transformExtent } from 'ol/proj';
import { bbox as bboxStrategy } from 'ol/loadingstrategy';
import Cluster from 'ol/source/Cluster';
import type TileSource from 'ol/source/Tile';
import VectorSource from 'ol/source/Vector';
import { pointsApi } from '../api/points';
import { loadBasemap, setBasemap } from './basemaps';
import { clusterStyle, highlightStyle, provinceStyle, sketchStyle } from './styles';

const CLUSTER_DISTANCE = 40;
/** From this zoom on, points are no longer clustered, so even points a few metres apart can be clicked one by one. */
export const DECLUSTER_ZOOM = 17;

/** Overlay layers with a visibility checkbox; the base layer has its own basemap switcher. */
export type LayerKey = 'provinces' | 'points';

export interface AppLayers {
  /** Basemap: one layer, its source swapped by setBasemap (OSM, Esri imagery, HOT, OpenTopoMap or hidden). */
  base: TileLayer<TileSource>;
  provinces: VectorLayer<VectorSource<Feature>>;
  points: VectorLayer<Cluster<Feature>>;
  /** Raw (unclustered) point features loaded from the API, per visible bbox. Call refresh() after mutations. */
  pointsSource: VectorSource<Feature>;
  sketch: VectorLayer<VectorSource<Feature>>;
  highlight: VectorLayer<VectorSource<Feature>>;
}

/** Labels for the layer panel; sketch and highlight are internal and not listed. */
export const LAYER_TITLES: Record<LayerKey, string> = {
  provinces: 'İl sınırları',
  points: 'Noktalar',
};

/** z-order bottom → top: basemap, provinces, points (clustered), sketch, highlight. */
export function createLayers(): AppLayers {
  const base = new TileLayer<TileSource>({ properties: { key: 'base' } });
  setBasemap(base, loadBasemap(), { remember: false });

  const provinces = new VectorLayer({
    source: new VectorSource<Feature>({ url: '/data/tr-provinces.geojson', format: new GeoJSON<Feature>() }),
    style: provinceStyle,
    visible: false,
    properties: { key: 'provinces' },
  });

  // Only the visible extent is requested; the server answers with an RFC 7946 FeatureCollection (EPSG:4326),
  // which the GeoJSON format reprojects to the view's EPSG:3857.
  const pointsSource = new VectorSource<Feature>({
    format: new GeoJSON<Feature>(),
    strategy: bboxStrategy,
    url: (extent3857) => pointsApi.featuresUrl(transformExtent(extent3857, 'EPSG:3857', 'EPSG:4326')),
  });

  const points = new VectorLayer({
    source: new Cluster<Feature>({ distance: CLUSTER_DISTANCE, minDistance: 20, source: pointsSource }),
    style: clusterStyle,
    properties: { key: 'points' },
  });

  const sketch = new VectorLayer({ source: new VectorSource<Feature>(), style: sketchStyle });
  const highlight = new VectorLayer({ source: new VectorSource<Feature>(), style: highlightStyle });

  return { base, provinces, points, pointsSource, sketch, highlight };
}

/**
 * A cluster of points 5 m apart (allowed with force=true) would never split at the default distance, and clicking
 * it would only zoom to the same place. Clustering is switched off at DECLUSTER_ZOOM and above.
 */
export function declusterAtHighZoom(map: OlMap, layers: AppLayers): EventsKey {
  const view = map.getView();
  const cluster = layers.points.getSource();
  const apply = () => cluster?.setDistance((view.getZoom() ?? 0) >= DECLUSTER_ZOOM ? 0 : CLUSTER_DISTANCE);
  apply();
  return view.on('change:resolution', apply);
}

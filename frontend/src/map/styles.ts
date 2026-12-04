import type { FeatureLike } from 'ol/Feature';
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style';
import type { Category } from '../types';

/**
 * Style objects are cached: OpenLayers calls style functions for every feature on every render, and creating
 * new Style objects each time would allocate thousands of objects per frame with 10k points.
 */

export const CATEGORY_COLORS: Record<Category, string> = {
  Depo: '#E8590C',
  Bayi: '#1C7ED6',
  Musteri: '#2F9E44',
  Ofis: '#7048E8',
};

export const CATEGORY_LETTERS: Record<Category, string> = { Depo: 'D', Bayi: 'B', Musteri: 'M', Ofis: 'O' };

const cache = new Map<string, Style>();

function cached(key: string, create: () => Style): Style {
  let style = cache.get(key);
  if (!style) {
    style = create();
    cache.set(key, style);
  }
  return style;
}

export function categoryStyle(category: Category): Style {
  return cached(`cat:${category}`, () =>
    new Style({
      image: new CircleStyle({
        radius: 10,
        fill: new Fill({ color: CATEGORY_COLORS[category] ?? '#495057' }),
        stroke: new Stroke({ color: '#fff', width: 2 }),
      }),
      text: new Text({
        text: CATEGORY_LETTERS[category] ?? '?',
        font: 'bold 11px system-ui, sans-serif',
        fill: new Fill({ color: '#fff' }),
      }),
    }),
  );
}

function clusterBubble(size: number): Style {
  return cached(`cluster:${size}`, () => {
    const radius = Math.min(12 + Math.log2(size) * 3, 30);
    return new Style({
      image: new CircleStyle({
        radius,
        fill: new Fill({ color: 'rgba(22, 44, 84, 0.92)' }), // navy: readable on OSM and on satellite imagery
        stroke: new Stroke({ color: 'rgba(255, 255, 255, 0.9)', width: 3 }),
      }),
      text: new Text({ text: String(size), font: 'bold 12px system-ui, sans-serif', fill: new Fill({ color: '#fff' }) }),
    });
  });
}

/** Cluster layer style: a single-point cluster is drawn with its point's category style. */
export function clusterStyle(feature: FeatureLike): Style {
  const members = feature.get('features') as FeatureLike[];
  if (members.length === 1) return categoryStyle(members[0].get('category') as Category);
  return clusterBubble(members.length);
}

/** Province boundaries: thin grey outline, transparent fill (still clickable-through), names from zoom ≥ 7. */
const provinceOutline = new Style({
  stroke: new Stroke({ color: 'rgba(73, 80, 87, 0.7)', width: 1 }),
  fill: new Fill({ color: 'rgba(0, 0, 0, 0)' }),
});
const ZOOM_7_RESOLUTION = 1222.99; // EPSG:3857 metres/pixel at zoom 7
export function provinceStyle(feature: FeatureLike, resolution: number): Style | Style[] {
  if (resolution > ZOOM_7_RESOLUTION) return provinceOutline;
  const name = feature.get('name') as string;
  return [
    provinceOutline,
    cached(`province:${name}`, () =>
      new Style({
        text: new Text({
          text: name,
          font: '12px system-ui, sans-serif',
          fill: new Fill({ color: '#343a40' }),
          stroke: new Stroke({ color: 'rgba(255,255,255,0.9)', width: 3 }),
          overflow: true,
        }),
      }),
    ),
  ];
}

/** Sketch layer: the point being added, buffer circles, drawn rectangles/polygons. */
export const sketchStyle = new Style({
  fill: new Fill({ color: 'rgba(28, 126, 214, 0.12)' }),
  stroke: new Stroke({ color: '#1C7ED6', width: 2, lineDash: [6, 4] }),
  image: new CircleStyle({
    radius: 7,
    fill: new Fill({ color: 'rgba(28, 126, 214, 0.35)' }),
    stroke: new Stroke({ color: '#1C7ED6', width: 2 }),
  }),
});

/** Highlight layer: thick red ring around selected / found points (not clustered). */
export const highlightStyle = new Style({
  image: new CircleStyle({
    radius: 16,
    fill: new Fill({ color: 'rgba(224, 49, 49, 0.08)' }),
    stroke: new Stroke({ color: '#E03131', width: 4 }),
  }),
});

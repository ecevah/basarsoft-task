import { useEffect } from 'react';
import type { FeatureLike } from 'ol/Feature';
import type Feature from 'ol/Feature';
import type Geometry from 'ol/geom/Geometry';
import type LineString from 'ol/geom/LineString';
import Point from 'ol/geom/Point';
import type Polygon from 'ol/geom/Polygon';
import Draw from 'ol/interaction/Draw';
import VectorLayer from 'ol/layer/Vector';
import { unByKey } from 'ol/Observable';
import type { ProjectionLike } from 'ol/proj';
import VectorSource from 'ol/source/Vector';
import { getArea, getLength } from 'ol/sphere';
import { Fill, Style, Text } from 'ol/style';
import { useMap } from '../map/useMap';
import { sketchStyle } from '../map/styles';
import { isEditable } from './isEditable';

export type MeasureKind = 'length' | 'area';

const numberFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

export function formatLength(metres: number): string {
  return metres < 1000 ? `${numberFormat.format(metres)} m` : `${numberFormat.format(metres / 1000)} km`;
}

export function formatArea(squareMetres: number): string {
  return squareMetres < 1_000_000
    ? `${numberFormat.format(squareMetres)} m²`
    : `${numberFormat.format(squareMetres / 1_000_000)} km²`;
}

const labelText = new Text({
  font: 'bold 13px system-ui, sans-serif',
  fill: new Fill({ color: '#fff' }),
  backgroundFill: new Fill({ color: 'rgba(28, 126, 214, 0.9)' }),
  padding: [3, 6, 3, 6],
  offsetY: -16,
  overflow: true,
});

/** Shape in the sketch style plus a label: line → at its last vertex, polygon → at an interior point. */
function measureStyle(kind: MeasureKind, projection: ProjectionLike) {
  return (feature: FeatureLike): Style | Style[] => {
    const geometry = feature.getGeometry() as Geometry | undefined; // plain vector features, never RenderFeature
    const type = geometry?.getType();
    // While drawing a polygon, Draw also shows its outline as a LineString: no label on that one.
    const measured = kind === 'length' ? type === 'LineString' : type === 'Polygon';
    if (!geometry || !measured) return sketchStyle;

    // ol/sphere measures on the sphere (geodesic), not in the planar EPSG:3857 metres of the view.
    const label =
      kind === 'length'
        ? formatLength(getLength(geometry, { projection }))
        : formatArea(getArea(geometry, { projection }));
    const anchor =
      kind === 'length'
        ? new Point((geometry as LineString).getLastCoordinate())
        : (geometry as Polygon).getInteriorPoint();
    const text = labelText.clone();
    text.setText(label);
    return [sketchStyle, new Style({ geometry: anchor, text })];
  };
}

/**
 * Geodesic length (LineString) or area (Polygon). Click per vertex, double-click to finish; Backspace removes the
 * last vertex, Esc leaves the tool. The finished measurement stays until the next one starts or the tool is left;
 * the effect's cleanup removes the interaction, the listener and the measurement layer it added.
 */
export function useMeasureTool(kind: MeasureKind | null) {
  const map = useMap()?.map;

  useEffect(() => {
    if (!map || !kind) return;
    const style = measureStyle(kind, map.getView().getProjection());
    const source = new VectorSource<Feature>();
    const layer = new VectorLayer({ source, style });
    const draw = new Draw({ source, type: kind === 'length' ? 'LineString' : 'Polygon', style });
    map.addLayer(layer);
    map.addInteraction(draw);
    const key = draw.on('drawstart', () => source.clear()); // one measurement at a time

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Backspace' || isEditable(event.target)) return;
      event.preventDefault();
      draw.removeLastPoint();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      unByKey(key);
      map.removeInteraction(draw); // also aborts a sketch in progress
      map.removeLayer(layer);
    };
  }, [map, kind]);
}

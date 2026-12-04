import { useEffect } from 'react';
import Feature from 'ol/Feature';
import type Geometry from 'ol/geom/Geometry';
import { useMap } from './useMap';

/** Shows one geometry (EPSG:3857) on the sketch layer, e.g. the buffer circle or the selection rectangle. */
export function useSketchGeometry(geometry: Geometry | null) {
  const source = useMap()?.layers.sketch.getSource();

  useEffect(() => {
    if (!source || !geometry) return;
    const feature = new Feature(geometry);
    source.addFeature(feature);
    return () => source.removeFeature(feature);
  }, [source, geometry]);
}

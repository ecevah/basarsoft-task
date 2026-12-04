import { useEffect } from 'react';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import { useMap } from './useMap';

export interface HighlightTarget {
  id: string;
  x3857: number;
  y3857: number;
}

/**
 * Keeps the highlight layer equal to `targets`: rings drawn on an unclustered layer, so a found point stays
 * visible even while it sits inside a cluster bubble. The effect's cleanup removes exactly what it added.
 */
export function useHighlight(targets: readonly HighlightTarget[]) {
  const source = useMap()?.layers.highlight.getSource();

  useEffect(() => {
    if (!source || targets.length === 0) return;
    const features = targets.map((t) => {
      const feature = new Feature(new Point([t.x3857, t.y3857]));
      feature.setId(t.id);
      return feature;
    });
    source.addFeatures(features);
    return () => features.forEach((f) => source.removeFeature(f));
  }, [source, targets]);
}

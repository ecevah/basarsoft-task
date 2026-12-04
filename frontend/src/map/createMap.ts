import OlMap from 'ol/Map';
import View from 'ol/View';
import { defaults as defaultControls, ScaleLine } from 'ol/control';
import { fromLonLat } from 'ol/proj';
import type { AppLayers } from './layers';

/** Centre and zoom that frame the whole of Turkey on a typical laptop screen. */
export const TURKEY_CENTER = fromLonLat([35.2, 39.0]);
export const TURKEY_ZOOM = 6;

export function createMap(target: HTMLElement, layers: AppLayers): OlMap {
  return new OlMap({
    target,
    layers: [layers.base, layers.provinces, layers.points, layers.sketch, layers.highlight],
    view: new View({ projection: 'EPSG:3857', center: TURKEY_CENTER, zoom: TURKEY_ZOOM }),
    // Scale bar: used to eyeball that a 500 m buffer really is 500 m on the ground.
    controls: defaultControls().extend([new ScaleLine({ units: 'metric' })]),
  });
}

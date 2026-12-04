import { useSyncExternalStore } from 'react';
import type BaseLayer from 'ol/layer/Base';

/** Subscribes to the layer's own `change:visible`, so UI bound to it can never disagree with the map. */
export function useLayerVisible(layer: BaseLayer | undefined): boolean {
  return useSyncExternalStore(
    (notify) => {
      layer?.on('change:visible', notify);
      return () => layer?.un('change:visible', notify);
    },
    () => layer?.getVisible() ?? false,
  );
}

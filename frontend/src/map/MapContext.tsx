import { useState, type ReactNode } from 'react';
import { MapContext, type MapHandles } from './useMap';

/**
 * Lifecycle rules (also in the README):
 *
 * 1. The map is created once, inside <MapView>'s effect, and then put into React *state* via setMap.
 *    A ref alone would not work: changing ref.current does not re-render, so consumers' `useEffect(..., [map])`
 *    would run once with `null` and never again: tools would silently do nothing.
 * 2. The map object itself never changes after creation, so storing it in state costs one extra render, not
 *    one per frame. Layers and sources are created in the same effect and shared through this context.
 * 3. React StrictMode (dev) runs effects mount → unmount → mount. The cleanup calls map.setTarget(undefined)
 *    and dispose(), so the first instance is torn down and only one map is ever attached to the div.
 */

export function MapProvider({ children }: { children: ReactNode }) {
  const [handles, setHandles] = useState<MapHandles | null>(null);
  return <MapContext.Provider value={{ handles, setHandles }}>{children}</MapContext.Provider>;
}

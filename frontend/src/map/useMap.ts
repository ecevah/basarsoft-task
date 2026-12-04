import { createContext, useContext } from 'react';
import type OlMap from 'ol/Map';
import type { AppLayers } from './layers';

export interface MapHandles {
  map: OlMap;
  layers: AppLayers;
}

export interface MapContextValue {
  handles: MapHandles | null;
  setHandles: (handles: MapHandles | null) => void;
}

export const MapContext = createContext<MapContextValue | null>(null);

function useMapContext(): MapContextValue {
  const value = useContext(MapContext);
  if (!value) throw new Error('useMap must be used inside <MapProvider>');
  return value;
}

/** The map and its layers, or null until <MapView> has mounted. Every consumer must handle null. */
export function useMap(): MapHandles | null {
  return useMapContext().handles;
}

/** Only <MapView> registers the map instance. */
export function useRegisterMap(): (handles: MapHandles | null) => void {
  return useMapContext().setHandles;
}

import { useEffect, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { NETWORK_ERROR_MESSAGE } from './api/client';
import { CoordinateBar } from './components/CoordinateBar';
import { Toolbar } from './components/Toolbar';
import { useMap } from './map/useMap';
import { MapView } from './map/MapView';
import { toMapCoordinate } from './map/format';
import { useActiveTool } from './tools/useActiveTool';
import { useAddPointTool } from './tools/useAddPointTool';
import { useMapClick } from './tools/useMapClick';
import type { MapCoordinate } from './types';

export default function App() {
  const { tool, toggle } = useActiveTool();
  const [lastClick, setLastClick] = useState<MapCoordinate | null>(null);
  const addPoint = useAddPointTool(tool === 'addPoint');
  usePointsLoadErrorNotification();

  // One dispatcher for every map click; what a click means depends on the active tool.
  useMapClick((event) => {
    const coordinate = toMapCoordinate(event.coordinate);
    switch (tool) {
      case 'addPoint':
        setLastClick(coordinate);
        addPoint.pick(coordinate);
        break;
      case 'none':
        setLastClick(coordinate);
        break;
      default:
        // buffer / rectangle / polygon tools own their clicks (F3b)
        break;
    }
  });

  return (
    <div className="app">
      <Toolbar tool={tool} onToggle={toggle} />
      <MapView />
      <CoordinateBar lastClick={lastClick} />
    </div>
  );
}

/** The point layer loads itself (bbox strategy); surface load failures instead of showing an empty map. */
function usePointsLoadErrorNotification() {
  const source = useMap()?.layers.pointsSource;
  useEffect(() => {
    if (!source) return;
    const onError = () =>
      notifications.show({ id: 'points-load-error', color: 'red', title: 'Noktalar yüklenemedi', message: NETWORK_ERROR_MESSAGE });
    source.on('featuresloaderror', onError);
    return () => source.un('featuresloaderror', onError);
  }, [source]);
}

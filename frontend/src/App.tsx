import { useCallback, useEffect, useState } from 'react';
import { notifications } from '@mantine/notifications';
import type { FeatureLike } from 'ol/Feature';
import type Point from 'ol/geom/Point';
import { boundingExtent } from 'ol/extent';
import { ApiError, NETWORK_ERROR_MESSAGE } from './api/client';
import { pointsApi } from './api/points';
import { CoordinateBar } from './components/CoordinateBar';
import { notifyError } from './components/notifyError';
import { PointFormModal, type PointFormTarget } from './components/PointFormModal';
import { PointPopup } from './components/PointPopup';
import { QueryModal } from './components/QueryModal';
import { Toolbar } from './components/Toolbar';
import { DECLUSTER_ZOOM } from './map/layers';
import { MapView } from './map/MapView';
import { toMapCoordinate } from './map/format';
import { useHighlight, type HighlightTarget } from './map/useHighlight';
import { useMap } from './map/useMap';
import { useActiveTool, type Tool } from './tools/useActiveTool';
import { useAddPointTool } from './tools/useAddPointTool';
import { useMapClick } from './tools/useMapClick';
import { usePointerCursor } from './tools/usePointerCursor';
import type { MapCoordinate, PointDto } from './types';

export default function App() {
  const handles = useMap();
  const { tool, toggle, reset } = useActiveTool();
  const [lastClick, setLastClick] = useState<MapCoordinate | null>(null);
  const [popupPoint, setPopupPoint] = useState<PointDto | null>(null);
  // Points that share one spot and can no longer be split by zooming; the popup pages through them.
  const [popupGroup, setPopupGroup] = useState<{ ids: string[]; index: number } | null>(null);
  const [editTarget, setEditTarget] = useState<PointFormTarget | null>(null);
  const [queryOpen, setQueryOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<readonly HighlightTarget[]>([]);
  const addPoint = useAddPointTool(tool === 'addPoint');
  usePointerCursor(tool === 'none');
  usePointsLoadErrorNotification();
  useHighlight(highlighted);

  // The form shows either the point being edited or the location just picked with "Add Point".
  const formTarget: PointFormTarget | null =
    editTarget ?? (addPoint.draft ? { mode: 'create', location: addPoint.draft } : null);

  const refreshPoints = useCallback(() => handles?.layers.pointsSource.refresh(), [handles]);

  const openPopup = useCallback(async (ids: string[], index = 0) => {
    try {
      const point = await pointsApi.get(ids[index]);
      setPopupPoint(point);
      setPopupGroup(ids.length > 1 ? { ids, index } : null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        notifications.show({ color: 'yellow', title: 'Kayıt bulunamadı', message: 'Nokta silinmiş olabilir; harita yenilendi.' });
        refreshPoints();
        return;
      }
      notifyError(error, 'Nokta bilgisi alınamadı');
    }
  }, [refreshPoints]);

  const closePopup = useCallback(() => {
    setPopupPoint(null);
    setPopupGroup(null);
  }, []);

  // One dispatcher for every map click; what a click means depends on the active tool.
  useMapClick((event) => {
    if (!handles) return;
    const coordinate = toMapCoordinate(event.coordinate);
    switch (tool) {
      case 'addPoint':
        setLastClick(coordinate);
        addPoint.pick(coordinate);
        return;
      case 'none': {
        const hit = handles.map.forEachFeatureAtPixel(event.pixel, (f) => f, {
          layerFilter: (layer) => layer === handles.layers.points,
          hitTolerance: 4,
        });
        if (!hit) {
          setLastClick(coordinate);
          closePopup();
          setHighlighted([]);
          return;
        }
        const members = hit.get('features') as FeatureLike[];
        const ids = members.map((f) => String(f.getId()));
        // Zoom into a cluster while that can still split it; at the decluster zoom the remaining members share
        // one spot (e.g. force-added duplicates), so open the popup and page through them instead.
        if (members.length === 1 || (handles.map.getView().getZoom() ?? 0) >= DECLUSTER_ZOOM) void openPopup(ids);
        else zoomToCluster(members);
        return;
      }
      default:
        // buffer / rectangle / polygon tools own their clicks (F3b)
        return;
    }
  });

  function zoomToCluster(members: FeatureLike[]) {
    const view = handles!.map.getView();
    const extent = boundingExtent(members.map((f) => (f.getGeometry() as Point).getCoordinates()));
    view.fit(extent, { padding: [60, 60, 60, 60], maxZoom: DECLUSTER_ZOOM, duration: 500 });
  }

  /** Query table row: fly to the point at a zoom where it is drawn on its own, ring it and open its popup. */
  function handleLocate(point: PointDto) {
    setQueryOpen(false);
    setHighlighted([point]);
    setPopupPoint(point);
    setPopupGroup(null);
    const view = handles!.map.getView();
    view.animate({ center: [point.x3857, point.y3857], zoom: Math.max(view.getZoom() ?? 0, DECLUSTER_ZOOM), duration: 800 });
  }

  function handleToggle(next: Tool) {
    closePopup();
    toggle(next);
  }

  function handleSaved(point: PointDto, mode: PointFormTarget['mode']) {
    notifications.show({ color: 'green', title: mode === 'create' ? 'Nokta eklendi' : 'Nokta güncellendi', message: `${point.name} (${point.code})` });
    refreshPoints();
    if (mode === 'create') {
      reset(); // back to 'none'; this also clears the draft marker
    } else {
      setEditTarget(null);
      setPopupPoint(point); // popup follows the point if it was moved
      setPopupGroup(null); // the same-spot group was a snapshot; after an edit it may no longer hold
    }
  }

  function handleFormClose() {
    if (editTarget) setEditTarget(null);
    else addPoint.clear(); // keep "Add Point" active so another location can be picked
  }

  async function handleDelete(point: PointDto) {
    try {
      await pointsApi.remove(point.id);
      notifications.show({ color: 'green', title: 'Nokta silindi', message: `${point.name} (${point.code})` });
      closePopup();
      setHighlighted((targets) => targets.filter((t) => t.id !== point.id));
      refreshPoints();
    } catch (error) {
      notifyError(error, 'Nokta silinemedi');
    }
  }

  return (
    <div className="app">
      <Toolbar tool={tool} onToggle={handleToggle} onQuery={() => setQueryOpen(true)} />
      <MapView>
        <PointPopup
          point={popupPoint}
          group={popupGroup && { index: popupGroup.index, total: popupGroup.ids.length }}
          onPage={(index) => popupGroup && void openPopup(popupGroup.ids, index)}
          onClose={closePopup}
          onEdit={(point) => setEditTarget({ mode: 'edit', point })}
          onDelete={handleDelete}
        />
      </MapView>
      <CoordinateBar lastClick={lastClick} />
      <PointFormModal target={formTarget} onClose={handleFormClose} onSaved={handleSaved} />
      <QueryModal opened={queryOpen} onClose={() => setQueryOpen(false)} onLocate={handleLocate} />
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

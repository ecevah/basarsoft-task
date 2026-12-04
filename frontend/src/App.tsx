import { useCallback, useEffect, useRef, useState } from 'react';
import { notifications } from '@mantine/notifications';
import type { FeatureLike } from 'ol/Feature';
import type Point from 'ol/geom/Point';
import { circular } from 'ol/geom/Polygon';
import type Polygon from 'ol/geom/Polygon';
import { boundingExtent } from 'ol/extent';
import { ApiError, NETWORK_ERROR_MESSAGE } from './api/client';
import { pointsApi } from './api/points';
import { spatialApi } from './api/spatial';
import { CategoryLegend } from './components/CategoryLegend';
import { CoordinateBar } from './components/CoordinateBar';
import { LayerPanel } from './components/LayerPanel';
import { notifyError } from './components/notifyError';
import { saveFile } from './components/saveFile';
import { PointFormModal, type PointFormTarget } from './components/PointFormModal';
import { PointPopup } from './components/PointPopup';
import { QueryModal } from './components/QueryModal';
import { SpatialResultPanel, type SpatialResult } from './components/SpatialResultPanel';
import { ToolHint } from './components/ToolHint';
import { Toolbar } from './components/Toolbar';
import { DECLUSTER_ZOOM } from './map/layers';
import { MapView } from './map/MapView';
import { toMapCoordinate } from './map/format';
import { useHighlight, type HighlightTarget } from './map/useHighlight';
import { useSketchGeometry } from './map/useSketchGeometry';
import { useMap } from './map/useMap';
import { useActiveTool, type Tool } from './tools/useActiveTool';
import { useAddPointTool } from './tools/useAddPointTool';
import { useCrosshairCursor } from './tools/useCrosshairCursor';
import { toGeoJsonPolygon, useDrawSelectTool } from './tools/useDrawSelectTool';
import { useMapClick } from './tools/useMapClick';
import { useMeasureTool } from './tools/useMeasureTool';
import { usePointerCursor } from './tools/usePointerCursor';
import { BUFFER_RADII, type BufferRadius, type MapCoordinate, type PointDto, type SpatialItem } from './types';
import { useIsMobile } from './useIsMobile';

const BUFFER_SNAP_PX = 6;
const AREA_EMPTY_HINT = 'Çizilen alanın içinde nokta yok. Daha geniş bir alan çizmeyi deneyin.';

/** Zero points in a buffer: suggest the next radius, or another spot when already at the largest one. */
function bufferEmptyHint(radius: BufferRadius): string {
  const larger = BUFFER_RADII.find((r) => r > radius);
  return larger
    ? `${radius} m içinde nokta yok. Tampon menüsünden ${larger} m seçin ya da başka bir yere tıklayın.`
    : `${radius} m içinde nokta yok. Başka bir yere tıklayın.`;
}

export default function App() {
  const handles = useMap();
  const { tool, toggle, activate, reset } = useActiveTool();
  const [lastClick, setLastClick] = useState<MapCoordinate | null>(null);
  const [popupPoint, setPopupPoint] = useState<PointDto | null>(null);
  // Points that share one spot and can no longer be split by zooming; the popup pages through them.
  const [popupGroup, setPopupGroup] = useState<{ ids: string[]; index: number } | null>(null);
  const [editTarget, setEditTarget] = useState<PointFormTarget | null>(null);
  const [queryOpen, setQueryOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<readonly HighlightTarget[]>([]);
  const [bufferRadius, setBufferRadius] = useState<BufferRadius>(500);
  // Last buffer/rectangle/polygon query: its shape on the sketch layer, its result in the panel.
  const [spatial, setSpatial] = useState<SpatialResult | null>(null);
  const [spatialShape, setSpatialShape] = useState<Polygon | null>(null);
  const isMobile = useIsMobile();
  const spatialSeq = useRef(0); // only the latest spatial request may write its result
  const addPoint = useAddPointTool(tool === 'addPoint');
  usePointerCursor(tool === 'none');
  usePointsLoadErrorNotification();
  useHighlight(highlighted);
  useSketchGeometry(spatialShape);
  useCrosshairCursor(tool === 'buffer');
  useMeasureTool(tool === 'measureLength' ? 'length' : tool === 'measureArea' ? 'area' : null);
  useDrawSelectTool(tool === 'rectangle' || tool === 'polygon' ? tool : null, (polygon3857) =>
    void runSpatial(tool === 'rectangle' ? 'Dikdörtgen' : 'Poligon', AREA_EMPTY_HINT, polygon3857, () =>
      spatialApi.within(toGeoJsonPolygon(polygon3857)),
    ),
  );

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
        setLastClick(coordinate); // item 7: every map click shows both coordinate systems
        const hit = handles.map.forEachFeatureAtPixel(event.pixel, (f) => f, {
          layerFilter: (layer) => layer === handles.layers.points,
          hitTolerance: 4,
        });
        if (!hit) {
          closePopup();
          if (!spatial) setHighlighted([]); // spatial results keep their rings until "Temizle"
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
      case 'buffer': {
        setLastClick(coordinate);
        // A click on a single point (or a one-point cluster) centres the buffer on that point, not a few metres off it.
        const snapped = singlePointAt(event.pixel, BUFFER_SNAP_PX);
        const center = snapped ? toMapCoordinate((snapped.getGeometry() as Point).getCoordinates()) : coordinate;
        // Geodesic circle (same metres as the server's geography ST_DWithin), drawn in the view projection.
        const circle = circular([center.lon, center.lat], bufferRadius, 64).transform('EPSG:4326', 'EPSG:3857') as Polygon;
        // Keep the circle clear of the result panel: on the right on desktop, the bottom sheet (half height) on mobile.
        const mapHeight = handles.map.getSize()?.[1] ?? 0;
        const padding = isMobile ? [110, 24, mapHeight / 2 + 24, 24] : [80, 380, 80, 80];
        handles.map.getView().fit(circle.getExtent(), { padding, duration: 500 });
        const title = snapped ? `${bufferRadius} m tampon · ${snapped.get('name') as string}` : `${bufferRadius} m tampon`;
        void runSpatial(title, bufferEmptyHint(bufferRadius), circle, () => spatialApi.buffer(center.lon, center.lat, bufferRadius));
        return;
      }
      default:
        // rectangle / polygon / measure: the Draw interaction consumes the clicks; only the coordinate bar is updated
        setLastClick(coordinate);
        return;
    }
  });

  /** The point under the pixel when exactly one is there (a cluster of one counts), else null. */
  function singlePointAt(pixel: number[], tolerance: number): FeatureLike | null {
    const hit = handles!.map.forEachFeatureAtPixel(pixel, (f) => f, {
      layerFilter: (layer) => layer === handles!.layers.points,
      hitTolerance: tolerance,
    });
    const members = hit?.get('features') as FeatureLike[] | undefined;
    return members?.length === 1 ? members[0] : null;
  }

  function zoomToCluster(members: FeatureLike[]) {
    const view = handles!.map.getView();
    const extent = boundingExtent(members.map((f) => (f.getGeometry() as Point).getCoordinates()));
    view.fit(extent, { padding: [60, 60, 60, 60], maxZoom: DECLUSTER_ZOOM, duration: 500 });
  }

  async function runSpatial(title: string, emptyHint: string, shape: Polygon, run: () => Promise<{ items: SpatialItem[] }>) {
    const seq = ++spatialSeq.current;
    closePopup();
    setHighlighted([]);
    setSpatialShape(shape);
    setSpatial({ title, emptyHint, items: null });
    try {
      const { items } = await run();
      if (seq !== spatialSeq.current) return;
      setSpatial({ title, emptyHint, items });
      setHighlighted(items);
    } catch (error) {
      if (seq !== spatialSeq.current) return;
      clearSpatial();
      // e.g. a self-intersecting polygon: the server's validator message is the notification title
      const fieldError = error instanceof ApiError ? Object.values(error.errors)[0]?.[0] : undefined;
      if (fieldError) notifications.show({ color: 'red', title: fieldError, message: 'Lütfen alanı yeniden çizin.' });
      else notifyError(error, 'Mekânsal sorgu başarısız');
    }
  }

  function clearSpatial() {
    spatialSeq.current++; // a request still in flight must not bring the panel back
    setSpatial(null);
    setSpatialShape(null);
    setHighlighted([]);
  }

  async function exportSpatial(items: SpatialItem[]) {
    try {
      const { blob, fileName } = await pointsApi.exportSelection(items.map((i) => i.id));
      saveFile(blob, fileName);
    } catch (error) {
      notifyError(error, 'Dışa aktarma başarısız');
    }
  }

  /** Centre a point at a zoom where it is drawn on its own and open its popup. */
  function flyTo(point: PointDto) {
    setPopupPoint(point);
    setPopupGroup(null);
    const view = handles!.map.getView();
    view.animate({ center: [point.x3857, point.y3857], zoom: Math.max(view.getZoom() ?? 0, DECLUSTER_ZOOM), duration: 800 });
  }

  /** Query table row: fly to the point at a zoom where it is drawn on its own, ring it and open its popup. */
  function handleLocate(point: PointDto) {
    setQueryOpen(false);
    clearSpatial();
    setHighlighted([point]);
    flyTo(point);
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
    else addPoint.clear(); // keep "Nokta ekle" active so another location can be picked
  }

  async function handleDelete(point: PointDto) {
    try {
      await pointsApi.remove(point.id);
      notifications.show({ color: 'green', title: 'Nokta silindi', message: `${point.name} (${point.code})` });
      closePopup();
      setHighlighted((targets) => targets.filter((t) => t.id !== point.id));
      setSpatial((s) => s?.items ? { ...s, items: s.items.filter((i) => i.id !== point.id) } : s);
      refreshPoints();
    } catch (error) {
      notifyError(error, 'Nokta silinemedi');
    }
  }

  return (
    <div className="app">
      <Toolbar
        tool={tool}
        onToggle={handleToggle}
        onQuery={() => setQueryOpen(true)}
        bufferRadius={bufferRadius}
        onBuffer={(radius) => {
          closePopup();
          setBufferRadius(radius);
          activate('buffer');
        }}
      />
      <MapView>
        <PointPopup
          point={popupPoint}
          group={popupGroup && { index: popupGroup.index, total: popupGroup.ids.length }}
          onPage={(index) => popupGroup && void openPopup(popupGroup.ids, index)}
          onClose={closePopup}
          onEdit={(point) => setEditTarget({ mode: 'edit', point })}
          onDelete={handleDelete}
        />
        <CategoryLegend />
        <LayerPanel />
        <ToolHint tool={tool} bufferRadius={bufferRadius} />
        {spatial && <SpatialResultPanel result={spatial} onGoTo={flyTo} onClear={clearSpatial} onExport={exportSpatial} />}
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

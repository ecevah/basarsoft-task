import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActionIcon, Button, CloseButton, Group, Paper, Text } from '@mantine/core';
import { IconChevronLeft, IconChevronRight, IconPencil, IconTrash } from '@tabler/icons-react';
import Overlay from 'ol/Overlay';
import { confirm } from './confirm';
import { useMap } from '../map/useMap';
import { format3857, format4326, formatDateTime } from '../map/format';
import { CATEGORY_COLORS, CATEGORY_LETTERS } from '../map/styles';
import { CATEGORY_LABELS, type PointDto } from '../types';

interface PointPopupProps {
  point: PointDto | null;
  /** Set when several points share this spot: position in the group, for paging. */
  group: { index: number; total: number } | null;
  onPage: (index: number) => void;
  onClose: () => void;
  onEdit: (point: PointDto) => void;
  onDelete: (point: PointDto) => Promise<void>;
}

/**
 * Detail popup anchored to the point with an OpenLayers Overlay. React renders the content through a portal into
 * an element the Overlay owns: OpenLayers moves that element inside its own DOM, so it must not be a node in
 * React's tree, or React and OpenLayers would fight over its parent.
 */
export function PointPopup({ point, group, onPage, onClose, onEdit, onDelete }: PointPopupProps) {
  const map = useMap()?.map;
  // Created once per component instance; independent of the map, so StrictMode can add/remove it safely.
  const [overlay] = useState(
    () =>
      new Overlay({
        element: document.createElement('div'),
        positioning: 'bottom-center',
        offset: [0, -22], // room for the point symbol and the card's tail
        autoPan: { animation: { duration: 250 }, margin: 40 },
        stopEvent: true, // clicks inside the popup do not reach the map
      }),
  );

  useEffect(() => {
    if (!map) return;
    map.addOverlay(overlay);
    return () => {
      map.removeOverlay(overlay);
    };
  }, [map, overlay]);

  useEffect(() => {
    overlay.setPosition(point ? [point.x3857, point.y3857] : undefined);
  }, [overlay, point]);

  if (!point) return null;

  const confirmDelete = () =>
    confirm({
      title: 'Nokta silinsin mi?',
      message: `'${point.name}' silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: () => void onDelete(point),
    });

  return createPortal(
    <Paper shadow="lg" radius="lg" className="point-popup" role="dialog" aria-label={point.name}>
      <div className="popup-head">
        {/* Same symbol as on the map and in the legend. */}
        <span className="category-symbol category-symbol-lg" style={{ background: CATEGORY_COLORS[point.category] }} aria-hidden>
          {CATEGORY_LETTERS[point.category]}
        </span>
        <div className="popup-title">
          <Text fw={700} lh={1.3}>{point.name}</Text>
          <Text size="xs" c="dimmed">
            <span className="popup-code">{point.code}</span> · {CATEGORY_LABELS[point.category]}
          </Text>
        </div>
        <CloseButton size="sm" onClick={onClose} aria-label="Kapat" />
      </div>

      {point.description && <Text size="sm" mt="xs">{point.description}</Text>}

      <dl className="popup-coords">
        <dt>EPSG:4326</dt>
        <dd>{format4326(point.lon, point.lat)}</dd>
        <dt>EPSG:3857</dt>
        <dd>{format3857(point.x3857, point.y3857)}</dd>
      </dl>
      <Text size="xs" c="dimmed">
        Oluşturulma: {formatDateTime(point.createdAt)}
        {point.updatedAt && ` · Güncelleme: ${formatDateTime(point.updatedAt)}`}
      </Text>

      <Group justify="flex-end" gap="xs" mt="sm">
        {group && (
          <Group gap={4} mr="auto" wrap="nowrap">
            <ActionIcon size="sm" variant="default" disabled={group.index === 0} onClick={() => onPage(group.index - 1)} aria-label="Önceki nokta">
              <IconChevronLeft size={14} />
            </ActionIcon>
            <Text size="xs" c="dimmed">{group.index + 1} / {group.total} aynı konumda</Text>
            <ActionIcon size="sm" variant="default" disabled={group.index === group.total - 1} onClick={() => onPage(group.index + 1)} aria-label="Sonraki nokta">
              <IconChevronRight size={14} />
            </ActionIcon>
          </Group>
        )}
        <Button size="xs" variant="default" leftSection={<IconPencil size={14} />} onClick={() => onEdit(point)}>Düzenle</Button>
        <Button size="xs" color="red" variant="light" leftSection={<IconTrash size={14} />} onClick={confirmDelete}>Sil</Button>
      </Group>
    </Paper>,
    overlay.getElement()!,
  );
}

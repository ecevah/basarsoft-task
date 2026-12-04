import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActionIcon, Badge, Button, Group, Paper, Stack, Text } from '@mantine/core';
import Overlay from 'ol/Overlay';
import { confirm } from './confirm';
import { useMap } from '../map/useMap';
import { format3857, format4326 } from '../map/format';
import { CATEGORY_COLORS } from '../map/styles';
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

const dateFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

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
        offset: [0, -14],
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
    <Paper shadow="md" radius="md" p="sm" withBorder className="point-popup" role="dialog" aria-label={point.name}>
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
        <div>
          <Text fw={600} lh={1.3}>{point.name}</Text>
          <Group gap={6} mt={4}>
            <Badge variant="light" color="gray" radius="sm">{point.code}</Badge>
            <Badge color={CATEGORY_COLORS[point.category]} radius="sm">{CATEGORY_LABELS[point.category]}</Badge>
          </Group>
        </div>
        <ActionIcon variant="subtle" color="gray" onClick={onClose} aria-label="Kapat">✕</ActionIcon>
      </Group>

      <Stack gap={2} mt="xs">
        {point.description && <Text size="sm">{point.description}</Text>}
        <Text size="xs" ff="monospace">4326 · {format4326(point.lon, point.lat)}</Text>
        <Text size="xs" ff="monospace">3857 · {format3857(point.x3857, point.y3857)}</Text>
        <Text size="xs" c="dimmed">
          Oluşturulma: {dateFormat.format(new Date(point.createdAt))}
          {point.updatedAt && ` · Güncelleme: ${dateFormat.format(new Date(point.updatedAt))}`}
        </Text>
      </Stack>

      <Group justify="flex-end" gap="xs" mt="sm">
        {group && (
          <Group gap={4} mr="auto" wrap="nowrap">
            <ActionIcon size="sm" variant="default" disabled={group.index === 0} onClick={() => onPage(group.index - 1)} aria-label="Önceki nokta">‹</ActionIcon>
            <Text size="xs" c="dimmed">{group.index + 1} / {group.total} aynı konumda</Text>
            <ActionIcon size="sm" variant="default" disabled={group.index === group.total - 1} onClick={() => onPage(group.index + 1)} aria-label="Sonraki nokta">›</ActionIcon>
          </Group>
        )}
        <Button size="xs" variant="default" onClick={() => onEdit(point)}>Düzenle</Button>
        <Button size="xs" color="red" variant="light" onClick={confirmDelete}>Sil</Button>
      </Group>
    </Paper>,
    overlay.getElement()!,
  );
}

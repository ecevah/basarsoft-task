import { useState } from 'react';
import { Badge, Button, CloseButton, Group, Loader, Paper, ScrollArea, Stack, Text } from '@mantine/core';
import { CATEGORY_COLORS } from '../map/styles';
import { CATEGORY_LABELS, type SpatialItem } from '../types';
import { useIsMobile } from '../useIsMobile';

export interface SpatialResult {
  /** What was asked, e.g. "500 m buffer", "Dikdörtgen", "Poligon". */
  title: string;
  /** null while the request is running. */
  items: SpatialItem[] | null;
  /** What to try next when nothing was found, e.g. a larger buffer radius. */
  emptyHint: string;
}

interface SpatialResultPanelProps {
  result: SpatialResult;
  onGoTo: (item: SpatialItem) => void;
  onClear: () => void;
  onExport: (items: SpatialItem[]) => Promise<void>;
}

const numberFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${numberFormat.format(m / 1000)} km`);

/** Buffer / rectangle / polygon results over the map: count, list (nearest first for buffer), go to, clear. */
export function SpatialResultPanel({ result, onGoTo, onClear, onExport }: SpatialResultPanelProps) {
  const { title, items, emptyHint } = result;
  const [exporting, setExporting] = useState(false);
  const isMobile = useIsMobile();

  async function handleExport(list: SpatialItem[]) {
    setExporting(true);
    try {
      await onExport(list);
    } finally {
      setExporting(false);
    }
  }

  return (
    <Paper className="spatial-panel" shadow="md" radius="md" p="sm" withBorder>
      <Group justify="space-between" wrap="nowrap" mb="xs">
        <div>
          <Text fw={700} size="sm">
            {items ? `${items.length} nokta bulundu` : 'Sorgulanıyor…'}
          </Text>
          <Text size="xs" c="dimmed">
            {title}
          </Text>
        </div>
        <CloseButton onClick={onClear} aria-label="Sonuçları kapat" />
      </Group>

      {!items && <Loader size="sm" />}
      {items && items.length === 0 && (
        <Text size="sm" c="dimmed">
          {emptyHint}
        </Text>
      )}
      {items && items.length > 0 && (
        <ScrollArea.Autosize mah={isMobile ? 'calc(50dvh - 140px)' : 360} type="auto">
          <Stack gap={6}>
            {items.map((item) => (
              <Group key={item.id} justify="space-between" wrap="nowrap" gap="xs" className="spatial-item">
                <div style={{ minWidth: 0 }}>
                  <Text size="sm" fw={600} truncate>
                    {item.name}
                  </Text>
                  <Group gap={6}>
                    <Text size="xs" c="dimmed">
                      {item.code}
                    </Text>
                    <Badge size="xs" variant="light" color={CATEGORY_COLORS[item.category]}>
                      {CATEGORY_LABELS[item.category]}
                    </Badge>
                    {item.distanceMeters !== undefined && (
                      <Text size="xs" c="dimmed">
                        {formatDistance(item.distanceMeters)}
                      </Text>
                    )}
                  </Group>
                </div>
                <Button size="compact-xs" variant="light" onClick={() => onGoTo(item)}>
                  Git
                </Button>
              </Group>
            ))}
          </Stack>
        </ScrollArea.Autosize>
      )}

      <Group justify="flex-end" mt="sm">
        {items && items.length > 0 && (
          <Button size="xs" variant="light" loading={exporting} onClick={() => void handleExport(items)}>
            GeoJSON indir
          </Button>
        )}
        <Button size="xs" variant="default" onClick={onClear}>
          Temizle
        </Button>
      </Group>
    </Paper>
  );
}

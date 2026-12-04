import { Button, Menu, Text, Title } from '@mantine/core';
import {
  IconCircleDashed,
  IconDownload,
  IconMapPinFilled,
  IconMapPinPlus,
  IconPolygon,
  IconRuler2,
  IconSquareDashed,
  IconTable,
} from '@tabler/icons-react';
import { pointsApi } from '../api/points';
import type { Tool } from '../tools/useActiveTool';
import { ICON, toolbarButton } from './toolbarButton';
import { BUFFER_RADII, type BufferRadius } from '../types';

interface ToolbarProps {
  tool: Tool;
  onToggle: (tool: Tool) => void;
  onQuery: () => void;
  bufferRadius: BufferRadius;
  /** Picking a radius selects it and switches the buffer tool on (it stays on when only the radius changes). */
  onBuffer: (radius: BufferRadius) => void;
}

/**
 * Header card above the map. Button labels match the assignment text exactly ("Add Point", "Query Points"); the rest
 * of the UI is Turkish. Tools are grouped: data, spatial selection, measuring; export sits at the far end.
 * "Katmanlar" (Layers) is a map control, in the map's bottom-right corner (LayerPanel).
 */
export function Toolbar({ tool, onToggle, onQuery, bufferRadius, onBuffer }: ToolbarProps) {
  const measuring = tool === 'measureLength' || tool === 'measureArea';
  const bufferLabel = tool === 'buffer' ? `Buffer ${bufferRadius} m` : 'Buffer';
  const measureLabel = tool === 'measureLength' ? 'Measure: uzunluk' : tool === 'measureArea' ? 'Measure: alan' : 'Measure';

  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <span className="toolbar-logo" aria-hidden>
          <IconMapPinFilled size={20} />
        </span>
        <div>
          <Title order={4} className="toolbar-title">
            Nokta Yönetimi
          </Title>
          <Text size="xs" c="dimmed" className="toolbar-subtitle">
            CBS Web Harita
          </Text>
        </div>
      </div>
      <div className="toolbar-tools">
        <Button {...toolbarButton(<IconMapPinPlus {...ICON} />, 'Add Point', tool === 'addPoint')} onClick={() => onToggle('addPoint')} />
        <Button {...toolbarButton(<IconTable {...ICON} />, 'Query Points')} onClick={onQuery} />
        <span className="toolbar-divider" aria-hidden />
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button {...toolbarButton(<IconCircleDashed {...ICON} />, bufferLabel, tool === 'buffer', true)} />
          </Menu.Target>
          <Menu.Dropdown>
            {BUFFER_RADII.map((r) => (
              <Menu.Item key={r} onClick={() => onBuffer(r)} fw={tool === 'buffer' && r === bufferRadius ? 700 : undefined}>
                {r} m
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <Button {...toolbarButton(<IconSquareDashed {...ICON} />, 'Rectangle', tool === 'rectangle')} onClick={() => onToggle('rectangle')} />
        <Button {...toolbarButton(<IconPolygon {...ICON} />, 'Polygon', tool === 'polygon')} onClick={() => onToggle('polygon')} />
        <span className="toolbar-divider" aria-hidden />
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button {...toolbarButton(<IconRuler2 {...ICON} />, measureLabel, measuring, true)} />
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item onClick={() => onToggle('measureLength')} fw={tool === 'measureLength' ? 700 : undefined}>
              Uzunluk
            </Menu.Item>
            <Menu.Item onClick={() => onToggle('measureArea')} fw={tool === 'measureArea' ? 700 : undefined}>
              Alan
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <span className="toolbar-spacer" aria-hidden />
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <Button {...toolbarButton(<IconDownload {...ICON} />, 'Export', undefined, true)} />
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Tüm noktalar</Menu.Label>
            {/* Filtered exports are in the Query Points modal; these links export everything. */}
            <Menu.Item component="a" href={pointsApi.exportUrl({}, 'geojson')}>
              GeoJSON
            </Menu.Item>
            <Menu.Item component="a" href={pointsApi.exportUrl({}, 'csv')}>
              CSV
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
    </header>
  );
}

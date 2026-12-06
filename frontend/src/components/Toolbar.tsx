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
 * Header card above the map. "Add Point" and "Query Points" show the assignment's names, with the Turkish name in
 * aria-label and title; the other labels are Turkish, with the assignment's name ("Buffer", "Rectangle", …) there. Tools are grouped: data, spatial selection, measuring; export
 * sits at the far end. "Katmanlar" (Layers) is a map control, in the map's bottom-right corner (LayerPanel).
 */
export function Toolbar({ tool, onToggle, onQuery, bufferRadius, onBuffer }: ToolbarProps) {
  const measuring = tool === 'measureLength' || tool === 'measureArea';
  const bufferLabel = tool === 'buffer' ? `Tampon ${bufferRadius} m` : 'Tampon';
  const measureLabel = tool === 'measureLength' ? 'Ölçüm: uzunluk' : tool === 'measureArea' ? 'Ölçüm: alan' : 'Ölçüm';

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
        <Button {...toolbarButton(<IconMapPinPlus {...ICON} />, 'Add Point', 'Nokta ekle', tool === 'addPoint')} onClick={() => onToggle('addPoint')} />
        <Button {...toolbarButton(<IconTable {...ICON} />, 'Query Points', 'Noktaları sorgula')} onClick={onQuery} />
        <span className="toolbar-divider" aria-hidden />
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button {...toolbarButton(<IconCircleDashed {...ICON} />, bufferLabel, 'Buffer', tool === 'buffer', true)} />
          </Menu.Target>
          <Menu.Dropdown>
            {BUFFER_RADII.map((r) => (
              <Menu.Item key={r} onClick={() => onBuffer(r)} fw={tool === 'buffer' && r === bufferRadius ? 700 : undefined}>
                {r} m
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <Button {...toolbarButton(<IconSquareDashed {...ICON} />, 'Dikdörtgen', 'Rectangle', tool === 'rectangle')} onClick={() => onToggle('rectangle')} />
        <Button {...toolbarButton(<IconPolygon {...ICON} />, 'Poligon', 'Polygon', tool === 'polygon')} onClick={() => onToggle('polygon')} />
        <span className="toolbar-divider" aria-hidden />
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button {...toolbarButton(<IconRuler2 {...ICON} />, measureLabel, 'Measure', measuring, true)} />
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
            <Button {...toolbarButton(<IconDownload {...ICON} />, 'Dışa aktar', 'Export', undefined, true)} />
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

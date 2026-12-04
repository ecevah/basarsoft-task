import { Button, Group, Menu, Title } from '@mantine/core';
import { pointsApi } from '../api/points';
import type { Tool } from '../tools/useActiveTool';
import { LayerPanel } from './LayerPanel';
import { BUFFER_RADII, type BufferRadius } from '../types';

interface ToolbarProps {
  tool: Tool;
  onToggle: (tool: Tool) => void;
  onQuery: () => void;
  bufferRadius: BufferRadius;
  /** Picking a radius selects it and switches the buffer tool on (it stays on when only the radius changes). */
  onBuffer: (radius: BufferRadius) => void;
}

/** Button labels match the assignment text exactly ("Add Point", "Query Points"); the rest of the UI is Turkish. */
export function Toolbar({ tool, onToggle, onQuery, bufferRadius, onBuffer }: ToolbarProps) {
  const toolButton = (key: Tool, label: string) => (
    <Button
      variant={tool === key ? 'filled' : 'default'}
      aria-pressed={tool === key}
      onClick={() => onToggle(key)}
    >
      {label}
    </Button>
  );

  const measuring = tool === 'measureLength' || tool === 'measureArea';

  return (
    <header className="toolbar">
      <Group gap="sm" wrap="wrap">
        <Title order={4} className="toolbar-title">
          Nokta Yönetimi
        </Title>
        {toolButton('addPoint', 'Add Point')}
        <Button variant="default" onClick={onQuery}>
          Query Points
        </Button>
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button variant={tool === 'buffer' ? 'filled' : 'default'} aria-pressed={tool === 'buffer'}>
              {tool === 'buffer' ? `Buffer ${bufferRadius} m ▾` : 'Buffer ▾'}
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            {BUFFER_RADII.map((r) => (
              <Menu.Item key={r} onClick={() => onBuffer(r)} fw={tool === 'buffer' && r === bufferRadius ? 700 : undefined}>
                {r} m
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        {toolButton('rectangle', 'Rectangle')}
        {toolButton('polygon', 'Polygon')}
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button variant={measuring ? 'filled' : 'default'} aria-pressed={measuring}>
              {tool === 'measureLength' ? 'Measure: uzunluk ▾' : tool === 'measureArea' ? 'Measure: alan ▾' : 'Measure ▾'}
            </Button>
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
        <Menu position="bottom-start" withinPortal>
          <Menu.Target>
            <Button variant="default">Export ▾</Button>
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
        <LayerPanel />
      </Group>
    </header>
  );
}

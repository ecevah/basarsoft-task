import { Button, Group, Menu, Title } from '@mantine/core';
import type { Tool } from '../tools/useActiveTool';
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

  return (
    <header className="toolbar">
      <Group gap="sm" wrap="nowrap">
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
      </Group>
    </header>
  );
}

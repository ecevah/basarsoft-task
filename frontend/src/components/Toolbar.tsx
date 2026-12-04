import { Button, Group, Title } from '@mantine/core';
import type { Tool } from '../tools/useActiveTool';

interface ToolbarProps {
  tool: Tool;
  onToggle: (tool: Tool) => void;
  onQuery: () => void;
}

/** Button labels match the assignment text exactly ("Add Point", "Query Points"); the rest of the UI is Turkish. */
export function Toolbar({ tool, onToggle, onQuery }: ToolbarProps) {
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
      </Group>
    </header>
  );
}

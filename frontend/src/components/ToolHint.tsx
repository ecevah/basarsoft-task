import { Paper, Text } from '@mantine/core';
import type { Tool } from '../tools/useActiveTool';
import type { BufferRadius } from '../types';

/** One line telling the user what the active tool expects; nothing when no tool is active. */
export function ToolHint({ tool, bufferRadius }: { tool: Tool; bufferRadius: BufferRadius }) {
  const text: Record<Tool, string | null> = {
    none: null,
    addPoint: 'Eklemek için haritada bir konuma tıklayın · Esc: çık',
    buffer: `${bufferRadius} m buffer: merkez için haritaya tıklayın · Esc: çık`,
    rectangle: 'Dikdörtgen: bir köşeye, sonra karşı köşeye tıklayın · Esc: iptal',
    polygon: 'Poligon: köşelere tıklayın, çift tıklayarak bitirin · Backspace: son köşeyi geri al · Esc: iptal',
    measureLength: 'Uzunluk ölçümü: noktalara tıklayın, çift tıklayarak bitirin · Backspace: son noktayı geri al · Esc: çık',
    measureArea: 'Alan ölçümü: köşelere tıklayın, çift tıklayarak bitirin · Backspace: son köşeyi geri al · Esc: çık',
  };
  if (!text[tool]) return null;

  return (
    <Paper className="tool-hint" shadow="sm" radius="xl" px="md" py={6}>
      <Text size="sm">{text[tool]}</Text>
    </Paper>
  );
}

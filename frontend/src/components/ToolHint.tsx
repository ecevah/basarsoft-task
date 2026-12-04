import type { Tool } from '../tools/useActiveTool';
import type { BufferRadius } from '../types';

/**
 * One line telling the user what the active tool expects; nothing when no tool is active. A dark pill, so it reads on
 * every basemap; the first part is the instruction, the parts after '·' are the keyboard shortcuts (dimmer).
 */
export function ToolHint({ tool, bufferRadius }: { tool: Tool; bufferRadius: BufferRadius }) {
  const text: Record<Tool, string | null> = {
    none: null,
    addPoint: 'Eklemek için haritada bir konuma tıklayın · Esc: çık',
    buffer: `${bufferRadius} m tampon: merkez için haritaya tıklayın · Esc: çık`,
    rectangle: 'Dikdörtgen: bir köşeye, sonra karşı köşeye tıklayın · Esc: iptal',
    polygon: 'Poligon: köşelere tıklayın, çift tıklayarak bitirin · Backspace: son köşeyi geri al · Esc: iptal',
    measureLength: 'Uzunluk ölçümü: noktalara tıklayın, çift tıklayarak bitirin · Backspace: son noktayı geri al · Esc: çık',
    measureArea: 'Alan ölçümü: köşelere tıklayın, çift tıklayarak bitirin · Backspace: son köşeyi geri al · Esc: çık',
  };
  const hint = text[tool];
  if (!hint) return null;
  const [instruction, ...shortcuts] = hint.split(' · ');

  return (
    <div className="tool-hint" role="status">
      <span>{instruction}</span>
      {shortcuts.map((s) => (
        <span key={s} className="tool-hint-shortcut">
          {s}
        </span>
      ))}
    </div>
  );
}

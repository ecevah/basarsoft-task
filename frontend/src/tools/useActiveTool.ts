import { useCallback, useEffect, useState } from 'react';

export type Tool = 'none' | 'addPoint' | 'buffer' | 'rectangle' | 'polygon' | 'measureLength' | 'measureArea';

/**
 * Exactly one tool is active at a time. Switching tools changes this state; each tool hook reacts to its
 * own `active` flag, so the previous tool's effect cleanup (interactions, listeners, cursor) runs first.
 * Esc returns to 'none'.
 */
export function useActiveTool() {
  const [tool, setTool] = useState<Tool>('none');

  const toggle = useCallback((next: Tool) => setTool((current) => (current === next ? 'none' : next)), []);
  const activate = useCallback((next: Tool) => setTool(next), []);
  const reset = useCallback(() => setTool('none'), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTool('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return { tool, toggle, activate, reset };
}

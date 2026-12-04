import { Paper, Text } from '@mantine/core';
import { useLayerVisible } from '../map/useLayerVisible';
import { useMap } from '../map/useMap';
import { CATEGORY_COLORS, CATEGORY_LETTERS } from '../map/styles';
import { CATEGORIES, CATEGORY_LABELS } from '../types';

/** Bottom-left key for the point symbols (colour + letter, as drawn on the map); hidden with the point layer. */
export function CategoryLegend() {
  const points = useMap()?.layers.points;
  const visible = useLayerVisible(points);
  if (!visible) return null;

  return (
    <Paper className="category-legend" shadow="md" radius="lg" aria-label="Kategori lejantı">
      {CATEGORIES.map((c) => (
        <div key={c} className="legend-row">
          <span className="category-symbol" style={{ background: CATEGORY_COLORS[c] }} aria-hidden>
            {CATEGORY_LETTERS[c]}
          </span>
          <Text size="xs" fw={500}>{CATEGORY_LABELS[c]}</Text>
        </div>
      ))}
    </Paper>
  );
}

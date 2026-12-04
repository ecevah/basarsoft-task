import { useSyncExternalStore } from 'react';
import { Button, Checkbox, Popover, Stack, Text } from '@mantine/core';
import { IconStack2 } from '@tabler/icons-react';
import type BaseLayer from 'ol/layer/Base';
import { LAYER_TITLES, type LayerKey } from '../map/layers';
import { useMap } from '../map/useMap';
import { ICON, toolbarButton } from './toolbarButton';

const LAYER_ORDER: LayerKey[] = ['points', 'provinces', 'osm'];

/** "Layers": one checkbox per user-facing layer (top of the stack first). The OL layer itself holds the state. */
export function LayerPanel() {
  const layers = useMap()?.layers;

  return (
    <Popover position="bottom-end" shadow="md" withinPortal>
      <Popover.Target>
        <Button {...toolbarButton(<IconStack2 {...ICON} />, 'Layers')} disabled={!layers} />
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="xs" c="dimmed" mb={6}>
          Katmanlar
        </Text>
        <Stack gap="xs">
          {layers && LAYER_ORDER.map((key) => <LayerToggle key={key} layer={layers[key]} label={LAYER_TITLES[key]} />)}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

function LayerToggle({ layer, label }: { layer: BaseLayer; label: string }) {
  const visible = useLayerVisible(layer);
  return <Checkbox label={label} checked={visible} onChange={(e) => layer.setVisible(e.currentTarget.checked)} />;
}

/** Subscribes to the layer's own `change:visible`, so the checkbox can never disagree with the map. */
function useLayerVisible(layer: BaseLayer): boolean {
  return useSyncExternalStore(
    (notify) => {
      layer.on('change:visible', notify);
      return () => layer.un('change:visible', notify);
    },
    () => layer.getVisible(),
  );
}

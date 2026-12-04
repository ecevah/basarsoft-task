import { Button, Checkbox, Divider, Popover, Radio, Stack, Text } from '@mantine/core';
import { IconStack2 } from '@tabler/icons-react';
import type BaseLayer from 'ol/layer/Base';
import type TileLayer from 'ol/layer/Tile';
import type TileSource from 'ol/source/Tile';
import { BASEMAP_KEYS, BASEMAP_TITLES, setBasemap, useBasemap, type BasemapKey } from '../map/basemaps';
import { LAYER_TITLES, type LayerKey } from '../map/layers';
import { useLayerVisible } from '../map/useLayerVisible';
import { useMap } from '../map/useMap';
import { ICON, toolbarButton } from './toolbarButton';

const LAYER_ORDER: LayerKey[] = ['points', 'provinces'];

/**
 * "Layers": the basemap as a radio group ("Altlık yok" switches it off) and one checkbox per overlay layer (top of
 * the stack first). The OL layers themselves hold the state.
 */
export function LayerPanel() {
  const layers = useMap()?.layers;

  return (
    <Popover position="bottom-end" shadow="md" withinPortal>
      <Popover.Target>
        <Button {...toolbarButton(<IconStack2 {...ICON} />, 'Layers')} disabled={!layers} />
      </Popover.Target>
      <Popover.Dropdown>
        {layers && (
          <>
            <Text size="xs" c="dimmed" mb={6}>
              Katmanlar
            </Text>
            <Stack gap="xs">
              {LAYER_ORDER.map((key) => (
                <LayerToggle key={key} layer={layers[key]} label={LAYER_TITLES[key]} />
              ))}
            </Stack>
            <Divider my="sm" />
            <BasemapPicker layer={layers.base} />
          </>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

function LayerToggle({ layer, label }: { layer: BaseLayer; label: string }) {
  const visible = useLayerVisible(layer);
  return <Checkbox label={label} checked={visible} onChange={(e) => layer.setVisible(e.currentTarget.checked)} />;
}

function BasemapPicker({ layer }: { layer: TileLayer<TileSource> }) {
  const basemap = useBasemap(layer);
  return (
    <Radio.Group label="Altlık" size="sm" value={basemap} onChange={(value) => setBasemap(layer, value as BasemapKey)}>
      <Stack gap="xs" mt={6}>
        {BASEMAP_KEYS.map((key) => (
          <Radio key={key} value={key} label={BASEMAP_TITLES[key]} />
        ))}
      </Stack>
    </Radio.Group>
  );
}

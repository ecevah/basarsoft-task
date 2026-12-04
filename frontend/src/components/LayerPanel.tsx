import { Checkbox, Divider, Popover, Stack, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { IconCheck, IconMapOff, IconStack2 } from '@tabler/icons-react';
import type BaseLayer from 'ol/layer/Base';
import type TileLayer from 'ol/layer/Tile';
import type TileSource from 'ol/source/Tile';
import { BASEMAP_KEYS, BASEMAP_THUMBNAILS, BASEMAP_TITLES, setBasemap, useBasemap, type BasemapKey } from '../map/basemaps';
import { LAYER_TITLES, type LayerKey } from '../map/layers';
import { useLayerVisible } from '../map/useLayerVisible';
import { useMap } from '../map/useMap';

const LAYER_ORDER: LayerKey[] = ['points', 'provinces'];

/**
 * "Katmanlar" (the assignment's "Layers") in the map's bottom-right corner: an icon button, styled like the zoom
 * control, opens a card with one checkbox per overlay layer (top of the stack first) and the basemaps as preview
 * squares, named on hover. The OL layers themselves hold the state.
 */
export function LayerPanel() {
  const layers = useMap()?.layers;
  const basemap = useBasemap(layers?.base);
  if (!layers) return null;

  return (
    <Popover position="top-end" offset={10} withinPortal>
      <Popover.Target>
        <UnstyledButton className="layers-trigger" aria-label="Katmanlar (Layers)" title="Katmanlar (Layers)">
          <IconStack2 size={20} stroke={1.8} aria-hidden />
        </UnstyledButton>
      </Popover.Target>
      <Popover.Dropdown p="md">
        <Text className="panel-label" mb={8}>
          Katmanlar
        </Text>
        <Stack gap="xs">
          {LAYER_ORDER.map((key) => (
            <LayerToggle key={key} layer={layers[key]} label={LAYER_TITLES[key]} />
          ))}
        </Stack>
        <Divider my="sm" />
        <BasemapPicker layer={layers.base} current={basemap} />
      </Popover.Dropdown>
    </Popover>
  );
}

function LayerToggle({ layer, label }: { layer: BaseLayer; label: string }) {
  const visible = useLayerVisible(layer);
  return <Checkbox label={label} checked={visible} onChange={(e) => layer.setVisible(e.currentTarget.checked)} />;
}

/** One square per basemap; the selected one is ringed and named under the row (touch screens have no hover). */
function BasemapPicker({ layer, current }: { layer: TileLayer<TileSource>; current: BasemapKey }) {
  return (
    <>
      <Text className="panel-label" mb={8} id="basemap-label">
        Altlık
      </Text>
      <div className="basemap-grid" role="group" aria-labelledby="basemap-label">
        {BASEMAP_KEYS.map((key) => (
          <Tooltip key={key} label={BASEMAP_TITLES[key]} withinPortal openDelay={150}>
            <UnstyledButton
              className="basemap-option"
              aria-label={BASEMAP_TITLES[key]}
              aria-pressed={key === current}
              onClick={() => setBasemap(layer, key)}
            >
              <BasemapPreview basemap={key} />
              {key === current && (
                <span className="basemap-check" aria-hidden>
                  <IconCheck size={12} stroke={3} />
                </span>
              )}
            </UnstyledButton>
          </Tooltip>
        ))}
      </div>
      <Text size="xs" c="dimmed" mt={8}>
        {BASEMAP_TITLES[current]}
      </Text>
    </>
  );
}

function BasemapPreview({ basemap }: { basemap: BasemapKey }) {
  if (basemap === 'none')
    return (
      <span className="basemap-thumb basemap-thumb-none" aria-hidden>
        <IconMapOff size={20} stroke={1.6} />
      </span>
    );
  return <img className="basemap-thumb" src={BASEMAP_THUMBNAILS[basemap]} alt="" loading="lazy" draggable={false} />;
}

import { useState } from 'react';
import { Alert, Button, Group, Modal, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { fromLonLat } from 'ol/proj';
import { ApiError } from '../api/client';
import { isDuplicateCode, nearDuplicateOf, pointsApi } from '../api/points';
import { format3857, format4326 } from '../map/format';
import { CATEGORIES, CATEGORY_LABELS, type Category, type MapCoordinate, type PointDto, type PointRequest } from '../types';
import { MESSAGES, pointRules } from '../validation';
import { confirm } from './confirm';
import { notifyError } from './notifyError';
import { useIsMobile } from '../useIsMobile';

/** One form for both flows: create (location picked on the map) and edit (opened from the popup). */
export type PointFormTarget = { mode: 'create'; location: MapCoordinate } | { mode: 'edit'; point: PointDto };

interface PointFormModalProps {
  target: PointFormTarget | null;
  onClose: () => void;
  onSaved: (point: PointDto, mode: PointFormTarget['mode']) => void;
}

export function PointFormModal({ target, onClose, onSaved }: PointFormModalProps) {
  // Keep the last target while the modal animates closed, so its title and body don't switch mid-fade.
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const current = target ?? shown;
  const isMobile = useIsMobile();

  return (
    <Modal
      opened={target !== null}
      onClose={onClose}
      onExitTransitionEnd={() => setShown(null)}
      title={current?.mode === 'edit' ? 'Noktayı düzenle' : 'Yeni nokta'}
      size="lg"
      centered
      fullScreen={isMobile}
    >
      {current && (
        // key: a different target mounts a fresh form instead of reusing the previous values
        <PointForm
          key={current.mode === 'edit' ? current.point.id : `${current.location.x3857},${current.location.y3857}`}
          target={current}
          onCancel={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

interface FormValues {
  name: string;
  code: string;
  description: string;
  category: string | null;
  lon: number | string;
  lat: number | string;
}

function initialValues(target: PointFormTarget): FormValues {
  if (target.mode === 'create') {
    const { lon, lat } = target.location;
    return { name: '', code: '', description: '', category: null, lon: round(lon, 7), lat: round(lat, 7) };
  }
  const p = target.point;
  return { name: p.name, code: p.code, description: p.description ?? '', category: p.category, lon: p.lon, lat: p.lat };
}

function PointForm({ target, onCancel, onSaved }: { target: PointFormTarget; onCancel: () => void; onSaved: PointFormModalProps['onSaved'] }) {
  const form = useForm<FormValues>({
    mode: 'controlled',
    initialValues: initialValues(target),
    validate: pointRules,
    validateInputOnBlur: true,
  });
  const [saving, setSaving] = useState(false);
  // Save is enabled for the first attempt so an empty submit shows every field error;
  // after that it stays disabled until the form is valid.
  const [attempted, setAttempted] = useState(false);
  const isCreate = target.mode === 'create';

  async function save(values: FormValues, force: boolean) {
    const body: PointRequest = {
      name: values.name.trim(),
      code: values.code.trim(),
      description: values.description.trim() || null,
      category: values.category as Category,
      lon: Number(values.lon),
      lat: Number(values.lat),
    };

    setSaving(true);
    try {
      const saved = isCreate ? await pointsApi.create(body, force) : await pointsApi.update(target.point.id, body, force);
      onSaved(saved, target.mode);
    } catch (error) {
      handleSaveError(error, values);
    } finally {
      setSaving(false);
    }
  }

  function handleSaveError(error: unknown, values: FormValues) {
    const nearest = nearDuplicateOf(error);
    if (nearest && error instanceof ApiError) {
      confirm({
        title: 'Yakında kayıtlı nokta var',
        message: `${error.detail} ${isCreate ? 'Yine de eklensin mi?' : 'Yine de kaydedilsin mi?'}`,
        confirmLabel: isCreate ? 'Yine de ekle' : 'Yine de kaydet',
        onConfirm: () => void save(values, true),
      });
      return;
    }
    if (isDuplicateCode(error)) {
      form.setFieldError('code', MESSAGES.codeTaken);
      return;
    }
    if (error instanceof ApiError && error.status === 400 && Object.keys(error.errors).length > 0) {
      // Server-side field errors use the same camelCase names as the form fields.
      form.setErrors(Object.fromEntries(Object.entries(error.errors).map(([field, messages]) => [field, messages[0]])));
      return;
    }
    notifyError(error, 'Nokta kaydedilemedi');
  }

  const lon = Number(form.values.lon);
  const lat = Number(form.values.lat);
  const coordinatesValid = pointRules.lon(form.values.lon) === null && pointRules.lat(form.values.lat) === null;
  const [x3857, y3857] = coordinatesValid ? fromLonLat([lon, lat]) : [NaN, NaN];

  return (
    <form
      noValidate
      onSubmit={form.onSubmit(
        (values) => void save(values, false),
        () => setAttempted(true),
      )}
    >
      <Stack gap="sm">
        <TextInput label="Ad" placeholder="Örn. Ankara Depo" withAsterisk data-autofocus {...form.getInputProps('name')} />
        <SimpleGrid cols={2}>
          <TextInput label="Numara / Kod" placeholder="Örn. D-001" withAsterisk {...form.getInputProps('code')} />
          <Select
            label="Kategori"
            placeholder="Seçiniz"
            withAsterisk
            data={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            allowDeselect={false}
            {...form.getInputProps('category')}
          />
        </SimpleGrid>
        <Textarea label="Açıklama" autosize minRows={2} maxRows={5} {...form.getInputProps('description')} />

        {isCreate ? (
          <Alert variant="light" color="gray" title="Seçilen konum" p="xs">
            <Text size="sm" ff="monospace">EPSG:4326 · {format4326(lon, lat)}</Text>
            <Text size="sm" ff="monospace">EPSG:3857 · {format3857(x3857, y3857)}</Text>
          </Alert>
        ) : (
          <>
            <SimpleGrid cols={2}>
              <NumberInput label="Boylam (EPSG:4326)" decimalScale={7} step={0.0001} withAsterisk {...form.getInputProps('lon')} />
              <NumberInput label="Enlem (EPSG:4326)" decimalScale={7} step={0.0001} withAsterisk {...form.getInputProps('lat')} />
            </SimpleGrid>
            <Text size="xs" c="dimmed" ff="monospace">
              EPSG:3857 · {coordinatesValid ? format3857(x3857, y3857) : '—'} (önizleme; kayıtta sunucu hesaplar)
            </Text>
          </>
        )}

        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onCancel} disabled={saving}>
            Vazgeç
          </Button>
          <Button type="submit" loading={saving} disabled={attempted && !form.isValid()}>
            Kaydet
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Group, Loader, Modal, Pagination, Select, SimpleGrid, Skeleton, Stack, Table, Text, TextInput, UnstyledButton } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconChevronDown, IconChevronUp, IconDownload, IconSelector } from '@tabler/icons-react';
import { pointsApi, type PointQuery } from '../api/points';
import { ApiError, NETWORK_ERROR_MESSAGE } from '../api/client';
import { formatDateTime } from '../map/format';
import { CATEGORY_COLORS } from '../map/styles';
import { useIsMobile } from '../useIsMobile';
import { CATEGORIES, CATEGORY_LABELS, type Category, type PagedResult, type PointDto } from '../types';

type SortField = NonNullable<PointQuery['sort']>;

const PAGE_SIZE = 20;
const SKELETON_ROWS = 8;
const COLUMNS = 6;
const DEBOUNCE_MS = 300;

interface QueryModalProps {
  opened: boolean;
  onClose: () => void;
  /** Row click: the modal closes and the map flies to the point. */
  onLocate: (point: PointDto) => void;
}

/**
 * "Query Points": filters, sorting and paging all run on the server (GET /api/points), so the table stays fast with
 * 10k rows. The query state lives here, outside the Modal's children, so it survives closing the modal to look at a
 * point and opening it again.
 */
export function QueryModal({ opened, onClose, onLocate }: QueryModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [sort, setSort] = useState<{ field: SortField; dir: 'asc' | 'desc' }>({ field: 'createdAt', dir: 'desc' });
  const [page, setPage] = useState(1);
  const isMobile = useIsMobile();
  const [debouncedName] = useDebouncedValue(name.trim(), DEBOUNCE_MS);
  const [debouncedCode] = useDebouncedValue(code.trim(), DEBOUNCE_MS);

  const query: PointQuery = {
    name: debouncedName,
    code: debouncedCode,
    category,
    sort: sort.field,
    dir: sort.dir,
    page,
    pageSize: PAGE_SIZE,
  };
  const queryKey = JSON.stringify(query);

  // The answer is stored with the query it belongs to: "loading" is simply "the answer is for another query",
  // and a slow response for an old query can never overwrite a newer one.
  const [result, setResult] = useState<{ key: string; data?: PagedResult<PointDto>; error?: string } | null>(null);
  const loading = opened && result?.key !== queryKey;

  useEffect(() => {
    if (!opened) return;
    let current = true;
    pointsApi
      .list(JSON.parse(queryKey) as PointQuery)
      .then((data) => current && setResult({ key: queryKey, data }))
      .catch((error: unknown) => {
        if (!current) return;
        const message =
          error instanceof ApiError
            ? error.isNetworkError ? NETWORK_ERROR_MESSAGE : (error.detail ?? error.title ?? `HTTP ${error.status}`)
            : String(error);
        setResult({ key: queryKey, error: message });
      });
    return () => {
      current = false;
    };
  }, [opened, queryKey]);

  // A new filter starts from page 1; set in the change handlers, not in an effect.
  const filterChanged = () => setPage(1);

  function toggleSort(field: SortField) {
    setSort((s) => (s.field === field ? { field, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'asc' }));
    setPage(1);
  }

  const data = result?.data;
  const hasFilters = Boolean(name.trim() || code.trim() || category);

  function clearFilters() {
    setName('');
    setCode('');
    setCategory(null);
    setPage(1);
  }
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  const header = (field: SortField | null, label: string) => (
    <Table.Th>
      {field ? (
        <UnstyledButton onClick={() => toggleSort(field)} className="sort-button" aria-label={`${label} sütununa göre sırala`}>
          {label}
          {sort.field !== field ? (
            <IconSelector size={14} className="sort-idle" />
          ) : sort.dir === 'asc' ? (
            <IconChevronUp size={14} />
          ) : (
            <IconChevronDown size={14} />
          )}
        </UnstyledButton>
      ) : (
        label
      )}
    </Table.Th>
  );

  return (
    <Modal opened={opened} onClose={onClose} title="Noktaları sorgula" size="xl" centered fullScreen={isMobile}>
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm" verticalSpacing={6} mb="sm">
        <TextInput
          label="Ad"
          placeholder="Ada göre filtrele"
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
            filterChanged();
          }}
        />
        <TextInput
          label="Numara / Kod"
          placeholder="Koda göre ara"
          value={code}
          onChange={(e) => {
            setCode(e.currentTarget.value);
            filterChanged();
          }}
        />
        <Select
          label="Kategori"
          placeholder="Tümü"
          clearable
          data={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
          value={category}
          onChange={(value) => {
            setCategory(value as Category | null);
            filterChanged();
          }}
        />
      </SimpleGrid>

      {result?.error && result.key === queryKey && (
        <Alert color="red" title="Sorgu başarısız" mb="sm">
          {result.error}
        </Alert>
      )}

      <Table.ScrollContainer minWidth={640} mah={isMobile ? 'calc(100dvh - 420px)' : 420}>
        <Table highlightOnHover stickyHeader verticalSpacing="xs" className="query-table">
          <Table.Thead>
            <Table.Tr>
              {header('name', 'Ad')}
              {header('code', 'Numara')}
              {header('category', 'Kategori')}
              {header(null, 'Enlem')}
              {header(null, 'Boylam')}
              {header('createdAt', 'Oluşturulma Tarihi')}
            </Table.Tr>
          </Table.Thead>
          {/* First load: skeleton rows. Later loads keep the previous page, dimmed, so the table does not jump. */}
          <Table.Tbody style={{ opacity: loading && data ? 0.5 : 1 }} aria-busy={loading}>
            {loading &&
              !data &&
              Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <Table.Tr key={`skeleton-${row}`}>
                  {Array.from({ length: COLUMNS }, (_, col) => (
                    <Table.Td key={col}>
                      <Skeleton height={14} radius="sm" />
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
            {data?.items.map((p) => (
              <Table.Tr key={p.id} onClick={() => onLocate(p)} style={{ cursor: 'pointer' }} title="Haritada göster">
                <Table.Td>{p.name}</Table.Td>
                <Table.Td>{p.code}</Table.Td>
                <Table.Td>
                  <Badge color={CATEGORY_COLORS[p.category]} variant="light">
                    {CATEGORY_LABELS[p.category]}
                  </Badge>
                </Table.Td>
                <Table.Td>{p.lat.toFixed(6)}</Table.Td>
                <Table.Td>{p.lon.toFixed(6)}</Table.Td>
                <Table.Td>{formatDateTime(p.createdAt)}</Table.Td>
              </Table.Tr>
            ))}
            {data && !loading && data.items.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={COLUMNS}>
                  <Stack align="center" gap={6} py="md">
                    <Text c="dimmed" ta="center">
                      {hasFilters ? 'Filtreye uyan nokta yok.' : 'Henüz nokta yok. "Nokta ekle" ile haritaya tıklayarak ekleyebilirsiniz.'}
                    </Text>
                    {hasFilters && (
                      <Button size="xs" variant="light" onClick={clearFilters}>
                        Filtreleri temizle
                      </Button>
                    )}
                  </Stack>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>

      <Group justify="space-between" mt="sm">
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            {data ? `Toplam ${data.total} kayıt` : ' '}
          </Text>
          {loading && <Loader size="xs" />}
        </Group>
        <Pagination size="sm" total={totalPages} value={page} onChange={setPage} />
        <Group gap="xs">
          {/* Plain links: the browser downloads the file the server names (Content-Disposition). */}
          <Button component="a" href={pointsApi.exportUrl(query, 'geojson')} size="xs" variant="default" leftSection={<IconDownload size={14} />}>
            GeoJSON indir
          </Button>
          <Button component="a" href={pointsApi.exportUrl(query, 'csv')} size="xs" variant="default" leftSection={<IconDownload size={14} />}>
            CSV indir
          </Button>
        </Group>
      </Group>
    </Modal>
  );
}

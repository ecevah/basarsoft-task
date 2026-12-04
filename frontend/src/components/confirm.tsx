import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';

/**
 * Confirmation dialogs open on top of other modals (e.g. the near-duplicate question over the point form).
 * Mantine modals share the default z-index 200 and the confirm's portal can come first in the DOM, so without
 * a higher z-index it would render *behind* the form.
 */
const CONFIRM_Z_INDEX = 400;

export function confirm(options: {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  modals.openConfirmModal({
    title: options.title,
    children: <Text size="sm">{options.message}</Text>,
    labels: { confirm: options.confirmLabel, cancel: 'Vazgeç' },
    confirmProps: options.danger ? { color: 'red' } : undefined,
    zIndex: CONFIRM_Z_INDEX,
    centered: true,
    onConfirm: options.onConfirm,
  });
}

import { notifications } from '@mantine/notifications';
import { ApiError, NETWORK_ERROR_MESSAGE } from '../api/client';

/** Generic error toast for failures that are not shown next to a form field. */
export function notifyError(error: unknown, fallbackTitle = 'İşlem tamamlanamadı') {
  if (error instanceof ApiError) {
    notifications.show({
      color: 'red',
      title: error.isNetworkError ? NETWORK_ERROR_MESSAGE : (error.title ?? fallbackTitle),
      message: error.isNetworkError ? 'İstek gönderilemedi.' : (error.detail ?? `HTTP ${error.status}`),
    });
    return;
  }
  notifications.show({ color: 'red', title: fallbackTitle, message: error instanceof Error ? error.message : String(error) });
}

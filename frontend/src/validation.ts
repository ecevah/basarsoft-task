import { CATEGORIES } from './types';

/**
 * Client-side mirror of the backend rules (SPEC §5.1, PointRequestValidator). The backend stays the source of
 * truth: anything that slips past these rules still comes back as a 400 with field errors and is shown the same way.
 */

export const WEB_MERCATOR_MAX_LAT = 85.0511287798066;

export const MESSAGES = {
  name: 'Nokta adı 2–100 karakter olmalıdır.',
  codeFormat: 'Kod sadece harf, rakam, - ve _ içerebilir.',
  codeLength: 'Kod 1–50 karakter olmalıdır.',
  codeTaken: 'Bu kod zaten kullanılıyor.',
  description: 'Açıklama en fazla 500 karakter olabilir.',
  category: 'Geçerli bir kategori seçiniz.',
  lon: 'Boylam -180 ile 180 arasında olmalıdır.',
  lat: 'Enlem -85.0511 ile 85.0511 arasında olmalıdır (Web Mercator sınırı).',
} as const;

const CODE_PATTERN = /^[A-Za-z0-9_-]+$/;

export const pointRules = {
  name: (value: string) => {
    const length = value.trim().length;
    return length >= 2 && length <= 100 ? null : MESSAGES.name;
  },
  code: (value: string) => {
    const code = value.trim();
    if (code.length < 1 || code.length > 50) return MESSAGES.codeLength;
    return CODE_PATTERN.test(code) ? null : MESSAGES.codeFormat;
  },
  description: (value: string) => (value.length <= 500 ? null : MESSAGES.description),
  category: (value: string | null) => (value && (CATEGORIES as readonly string[]).includes(value) ? null : MESSAGES.category),
  lon: (value: number | string) => (typeof value === 'number' && value >= -180 && value <= 180 ? null : MESSAGES.lon),
  lat: (value: number | string) =>
    typeof value === 'number' && Math.abs(value) <= WEB_MERCATOR_MAX_LAT ? null : MESSAGES.lat,
};

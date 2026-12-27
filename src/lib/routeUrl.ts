export const GOOGLE_MAPS_DIR_PREFIX = 'https://www.google.com/maps/dir/';

export const CANONICAL_STORE_MAP_ORIGIN =
  'Hacienda La Palma 101, Rincón de la Hacienda, 67168 Guadalupe, N.L., México';

const COORDS_RE = /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/;

export function formatStoreRouteOrigin(
  address: string,
  explicitOrigin?: string
): string {
  const custom = (explicitOrigin ?? '').trim();
  if (custom) {
    const coordsMatch = custom.match(COORDS_RE);
    if (coordsMatch) {
      return `${coordsMatch[1]},${coordsMatch[2]}`;
    }
    return custom;
  }

  const trimmed = address.trim();
  if (!trimmed) return CANONICAL_STORE_MAP_ORIGIN;

  const coordsMatch = trimmed.match(COORDS_RE);
  if (coordsMatch) {
    return `${coordsMatch[1]},${coordsMatch[2]}`;
  }

  const normalized = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Ensure the Hacienda La Palma branch resolves accurately in Google Maps
  // (using the official SEPOMEX postal code and dropping the attached "A" suffix
  // that causes geocoders to misplace the pin).
  if (
    normalized.includes('hacienda la palma') &&
    normalized.includes('rincon de la hacienda') &&
    normalized.includes('guadalupe')
  ) {
    return CANONICAL_STORE_MAP_ORIGIN;
  }

  return trimmed;
}

export function buildDeliveryRouteUrl(
  originAddress: string,
  destinationAddress: string
): string {
  const origin = originAddress.trim();
  const destination = destinationAddress.trim();
  if (!origin || !destination) return '';

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: 'driving',
  });

  return `${GOOGLE_MAPS_DIR_PREFIX}?${params.toString()}`;
}

export function sanitizeDeliveryRouteUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (
    trimmed.length > 0 &&
    trimmed.length <= 600 &&
    trimmed.startsWith(GOOGLE_MAPS_DIR_PREFIX)
  ) {
    return trimmed;
  }
  return '';
}

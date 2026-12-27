export const GOOGLE_MAPS_DIR_PREFIX = 'https://www.google.com/maps/dir/';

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

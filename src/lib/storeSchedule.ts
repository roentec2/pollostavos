import type { ProductItem, StoreInfo } from '../types';

export interface StoreOpenStatus {
  isOpen: boolean;
  label: string;
  detail: string;
  currentTimeLabel: string;
}

export interface PromoAvailability {
  isActive: boolean;
  isWednesdayOnly: boolean;
  reason?: string;
}

const STORE_TIMEZONE = 'America/Monterrey';

function parseTimeTokenToMinutes(raw: string): number | null {
  const match = raw
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const meridiem = (match[3] || '').replace(/\./g, '').toLowerCase();

  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  if (meridiem === 'pm') {
    if (hours < 12) hours += 12;
  } else if (meridiem === 'am') {
    if (hours === 12) hours = 0;
  }

  if (hours < 0 || hours > 23) return null;
  return hours * 60 + minutes;
}

function parseHoursRange(rawText: string): { openMin: number; closeMin: number } | null {
  const normalized = rawText.replace(/\u2013|\u2014/g, '-').trim();
  const parts = normalized.split(/\s*(?:-|\bhasta\b|\ba\b(?!\.?\s*m\.?\b))\s*/i);
  if (parts.length < 2) return null;

  const openMin = parseTimeTokenToMinutes(parts[0]);
  const closeMin = parseTimeTokenToMinutes(parts[1]);
  if (openMin === null || closeMin === null || openMin === closeMin) {
    return null;
  }
  return { openMin, closeMin };
}

function getMonterreyClock(now: Date): { totalMinutes: number; formatted: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: STORE_TIMEZONE,
      hour: 'numeric',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours());
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? now.getMinutes());
    const hour = hourRaw === 24 ? 0 : hourRaw;

    const formatted = new Intl.DateTimeFormat('es-MX', {
      timeZone: STORE_TIMEZONE,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(now);

    return {
      totalMinutes: hour * 60 + minute,
      formatted,
    };
  } catch {
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      totalMinutes: hour * 60 + minute,
      formatted: `${hour}:${String(minute).padStart(2, '0')}`,
    };
  }
}

export function isWednesdayInMonterrey(now = new Date()): boolean {
  try {
    const weekday = new Intl.DateTimeFormat('en-US', {
      timeZone: STORE_TIMEZONE,
      weekday: 'short',
    }).format(now);
    return weekday.toLowerCase().startsWith('wed');
  } catch {
    return now.getDay() === 3;
  }
}

function normalizePromoText(value?: string): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getPromoAvailability(
  item: Pick<ProductItem, 'id' | 'name' | 'badge'>,
  now = new Date()
): PromoAvailability {
  const idNorm = normalizePromoText(item.id);
  const nameNorm = normalizePromoText(item.name);
  const badgeNorm = normalizePromoText(item.badge);

  const isWednesdayPromo =
    idNorm === 'promo-pollo-y-medio' ||
    badgeNorm.includes('miercoles') ||
    (nameNorm.includes('pollo y medio') && !badgeNorm.includes('todos'));

  if (!isWednesdayPromo) {
    return { isActive: true, isWednesdayOnly: false };
  }

  if (isWednesdayInMonterrey(now)) {
    return { isActive: true, isWednesdayOnly: true };
  }

  return {
    isActive: false,
    isWednesdayOnly: true,
    reason: 'Solo disponible los miércoles',
  };
}

export function getStoreOpenStatus(storeInfo: StoreInfo, now = new Date()): StoreOpenStatus {
  const clock = getMonterreyClock(now);
  const manualLabel = (storeInfo.statusLabel || '').trim();

  // Respect explicit manual closure set in Google Sheets (e.g. "Cerrado por hoy")
  if (/(cerrad|descans|vacacion|suspendid)/i.test(manualLabel)) {
    return {
      isOpen: false,
      label: manualLabel,
      detail: `Horario habitual: ${storeInfo.hours}`,
      currentTimeLabel: clock.formatted,
    };
  }

  const parsed =
    parseHoursRange(storeInfo.hours) ??
    parseHoursRange(storeInfo.hoursShort) ?? {
      openMin: 11 * 60, // 11:00 AM
      closeMin: 19 * 60, // 7:00 PM
    };

  const isOpen =
    parsed.openMin < parsed.closeMin
      ? clock.totalMinutes >= parsed.openMin && clock.totalMinutes < parsed.closeMin
      : clock.totalMinutes >= parsed.openMin || clock.totalMinutes < parsed.closeMin;

  if (isOpen) {
    return {
      isOpen: true,
      label: 'Abierto ahora',
      detail: `Atendemos hoy de ${storeInfo.hours}`,
      currentTimeLabel: clock.formatted,
    };
  }

  return {
    isOpen: false,
    label: 'Cerrado',
    detail: `Nuestro horario es de ${storeInfo.hours}`,
    currentTimeLabel: clock.formatted,
  };
}

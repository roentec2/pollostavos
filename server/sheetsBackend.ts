import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CATALOG_DATA,
  parseSheetTablesToCatalog,
} from '../src/data/menuData.ts';
import type { RawSheetTables } from '../src/data/menuData.ts';
import { applyPhotoOverridesToCatalog } from '../src/lib/photoSlots.ts';
import {
  buildDeliveryRouteUrl,
  formatStoreRouteOrigin,
  sanitizeDeliveryRouteUrl,
} from '../src/lib/routeUrl.ts';
import type {
  DeliveryType,
  DynamicCatalogData,
  MaintenanceStatus,
  OrderLogRecord,
} from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_DATA_DIR = path.resolve(__dirname, '..', '.data');
const LOCAL_STATE_FILE = path.join(LOCAL_DATA_DIR, 'sheet-state.json');
const TMP_STATE_FILE = path.join(os.tmpdir(), 'pollos-tavos-sheet-state.json');
const LOCAL_PHOTOS_FILE = path.join(LOCAL_DATA_DIR, 'photos-state.json');
const TMP_PHOTOS_FILE = path.join(os.tmpdir(), 'pollos-tavos-photos-state.json');
const LOCAL_MAINTENANCE_FILE = path.join(LOCAL_DATA_DIR, 'maintenance-state.json');
const TMP_MAINTENANCE_FILE = path.join(os.tmpdir(), 'pollos-tavos-maintenance-state.json');
const LOCAL_ORDERS_FILE = path.join(LOCAL_DATA_DIR, 'orders-state.json');
const TMP_ORDERS_FILE = path.join(os.tmpdir(), 'pollos-tavos-orders-state.json');

const FIREBASE_CONFIG_PATH = path.resolve(
  __dirname,
  '..',
  'firebase-applet-config.json'
);

interface FirebaseClientConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function getFirebaseConfig(): FirebaseClientConfig {
  try {
    const raw = fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf-8');
    return JSON.parse(raw) as FirebaseClientConfig;
  } catch {
    return {};
  }
}

function getFirebaseApiKey(): string {
  return getFirebaseConfig().apiKey || '';
}

export interface PersistedSheetState {
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  claimedAdminEmail: string | null;
  cachedCatalog: DynamicCatalogData | null;
  updatedAt: string | null;
}

export function readState(): PersistedSheetState {
  for (const candidate of [LOCAL_STATE_FILE, TMP_STATE_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedSheetState>;
        return {
          spreadsheetId: parsed.spreadsheetId ?? null,
          spreadsheetUrl: parsed.spreadsheetUrl ?? null,
          claimedAdminEmail: parsed.claimedAdminEmail ?? null,
          cachedCatalog: parsed.cachedCatalog ?? null,
          updatedAt: parsed.updatedAt ?? null,
        };
      }
    } catch {
      // Try next path
    }
  }
  return {
    spreadsheetId: null,
    spreadsheetUrl: null,
    claimedAdminEmail: null,
    cachedCatalog: null,
    updatedAt: null,
  };
}

export function writeState(next: PersistedSheetState) {
  const serialized = JSON.stringify(next, null, 2);
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STATE_FILE, serialized, 'utf-8');
    return;
  } catch {
    // Vercel /var/task is read-only; fall back to /tmp
  }
  try {
    fs.writeFileSync(TMP_STATE_FILE, serialized, 'utf-8');
  } catch {
    // Non-fatal
  }
}

export function getActiveSpreadsheetId(state: PersistedSheetState): string | null {
  const envId = (process.env.GOOGLE_SHEET_ID || '').trim();
  if (/^[a-zA-Z0-9-_]{20,120}$/.test(envId)) {
    return envId;
  }
  if (state.spreadsheetId && /^[a-zA-Z0-9-_]{20,120}$/.test(state.spreadsheetId)) {
    return state.spreadsheetId;
  }
  return null;
}

export function getActiveSpreadsheetUrl(
  spreadsheetId: string | null,
  state: PersistedSheetState
): string | null {
  if (!spreadsheetId) return null;
  if (
    state.spreadsheetUrl &&
    state.spreadsheetUrl.startsWith('https://docs.google.com/spreadsheets/') &&
    state.spreadsheetUrl.includes(`/d/${spreadsheetId}`)
  ) {
    return state.spreadsheetUrl;
  }
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

export interface StoredPhotoEntry {
  slotKey: string;
  section: string;
  label: string;
  imageData: string;
  updatedAt: string;
}

export interface PersistedPhotosState {
  photos: Record<string, StoredPhotoEntry>;
  updatedAt: string | null;
}

let memoryPhotosCache: PersistedPhotosState | null = null;
let firestoreHydrationPromise: Promise<void> | null = null;
let firestoreHydrated = false;

export function readPhotosState(): PersistedPhotosState {
  if (memoryPhotosCache) return memoryPhotosCache;
  for (const candidate of [LOCAL_PHOTOS_FILE, TMP_PHOTOS_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedPhotosState>;
        if (parsed && parsed.photos && typeof parsed.photos === 'object') {
          memoryPhotosCache = {
            photos: parsed.photos,
            updatedAt: parsed.updatedAt ?? null,
          };
          return memoryPhotosCache;
        }
      }
    } catch {
      // Try next file
    }
  }
  memoryPhotosCache = { photos: {}, updatedAt: null };
  return memoryPhotosCache;
}

export function writePhotosState(next: PersistedPhotosState) {
  memoryPhotosCache = next;
  const serialized = JSON.stringify(next);
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_PHOTOS_FILE, serialized, 'utf-8');
    return;
  } catch {
    // Fallback to /tmp on read-only FS
  }
  try {
    fs.writeFileSync(TMP_PHOTOS_FILE, serialized, 'utf-8');
  } catch {
    // Non-fatal
  }
}

export async function ensurePhotosHydrated(): Promise<PersistedPhotosState> {
  const current = readPhotosState();
  if (firestoreHydrated || Object.keys(current.photos).length > 0) {
    firestoreHydrated = true;
    return current;
  }

  if (!firestoreHydrationPromise) {
    firestoreHydrationPromise = (async () => {
      try {
        const cfg = getFirebaseConfig();
        if (!cfg.projectId || !cfg.firestoreDatabaseId) return;
        const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          cfg.projectId
        )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents`;

        const manifestRes = await fetch(`${base}/sitePhotoManifest/current`, {
          signal: AbortSignal.timeout(4000),
        });
        if (!manifestRes.ok) return;

        const manifestDoc = (await manifestRes.json()) as {
          fields?: {
            activeSlots?: {
              arrayValue?: { values?: Array<{ stringValue?: string }> };
            };
          };
        };

        const slots = (manifestDoc.fields?.activeSlots?.arrayValue?.values || [])
          .map((v) => v.stringValue || '')
          .filter((s) => /^[a-zA-Z0-9_-]{1,128}$/.test(s))
          .slice(0, 40);

        if (slots.length === 0) return;

        const hydratedPhotos: Record<string, StoredPhotoEntry> = {};
        await Promise.all(
          slots.map(async (slotKey) => {
            try {
              const photoRes = await fetch(`${base}/sitePhotos/${encodeURIComponent(slotKey)}`, {
                signal: AbortSignal.timeout(4000),
              });
              if (!photoRes.ok) return;
              const docJson = (await photoRes.json()) as {
                fields?: {
                  section?: { stringValue?: string };
                  label?: { stringValue?: string };
                  imageData?: { stringValue?: string };
                  updatedAt?: { timestampValue?: string };
                };
              };
              const imageData = docJson.fields?.imageData?.stringValue || '';
              if (!/^data:image\/(webp|jpeg|png);base64,/.test(imageData)) return;
              hydratedPhotos[slotKey] = {
                slotKey,
                section: docJson.fields?.section?.stringValue || 'inicio',
                label: docJson.fields?.label?.stringValue || slotKey,
                imageData,
                updatedAt:
                  docJson.fields?.updatedAt?.timestampValue ||
                  new Date().toISOString(),
              };
            } catch {
              // Skip failed slot
            }
          })
        );

        if (Object.keys(hydratedPhotos).length > 0) {
          writePhotosState({
            photos: hydratedPhotos,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch {
        // Non-fatal if Firestore REST unreachable
      } finally {
        firestoreHydrated = true;
      }
    })();
  }

  await firestoreHydrationPromise;
  return readPhotosState();
}

export function getPhotoUrlOverrides(): Record<string, string> {
  const { photos } = readPhotosState();
  const map: Record<string, string> = {};
  for (const [slotKey, entry] of Object.entries(photos)) {
    if (entry && entry.imageData) {
      const version = encodeURIComponent(entry.updatedAt || '1');
      map[slotKey] = `/api/photos/${encodeURIComponent(slotKey)}?v=${version}`;
    }
  }
  return map;
}

export function applyServerPhotoOverrides(
  catalog: DynamicCatalogData
): DynamicCatalogData {
  const overrides = getPhotoUrlOverrides();
  return applyPhotoOverridesToCatalog(catalog, overrides);
}

export function saveStoredPhoto(
  slotKey: string,
  section: string,
  label: string,
  imageData: string
): StoredPhotoEntry {
  const state = readPhotosState();
  const entry: StoredPhotoEntry = {
    slotKey,
    section,
    label,
    imageData,
    updatedAt: new Date().toISOString(),
  };
  writePhotosState({
    photos: {
      ...state.photos,
      [slotKey]: entry,
    },
    updatedAt: entry.updatedAt,
  });
  firestoreHydrated = true;
  clearMenuCache();
  return entry;
}

export function deleteStoredPhoto(slotKey: string): void {
  const state = readPhotosState();
  if (!state.photos[slotKey]) return;
  const nextPhotos = { ...state.photos };
  delete nextPhotos[slotKey];
  writePhotosState({
    photos: nextPhotos,
    updatedAt: new Date().toISOString(),
  });
  clearMenuCache();
}

export async function getStoredPhotoBinary(slotKey: string): Promise<{
  mimeType: string;
  buffer: Buffer;
} | null> {
  const state = await ensurePhotosHydrated();
  const entry = state.photos[slotKey];
  if (!entry?.imageData) return null;
  const match = entry.imageData.match(
    /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) return null;
  return {
    mimeType: match[1],
    buffer: Buffer.from(match[2], 'base64'),
  };
}

export const DEFAULT_MAINTENANCE_MESSAGE =
  'Estamos actualizando nuestro menú y precios. Volvemos pronto.';

let memoryMaintenanceCache: MaintenanceStatus | null = null;
let maintenanceFetchedAt = 0;
let maintenanceHydrationPromise: Promise<MaintenanceStatus> | null = null;
const MAINTENANCE_TTL_MS = 5000;

export function readMaintenanceState(): MaintenanceStatus {
  if (memoryMaintenanceCache) return memoryMaintenanceCache;
  for (const candidate of [LOCAL_MAINTENANCE_FILE, TMP_MAINTENANCE_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<MaintenanceStatus>;
        if (parsed && typeof parsed.enabled === 'boolean') {
          memoryMaintenanceCache = {
            enabled: parsed.enabled,
            message:
              typeof parsed.message === 'string' && parsed.message.trim().length > 0
                ? parsed.message.trim().slice(0, 240)
                : DEFAULT_MAINTENANCE_MESSAGE,
            updatedAt:
              typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
          };
          return memoryMaintenanceCache;
        }
      }
    } catch {
      // Try next candidate
    }
  }
  memoryMaintenanceCache = {
    enabled: false,
    message: DEFAULT_MAINTENANCE_MESSAGE,
  };
  return memoryMaintenanceCache;
}

export function writeMaintenanceState(next: MaintenanceStatus) {
  memoryMaintenanceCache = next;
  const serialized = JSON.stringify(next, null, 2);
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_MAINTENANCE_FILE, serialized, 'utf-8');
    return;
  } catch {
    // Fallback to /tmp on read-only FS
  }
  try {
    fs.writeFileSync(TMP_MAINTENANCE_FILE, serialized, 'utf-8');
  } catch {
    // Non-fatal
  }
}

export function saveStoredMaintenance(
  enabled: boolean,
  message: string
): MaintenanceStatus {
  const cleanMessage =
    message.trim().slice(0, 240) || DEFAULT_MAINTENANCE_MESSAGE;
  const next: MaintenanceStatus = {
    enabled: Boolean(enabled),
    message: cleanMessage,
    updatedAt: new Date().toISOString(),
  };
  writeMaintenanceState(next);
  maintenanceFetchedAt = Date.now();
  clearMenuCache();
  return next;
}

export async function ensureMaintenanceHydrated(
  force = false
): Promise<MaintenanceStatus> {
  const current = readMaintenanceState();
  if (!force && Date.now() - maintenanceFetchedAt < MAINTENANCE_TTL_MS) {
    return current;
  }

  if (!maintenanceHydrationPromise) {
    maintenanceHydrationPromise = (async () => {
      try {
        const cfg = getFirebaseConfig();
        if (!cfg.projectId || !cfg.firestoreDatabaseId) {
          maintenanceFetchedAt = Date.now();
          return readMaintenanceState();
        }
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          cfg.projectId
        )}/databases/${encodeURIComponent(
          cfg.firestoreDatabaseId
        )}/documents/siteStatus/maintenance`;

        const res = await fetch(url, {
          signal: AbortSignal.timeout(3500),
        });
        maintenanceFetchedAt = Date.now();

        if (!res.ok) {
          return readMaintenanceState();
        }

        const docJson = (await res.json()) as {
          fields?: {
            enabled?: { booleanValue?: boolean };
            message?: { stringValue?: string };
            updatedAt?: { timestampValue?: string };
          };
        };

        if (typeof docJson.fields?.enabled?.booleanValue === 'boolean') {
          const remoteUpdatedAt = docJson.fields?.updatedAt?.timestampValue || '';
          const localNow = readMaintenanceState();
          const remoteMs = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : 0;
          const localMs = localNow.updatedAt ? Date.parse(localNow.updatedAt) : 0;

          if (!localNow.updatedAt || !Number.isFinite(localMs) || remoteMs >= localMs) {
            const remoteState: MaintenanceStatus = {
              enabled: docJson.fields.enabled.booleanValue,
              message:
                docJson.fields.message?.stringValue?.trim().slice(0, 240) ||
                DEFAULT_MAINTENANCE_MESSAGE,
              updatedAt: remoteUpdatedAt || new Date().toISOString(),
            };
            writeMaintenanceState(remoteState);
          }
        }
      } catch {
        maintenanceFetchedAt = Date.now();
      } finally {
        maintenanceHydrationPromise = null;
      }
      return readMaintenanceState();
    })();
  }

  return maintenanceHydrationPromise;
}

// Strip private spreadsheet identifiers before returning catalog to customers
export function sanitizePublicCatalog(
  catalog: DynamicCatalogData
): DynamicCatalogData {
  const withDefaults: DynamicCatalogData = {
    ...catalog,
    storeInfo: {
      ...catalog.storeInfo,
      mascotUrl: DEFAULT_CATALOG_DATA.storeInfo.mascotUrl,
      grillHeroUrl: DEFAULT_CATALOG_DATA.storeInfo.grillHeroUrl,
    },
    maintenance: readMaintenanceState(),
    spreadsheetId: null,
    spreadsheetUrl: null,
  };
  return applyServerPhotoOverrides(withDefaults);
}

const SHEET_TABS = [
  'Promociones',
  'Paquetes',
  'Menu',
  'Complementos',
  'Horario',
] as const;

let memoryCache: {
  spreadsheetId: string;
  fetchedAt: number;
  data: DynamicCatalogData;
} | null = null;

const CACHE_TTL_MS = 5000;

export function clearMenuCache() {
  memoryCache = null;
}

async function fetchPublicGoogleSheetTab(
  spreadsheetId: string,
  tabName: string
): Promise<string[][] | null> {
  if (!/^[a-zA-Z0-9-_]{20,120}$/.test(spreadsheetId)) {
    return null;
  }

  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    spreadsheetId
  )}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tabName)}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json, text/plain' },
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) return null;
  const text = await res.text();

  const match = text.match(
    /google\.visualization\.Query\.setResponse\(([\s\S]*)\);?\s*$/
  );
  if (!match?.[1]) return null;

  const payload = JSON.parse(match[1]) as {
    status?: string;
    table?: {
      cols?: Array<{ label?: string }>;
      rows?: Array<{ c?: Array<{ v?: unknown } | null> }>;
    };
  };

  if (payload.status === 'error' || !payload.table) return null;

  const cols = (payload.table.cols || []).map((c) => String(c.label ?? ''));
  const rows = (payload.table.rows || []).map((row) =>
    (row.c || []).map((cell) => {
      if (!cell || cell.v === null || cell.v === undefined) return '';
      return String(cell.v);
    })
  );

  const hasColLabels = cols.some((c) => c.trim().length > 0);
  return hasColLabels ? [cols, ...rows] : rows;
}

export async function fetchPublicSpreadsheetCatalog(
  spreadsheetId: string,
  spreadsheetUrl?: string | null
): Promise<DynamicCatalogData | null> {
  const results = await Promise.all(
    SHEET_TABS.map(async (tab) => {
      try {
        const rows = await fetchPublicGoogleSheetTab(spreadsheetId, tab);
        return [tab, rows] as const;
      } catch {
        return [tab, null] as const;
      }
    })
  );

  const tables: RawSheetTables = {};
  let validTabs = 0;
  for (const [tab, rows] of results) {
    if (rows && rows.length > 0) {
      tables[tab] = rows;
      validTabs++;
    }
  }

  if (validTabs === 0) return null;

  return parseSheetTablesToCatalog(tables, spreadsheetId, spreadsheetUrl);
}

export async function getPublicMenuData(
  forceRefresh = false
): Promise<DynamicCatalogData> {
  await Promise.all([
    ensurePhotosHydrated(),
    ensureMaintenanceHydrated(forceRefresh),
  ]);
  const state = readState();
  const targetSheetId = getActiveSpreadsheetId(state);

  if (!targetSheetId) {
    return sanitizePublicCatalog(DEFAULT_CATALOG_DATA);
  }

  if (
    !forceRefresh &&
    memoryCache &&
    memoryCache.spreadsheetId === targetSheetId &&
    Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS
  ) {
    return sanitizePublicCatalog(memoryCache.data);
  }

  try {
    const liveCatalog = await fetchPublicSpreadsheetCatalog(
      targetSheetId,
      getActiveSpreadsheetUrl(targetSheetId, state)
    );
    if (liveCatalog) {
      memoryCache = {
        spreadsheetId: targetSheetId,
        fetchedAt: Date.now(),
        data: liveCatalog,
      };
      writeState({
        ...state,
        spreadsheetId: targetSheetId,
        spreadsheetUrl:
          liveCatalog.spreadsheetUrl ?? state.spreadsheetUrl,
        cachedCatalog: liveCatalog,
        updatedAt: new Date().toISOString(),
      });
      return sanitizePublicCatalog(liveCatalog);
    }
  } catch {
    // Fall back to saved OAuth snapshot if sheet is private
  }

  if (state.cachedCatalog) {
    return sanitizePublicCatalog(state.cachedCatalog);
  }

  return sanitizePublicCatalog({
    ...DEFAULT_CATALOG_DATA,
    source: 'sheets',
  });
}

export interface AdminVerifyResult {
  ok: boolean;
  status: number;
  email?: string;
  needsClaim?: boolean;
  error?: string;
}

export async function verifyFirebaseAdminToken(
  authHeader: string | undefined,
  options?: { allowClaim?: boolean }
): Promise<AdminVerifyResult> {
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Autenticación requerida. Inicia sesión con Google.',
    };
  }

  const apiKey = getFirebaseApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      error: 'Configuración de autenticación incompleta en el servidor.',
    };
  }

  let verifiedEmail = '';
  let emailVerified = false;
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );

    if (!lookupRes.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Sesión inválida o expirada. Vuelve a iniciar sesión.',
      };
    }

    const data = (await lookupRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const userRecord = data.users?.[0];
    verifiedEmail = (userRecord?.email || '').trim().toLowerCase();
    emailVerified = Boolean(userRecord?.emailVerified);
  } catch {
    return {
      ok: false,
      status: 401,
      error: 'No se pudo validar tu sesión con Google.',
    };
  }

  if (!verifiedEmail || !emailVerified) {
    return {
      ok: false,
      status: 403,
      error: 'Tu cuenta de Google requiere correo verificado.',
    };
  }

  const envAdmins = [
    process.env.ADMIN_EMAIL || '',
    process.env.ADMIN_EMAILS || '',
  ]
    .join(',')
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const state = readState();
  const claimedAdmins = (state.claimedAdminEmail || '')
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (envAdmins.length > 0) {
    if (!envAdmins.includes(verifiedEmail)) {
      return {
        ok: false,
        status: 403,
        error: 'Acceso denegado: esta cuenta no tiene permisos de administrador.',
      };
    }
    return { ok: true, status: 200, email: verifiedEmail };
  }

  if (claimedAdmins.length > 0) {
    if (!claimedAdmins.includes(verifiedEmail)) {
      return {
        ok: false,
        status: 403,
        error: 'Acceso denegado: esta cuenta no es la administradora registrada.',
      };
    }
    return { ok: true, status: 200, email: verifiedEmail };
  }

  if (options?.allowClaim) {
    writeState({
      ...state,
      claimedAdminEmail: verifiedEmail,
      updatedAt: new Date().toISOString(),
    });
    return { ok: true, status: 200, email: verifiedEmail };
  }

  return {
    ok: false,
    status: 403,
    needsClaim: true,
    email: verifiedEmail,
    error: 'Aún no se ha reclamado el acceso de administrador en este servidor.',
  };
}

export interface PersistedOrdersState {
  orders: OrderLogRecord[];
  webhookUrl: string | null;
  lastWebhookError?: string | null;
  lastWebhookSuccessAt?: string | null;
}

const MAX_STORED_ORDERS = 200;
let memoryOrdersCache: PersistedOrdersState | null = null;

function isValidAppsScriptWebhookUrl(url: string): boolean {
  return /^https:\/\/script\.google(?:usercontent)?\.com\/.+/.test(url);
}

function getEnvOrdersWebhookUrl(): string | null {
  const raw = (process.env.GOOGLE_ORDERS_WEBHOOK_URL || '').trim();
  if (raw && isValidAppsScriptWebhookUrl(raw)) {
    return raw;
  }
  return null;
}

function formatOrderTimestampEsMx(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      timeZone: 'America/Monterrey',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

async function sendToAppsScriptWebhook(
  webhookUrl: string,
  payload: {
    nombre: string;
    direccion: string;
    pedido: string;
    total: string;
    fecha: string;
    rutaUrl: string;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (/\/dev(?:[/?#]|$)/.test(webhookUrl)) {
    return {
      ok: false,
      error:
        'Tu URL termina en "/dev" (modo prueba). Debes usar la URL pública "/exec" de Implementar → Nueva implementación.',
    };
  }

  try {
    const hookRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: AbortSignal.timeout(9500),
    });

    const responseText = await hookRes.text();
    const finalUrl = hookRes.url || '';

    if (
      finalUrl.includes('accounts.google.com') ||
      hookRes.status === 401 ||
      hookRes.status === 403 ||
      /<html[\s>]/i.test(responseText)
    ) {
      return {
        ok: false,
        error:
          'Google Apps Script pidió iniciar sesión o bloqueó el acceso. En Apps Script ve a Implementar → Administrar implementaciones, cambia "Quién tiene acceso" a "Cualquier usuario" y actualiza la URL.',
      };
    }

    if (!hookRes.ok) {
      return {
        ok: false,
        error: `Google Apps Script respondió error HTTP ${hookRes.status}.`,
      };
    }

    if (!responseText.trim().toUpperCase().includes('OK')) {
      return {
        ok: false,
        error: `Respuesta inesperada de Apps Script: ${
          responseText.trim().slice(0, 120) || 'vacía'
        }`,
      };
    }

    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      return {
        ok: false,
        error:
          'Google Apps Script tardó demasiado en responder (timeout). Intenta de nuevo.',
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? `No se pudo conectar con Google Apps Script: ${err.message}`
          : 'Error de red al conectar con Google Apps Script.',
    };
  }
}

export function readOrdersState(): PersistedOrdersState {
  if (memoryOrdersCache) return memoryOrdersCache;
  for (const candidate of [LOCAL_ORDERS_FILE, TMP_ORDERS_FILE]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedOrdersState>;
        const orders = Array.isArray(parsed.orders)
          ? parsed.orders.slice(0, MAX_STORED_ORDERS)
          : [];
        const webhookUrl =
          typeof parsed.webhookUrl === 'string' &&
          isValidAppsScriptWebhookUrl(parsed.webhookUrl)
            ? parsed.webhookUrl
            : null;
        memoryOrdersCache = {
          orders,
          webhookUrl,
          lastWebhookError:
            typeof parsed.lastWebhookError === 'string'
              ? parsed.lastWebhookError
              : null,
          lastWebhookSuccessAt:
            typeof parsed.lastWebhookSuccessAt === 'string'
              ? parsed.lastWebhookSuccessAt
              : null,
        };
        return memoryOrdersCache;
      }
    } catch {
      // Try next file
    }
  }
  memoryOrdersCache = {
    orders: [],
    webhookUrl: null,
    lastWebhookError: null,
    lastWebhookSuccessAt: null,
  };
  return memoryOrdersCache;
}

export function writeOrdersState(next: PersistedOrdersState) {
  memoryOrdersCache = next;
  const serialized = JSON.stringify(next, null, 2);
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_ORDERS_FILE, serialized, 'utf-8');
    return;
  } catch {
    // Vercel /var/task is read-only; fall back to /tmp
  }
  try {
    fs.writeFileSync(TMP_ORDERS_FILE, serialized, 'utf-8');
  } catch {
    // Non-fatal
  }
}

export function getOrdersAdminSnapshot(): {
  orders: OrderLogRecord[];
  webhookUrl: string | null;
  envWebhookConfigured: boolean;
  lastWebhookError: string | null;
  lastWebhookSuccessAt: string | null;
} {
  const state = readOrdersState();
  return {
    orders: state.orders,
    webhookUrl: state.webhookUrl,
    envWebhookConfigured: Boolean(getEnvOrdersWebhookUrl()),
    lastWebhookError: state.lastWebhookError ?? null,
    lastWebhookSuccessAt: state.lastWebhookSuccessAt ?? null,
  };
}

export async function recordCustomerOrder(input: {
  nombre?: unknown;
  direccion?: unknown;
  pedido?: unknown;
  total?: unknown;
  deliveryType?: unknown;
  rutaUrl?: unknown;
}): Promise<
  | { ok: true; record: OrderLogRecord; syncedToSheet: boolean }
  | { ok: false; error: string }
> {
  const nombre =
    typeof input.nombre === 'string'
      ? input.nombre.replace(/\s+/g, ' ').trim().slice(0, 120)
      : '';
  const direccion =
    typeof input.direccion === 'string'
      ? input.direccion.replace(/\s+/g, ' ').trim().slice(0, 300)
      : '';
  const pedido =
    typeof input.pedido === 'string'
      ? input.pedido.replace(/\s+/g, ' ').trim().slice(0, 1000)
      : '';

  if (!nombre || !direccion || !pedido) {
    return {
      ok: false,
      error: 'Faltan campos obligatorios del pedido (nombre, dirección, pedido).',
    };
  }

  const parsedTotal = Number(input.total ?? 0);
  if (!Number.isFinite(parsedTotal) || parsedTotal < 0 || parsedTotal > 100_000) {
    return { ok: false, error: 'Monto total inválido.' };
  }

  const deliveryType: DeliveryType =
    input.deliveryType === 'delivery' ? 'delivery' : 'pickup';

  let rutaUrl = sanitizeDeliveryRouteUrl(input.rutaUrl);
  if (!rutaUrl && deliveryType === 'delivery') {
    const destOnly = direccion.split(' · Ref:')[0].split(' · Tel:')[0].trim();
    const cachedStore = readState().cachedCatalog?.storeInfo;
    const originAddress = formatStoreRouteOrigin(
      cachedStore?.address || DEFAULT_CATALOG_DATA.storeInfo.address,
      cachedStore?.routeOrigin
    );
    rutaUrl = buildDeliveryRouteUrl(originAddress, destOnly);
  }
  if (deliveryType !== 'delivery') {
    rutaUrl = '';
  }

  const nowIso = new Date().toISOString();
  const state = readOrdersState();
  const activeWebhook = getEnvOrdersWebhookUrl() || state.webhookUrl;

  let syncedToSheet = false;
  let lastWebhookError = state.lastWebhookError ?? null;
  let lastWebhookSuccessAt = state.lastWebhookSuccessAt ?? null;

  if (activeWebhook) {
    const hookResult = await sendToAppsScriptWebhook(activeWebhook, {
      nombre,
      direccion,
      pedido,
      total: `$${parsedTotal.toFixed(2)}`,
      fecha: formatOrderTimestampEsMx(nowIso),
      rutaUrl,
    });
    if (hookResult.ok) {
      syncedToSheet = true;
      lastWebhookError = null;
      lastWebhookSuccessAt = nowIso;
    } else {
      lastWebhookError = hookResult.error;
    }
  }

  const record: OrderLogRecord = {
    id: crypto.randomUUID(),
    nombre,
    direccion,
    pedido,
    total: Math.round(parsedTotal * 100) / 100,
    deliveryType,
    ...(rutaUrl ? { rutaUrl } : {}),
    createdAt: nowIso,
    syncedToSheet,
  };

  const nextOrders = [record, ...state.orders].slice(0, MAX_STORED_ORDERS);
  writeOrdersState({
    ...state,
    orders: nextOrders,
    lastWebhookError,
    lastWebhookSuccessAt,
  });

  return { ok: true, record, syncedToSheet };
}

export async function testOrdersWebhookConnection(): Promise<
  | { ok: true; usedEnv: boolean }
  | { ok: false; error: string }
> {
  const envUrl = getEnvOrdersWebhookUrl();
  const state = readOrdersState();
  const activeWebhook = envUrl || state.webhookUrl;

  if (!activeWebhook) {
    return {
      ok: false,
      error:
        'No hay ninguna URL de Apps Script configurada ni en GOOGLE_ORDERS_WEBHOOK_URL ni en este panel.',
    };
  }

  const nowIso = new Date().toISOString();
  const hookResult = await sendToAppsScriptWebhook(activeWebhook, {
    nombre: 'Prueba Pollos Tavos',
    direccion: 'Sucursal (Prueba de conexión)',
    pedido: '1x Prueba de conexión a pestaña Pedidos',
    total: '$0.00',
    fecha: formatOrderTimestampEsMx(nowIso),
    rutaUrl: '',
  });

  if (!hookResult.ok) {
    writeOrdersState({
      ...state,
      lastWebhookError: hookResult.error,
    });
    return { ok: false, error: hookResult.error };
  }

  writeOrdersState({
    ...state,
    lastWebhookError: null,
    lastWebhookSuccessAt: nowIso,
  });
  return { ok: true, usedEnv: Boolean(envUrl) };
}

export function markOrdersSynced(orderIds: string[]): OrderLogRecord[] {
  const idSet = new Set(orderIds.filter((id) => typeof id === 'string' && id.trim()));
  const state = readOrdersState();
  if (idSet.size === 0) return state.orders;

  const updated = state.orders.map((order) =>
    idSet.has(order.id) ? { ...order, syncedToSheet: true } : order
  );
  writeOrdersState({
    ...state,
    orders: updated,
  });
  return updated;
}

export function setOrdersWebhookUrl(
  rawUrl: string | null
): { ok: true; webhookUrl: string | null } | { ok: false; error: string } {
  const trimmed = (rawUrl || '').trim();
  const state = readOrdersState();

  if (!trimmed) {
    writeOrdersState({
      ...state,
      webhookUrl: null,
      lastWebhookError: null,
    });
    return { ok: true, webhookUrl: null };
  }

  if (!isValidAppsScriptWebhookUrl(trimmed)) {
    return {
      ok: false,
      error:
        'La URL debe comenzar con https://script.google.com/ (Web App de Google Apps Script).',
    };
  }

  if (/\/dev(?:[/?#]|$)/.test(trimmed)) {
    return {
      ok: false,
      error:
        'Pega la URL de producción que termina en "/exec" (no la de prueba "/dev").',
    };
  }

  writeOrdersState({
    ...state,
    webhookUrl: trimmed,
    lastWebhookError: null,
  });
  return { ok: true, webhookUrl: trimmed };
}


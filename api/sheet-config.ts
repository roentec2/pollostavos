import { DEFAULT_CATALOG_DATA } from '../src/data/menuData.ts';
import type { DynamicCatalogData } from '../src/types.ts';
import {
  applyServerPhotoOverrides,
  clearMenuCache,
  ensurePhotosHydrated,
  fetchPublicSpreadsheetCatalog,
  readState,
  sanitizePublicCatalog,
  verifyFirebaseAdminToken,
  writeState,
} from '../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const authHeader =
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : undefined;

  const verify = await verifyFirebaseAdminToken(authHeader);
  if (!verify.ok) {
    res.status(verify.status).json({
      error: verify.error,
      needsClaim: Boolean(verify.needsClaim),
    });
    return;
  }

  if (req.method === 'DELETE') {
    clearMenuCache();
    const state = readState();
    writeState({
      ...state,
      spreadsheetId: null,
      spreadsheetUrl: null,
      cachedCatalog: null,
      updatedAt: new Date().toISOString(),
    });
    res.status(200).json({
      ok: true,
      catalog: sanitizePublicCatalog(DEFAULT_CATALOG_DATA),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = (req.body || {}) as {
    spreadsheetId?: unknown;
    spreadsheetUrl?: unknown;
    snapshot?: DynamicCatalogData;
  };

  const spreadsheetId =
    typeof body.spreadsheetId === 'string' &&
    /^[a-zA-Z0-9-_]{20,120}$/.test(body.spreadsheetId.trim())
      ? body.spreadsheetId.trim()
      : null;

  if (!spreadsheetId) {
    res.status(400).json({ error: 'ID de Google Sheets inválido.' });
    return;
  }

  const spreadsheetUrl =
    typeof body.spreadsheetUrl === 'string' &&
    body.spreadsheetUrl.startsWith('https://docs.google.com/spreadsheets/')
      ? body.spreadsheetUrl
      : `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  let nextCatalog = body.snapshot ?? null;

  if (!nextCatalog) {
    try {
      nextCatalog = await fetchPublicSpreadsheetCatalog(
        spreadsheetId,
        spreadsheetUrl
      );
    } catch {
      nextCatalog = null;
    }
  }

  if (nextCatalog) {
    nextCatalog = {
      ...nextCatalog,
      source: 'sheets',
      spreadsheetId,
      spreadsheetUrl,
      lastSyncedAt: new Date().toISOString(),
    };
  }

  await ensurePhotosHydrated();
  clearMenuCache();
  const state = readState();
  writeState({
    ...state,
    spreadsheetId,
    spreadsheetUrl,
    cachedCatalog: nextCatalog,
    updatedAt: new Date().toISOString(),
  });

  res.status(200).json({
    ok: true,
    spreadsheetId,
    spreadsheetUrl,
    catalog: applyServerPhotoOverrides(
      nextCatalog ?? {
        ...DEFAULT_CATALOG_DATA,
        source: 'sheets' as const,
        spreadsheetId,
        spreadsheetUrl,
      }
    ),
  });
}

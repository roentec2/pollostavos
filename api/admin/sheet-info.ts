import {
  DEFAULT_CATALOG_DATA,
} from '../../src/data/menuData.ts';
import {
  applyServerPhotoOverrides,
  ensureMaintenanceHydrated,
  ensurePhotosHydrated,
  fetchPublicSpreadsheetCatalog,
  getActiveSpreadsheetId,
  getActiveSpreadsheetUrl,
  readState,
  verifyFirebaseAdminToken,
} from '../../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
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

  if (req.method === 'POST') {
    // Explicit first-run admin claim when ADMIN_EMAIL is not configured in env
    const claimResult = await verifyFirebaseAdminToken(authHeader, {
      allowClaim: true,
    });
    if (!claimResult.ok) {
      res.status(claimResult.status).json({ error: claimResult.error });
      return;
    }
    const [photosState, maintenance] = await Promise.all([
      ensurePhotosHydrated(),
      ensureMaintenanceHydrated(true),
    ]);
    const state = readState();
    const spreadsheetId = getActiveSpreadsheetId(state);
    const spreadsheetUrl = getActiveSpreadsheetUrl(spreadsheetId, state);
    res.status(200).json({
      ok: true,
      adminEmail: claimResult.email,
      spreadsheetId,
      spreadsheetUrl,
      envSheetConfigured: Boolean(process.env.GOOGLE_SHEET_ID),
      envAdminConfigured: Boolean(process.env.ADMIN_EMAIL),
      customSlots: Object.keys(photosState.photos),
      maintenance,
      catalog: applyServerPhotoOverrides({
        ...(state.cachedCatalog || DEFAULT_CATALOG_DATA),
        maintenance,
      }),
    });
    return;
  }

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const verify = await verifyFirebaseAdminToken(authHeader);
  if (!verify.ok) {
    res.status(verify.status).json({
      error: verify.error,
      needsClaim: Boolean(verify.needsClaim),
    });
    return;
  }

  const [photosState, maintenance] = await Promise.all([
    ensurePhotosHydrated(),
    ensureMaintenanceHydrated(true),
  ]);
  const state = readState();
  const spreadsheetId = getActiveSpreadsheetId(state);
  const spreadsheetUrl = getActiveSpreadsheetUrl(spreadsheetId, state);

  let catalog = state.cachedCatalog || DEFAULT_CATALOG_DATA;
  if (spreadsheetId) {
    try {
      const live = await fetchPublicSpreadsheetCatalog(
        spreadsheetId,
        spreadsheetUrl
      );
      if (live) catalog = live;
    } catch {
      // Fallback to cached snapshot
    }
  }

  res.status(200).json({
    ok: true,
    adminEmail: verify.email,
    spreadsheetId,
    spreadsheetUrl,
    envSheetConfigured: Boolean(process.env.GOOGLE_SHEET_ID),
    envAdminConfigured: Boolean(process.env.ADMIN_EMAIL),
    customSlots: Object.keys(photosState.photos),
    maintenance,
    catalog: applyServerPhotoOverrides({
      ...catalog,
      maintenance,
      spreadsheetId,
      spreadsheetUrl,
    }),
  });
}

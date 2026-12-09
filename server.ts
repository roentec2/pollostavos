import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CATALOG_DATA } from './src/data/menuData.ts';
import type { DynamicCatalogData } from './src/types.ts';
import {
  clearMenuCache,
  fetchPublicSpreadsheetCatalog,
  getActiveSpreadsheetId,
  getActiveSpreadsheetUrl,
  getPublicMenuData,
  readState,
  sanitizePublicCatalog,
  verifyFirebaseAdminToken,
  writeState,
} from './server/sheetsBackend.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Instant health check for Render / deployment probes
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // Public customer endpoint: NEVER exposes spreadsheetId or spreadsheetUrl
  app.get('/api/menu-data', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    const catalog = await getPublicMenuData(forceRefresh);
    res.json(catalog);
  });

  // Protected admin endpoint: requires verified Firebase Admin token
  app.get('/api/admin/sheet-info', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({
        error: verify.error,
        needsClaim: Boolean(verify.needsClaim),
      });
      return;
    }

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

    res.json({
      ok: true,
      adminEmail: verify.email,
      spreadsheetId,
      spreadsheetUrl,
      envSheetConfigured: Boolean(process.env.GOOGLE_SHEET_ID),
      envAdminConfigured: Boolean(process.env.ADMIN_EMAIL),
      catalog: {
        ...catalog,
        spreadsheetId,
        spreadsheetUrl,
      },
    });
  });

  // First-run explicit admin claim when ADMIN_EMAIL env var is not configured
  app.post('/api/admin/sheet-info', async (req, res) => {
    const claimResult = await verifyFirebaseAdminToken(
      req.headers.authorization,
      { allowClaim: true }
    );
    if (!claimResult.ok) {
      res.status(claimResult.status).json({ error: claimResult.error });
      return;
    }

    const state = readState();
    const spreadsheetId = getActiveSpreadsheetId(state);
    const spreadsheetUrl = getActiveSpreadsheetUrl(spreadsheetId, state);
    res.json({
      ok: true,
      adminEmail: claimResult.email,
      spreadsheetId,
      spreadsheetUrl,
      envSheetConfigured: Boolean(process.env.GOOGLE_SHEET_ID),
      envAdminConfigured: Boolean(process.env.ADMIN_EMAIL),
      catalog: state.cachedCatalog || DEFAULT_CATALOG_DATA,
    });
  });

  // Protected configuration mutations
  app.post('/api/sheet-config', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({
        error: verify.error,
        needsClaim: Boolean(verify.needsClaim),
      });
      return;
    }

    const body = req.body as {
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

    clearMenuCache();
    const state = readState();
    writeState({
      ...state,
      spreadsheetId,
      spreadsheetUrl,
      cachedCatalog: nextCatalog,
      updatedAt: new Date().toISOString(),
    });

    res.json({
      ok: true,
      spreadsheetId,
      spreadsheetUrl,
      catalog: nextCatalog ?? {
        ...DEFAULT_CATALOG_DATA,
        source: 'sheets' as const,
        spreadsheetId,
        spreadsheetUrl,
      },
    });
  });

  app.delete('/api/sheet-config', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({
        error: verify.error,
        needsClaim: Boolean(verify.needsClaim),
      });
      return;
    }

    clearMenuCache();
    const state = readState();
    writeState({
      ...state,
      spreadsheetId: null,
      spreadsheetUrl: null,
      cachedCatalog: null,
      updatedAt: new Date().toISOString(),
    });

    res.json({ ok: true, catalog: sanitizePublicCatalog(DEFAULT_CATALOG_DATA) });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pollos Tavos server running on http://0.0.0.0:${port}`);
  });
}

startServer();

import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CATALOG_DATA } from './src/data/menuData.ts';
import type { DynamicCatalogData } from './src/types.ts';
import {
  applyServerPhotoOverrides,
  clearMenuCache,
  DEFAULT_MAINTENANCE_MESSAGE,
  deleteStoredPhoto,
  ensureMaintenanceHydrated,
  ensurePhotosHydrated,
  fetchPublicSpreadsheetCatalog,
  getActiveSpreadsheetId,
  getActiveSpreadsheetUrl,
  getOrdersAdminSnapshot,
  getPublicMenuData,
  getStoredPhotoBinary,
  markOrdersSynced,
  readState,
  recordCustomerOrder,
  sanitizePublicCatalog,
  saveStoredMaintenance,
  saveStoredPhoto,
  setOrdersWebhookUrl,
  testOrdersWebhookConnection,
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

  // Public binary image route for admin-uploaded section photos
  app.get('/api/photos/:slotKey', async (req, res) => {
    const slotKey = String(req.params.slotKey || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(slotKey)) {
      res.status(400).end();
      return;
    }
    const img = await getStoredPhotoBinary(slotKey);
    if (!img) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', img.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.status(200).send(img.buffer);
  });

  // Protected admin endpoint: list custom uploaded photo slots
  app.get('/api/admin/photos', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }
    const state = await ensurePhotosHydrated();
    const customSlots = Object.keys(state.photos);
    res.json({ ok: true, customSlots });
  });

  // Protected admin endpoint: upload/replace a section photo
  app.post('/api/admin/photos', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }

    const body = req.body as {
      slotKey?: unknown;
      section?: unknown;
      label?: unknown;
      imageData?: unknown;
    };

    const slotKey =
      typeof body.slotKey === 'string' &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(body.slotKey.trim())
        ? body.slotKey.trim()
        : null;
    const section =
      typeof body.section === 'string' &&
      ['inicio', 'promociones', 'menu', 'paquetes', 'complementos'].includes(
        body.section
      )
        ? body.section
        : null;
    const label =
      typeof body.label === 'string' && body.label.trim().length > 0
        ? body.label.trim().slice(0, 120)
        : slotKey || 'Foto';
    const imageData =
      typeof body.imageData === 'string' &&
      body.imageData.length >= 20 &&
      body.imageData.length <= 320_000 &&
      /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(
        body.imageData
      )
        ? body.imageData
        : null;

    if (!slotKey || !section || !imageData) {
      res
        .status(400)
        .json({ error: 'Datos de imagen inválidos o demasiado pesados.' });
      return;
    }

    const saved = saveStoredPhoto(slotKey, section, label, imageData);
    const catalog = await getPublicMenuData(false);
    const state = await ensurePhotosHydrated();
    res.json({
      ok: true,
      slotKey: saved.slotKey,
      photoUrl: `/api/photos/${encodeURIComponent(saved.slotKey)}?v=${encodeURIComponent(saved.updatedAt)}`,
      customSlots: Object.keys(state.photos),
      catalog,
    });
  });

  // Protected admin endpoint: restore default photo for a slot
  app.delete('/api/admin/photos/:slotKey', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }

    const slotKey = String(req.params.slotKey || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(slotKey)) {
      res.status(400).json({ error: 'Identificador de foto inválido.' });
      return;
    }

    deleteStoredPhoto(slotKey);
    const catalog = await getPublicMenuData(false);
    const state = await ensurePhotosHydrated();
    res.json({
      ok: true,
      customSlots: Object.keys(state.photos),
      catalog,
    });
  });

  // Protected admin endpoint: get or update maintenance mode
  app.get('/api/admin/maintenance', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }
    const maintenance = await ensureMaintenanceHydrated(true);
    res.json({ ok: true, maintenance });
  });

  app.post('/api/admin/maintenance', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }
    const body = req.body as { enabled?: unknown; message?: unknown };
    if (typeof body.enabled !== 'boolean') {
      res.status(400).json({ error: 'Estado de mantenimiento inválido.' });
      return;
    }
    const rawMsg =
      typeof body.message === 'string'
        ? body.message.trim().slice(0, 240)
        : '';
    const maintenance = saveStoredMaintenance(
      body.enabled,
      rawMsg || DEFAULT_MAINTENANCE_MESSAGE
    );
    const catalog = await getPublicMenuData(false);
    res.json({ ok: true, maintenance, catalog });
  });

  // Public customer endpoint: record placed order for "Pedidos" sheet
  app.post('/api/orders', async (req, res) => {
    const body = (req.body ?? {}) as {
      nombre?: unknown;
      direccion?: unknown;
      pedido?: unknown;
      total?: unknown;
      deliveryType?: unknown;
      rutaUrl?: unknown;
    };
    const result = await recordCustomerOrder(body);
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.status(201).json({
      ok: true,
      id: result.record.id,
      syncedToSheet: result.syncedToSheet,
    });
  });

  // Protected admin endpoint: view orders queue & configure automatic Apps Script webhook
  app.get('/api/admin/orders', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }
    res.json({ ok: true, ...getOrdersAdminSnapshot() });
  });

  app.post('/api/admin/orders', async (req, res) => {
    const verify = await verifyFirebaseAdminToken(req.headers.authorization);
    if (!verify.ok) {
      res.status(verify.status).json({ error: verify.error });
      return;
    }

    const body = (req.body ?? {}) as {
      action?: unknown;
      orderIds?: unknown;
      webhookUrl?: unknown;
    };

    if (body.action === 'mark-synced') {
      const orderIds = Array.isArray(body.orderIds)
        ? body.orderIds.filter((id): id is string => typeof id === 'string')
        : [];
      markOrdersSynced(orderIds);
      res.json({ ok: true, ...getOrdersAdminSnapshot() });
      return;
    }

    if (body.action === 'set-webhook') {
      const urlVal = typeof body.webhookUrl === 'string' ? body.webhookUrl : null;
      const updated = setOrdersWebhookUrl(urlVal);
      if (!updated.ok) {
        res.status(400).json({ error: updated.error });
        return;
      }
      res.json({ ok: true, ...getOrdersAdminSnapshot() });
      return;
    }

    if (body.action === 'test-webhook') {
      if (typeof body.webhookUrl === 'string' && body.webhookUrl.trim()) {
        const saved = setOrdersWebhookUrl(body.webhookUrl);
        if (!saved.ok) {
          res.status(400).json({ error: saved.error });
          return;
        }
      }
      const testResult = await testOrdersWebhookConnection();
      if (!testResult.ok) {
        res.status(400).json({ error: testResult.error, ...getOrdersAdminSnapshot() });
        return;
      }
      res.json({
        ok: true,
        usedEnv: testResult.usedEnv,
        ...getOrdersAdminSnapshot(),
      });
      return;
    }

    res.status(400).json({ error: 'Acción inválida.' });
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

    const catalogWithPhotos = applyServerPhotoOverrides({
      ...catalog,
      maintenance,
      spreadsheetId,
      spreadsheetUrl,
    });

    res.json({
      ok: true,
      adminEmail: verify.email,
      spreadsheetId,
      spreadsheetUrl,
      envSheetConfigured: Boolean(process.env.GOOGLE_SHEET_ID),
      envAdminConfigured: Boolean(process.env.ADMIN_EMAIL),
      customSlots: Object.keys(photosState.photos),
      maintenance,
      catalog: catalogWithPhotos,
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

    const [photosState, maintenance] = await Promise.all([
      ensurePhotosHydrated(),
      ensureMaintenanceHydrated(true),
    ]);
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
      customSlots: Object.keys(photosState.photos),
      maintenance,
      catalog: applyServerPhotoOverrides({
        ...(state.cachedCatalog || DEFAULT_CATALOG_DATA),
        maintenance,
      }),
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
      catalog: applyServerPhotoOverrides(
        nextCatalog ?? {
          ...DEFAULT_CATALOG_DATA,
          source: 'sheets' as const,
          spreadsheetId,
          spreadsheetUrl,
        }
      ),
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
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pollos Tavos server running on http://0.0.0.0:${port}`);
    void getPublicMenuData(false).catch(() => {});
  });
}

startServer();

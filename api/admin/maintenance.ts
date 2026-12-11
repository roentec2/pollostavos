import {
  DEFAULT_MAINTENANCE_MESSAGE,
  ensureMaintenanceHydrated,
  getPublicMenuData,
  saveStoredMaintenance,
  verifyFirebaseAdminToken,
} from '../../server/sheetsBackend.ts';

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
    res.status(verify.status).json({ error: verify.error });
    return;
  }

  if (req.method === 'GET') {
    const maintenance = await ensureMaintenanceHydrated(true);
    res.status(200).json({ ok: true, maintenance });
    return;
  }

  if (req.method === 'POST') {
    const body = (req.body ?? {}) as { enabled?: unknown; message?: unknown };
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
    res.status(200).json({ ok: true, maintenance, catalog });
    return;
  }

  res.status(405).json({ error: 'Method Not Allowed' });
}

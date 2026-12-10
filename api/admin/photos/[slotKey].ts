import {
  deleteStoredPhoto,
  ensurePhotosHydrated,
  getPublicMenuData,
  verifyFirebaseAdminToken,
} from '../../../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'DELETE') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const authHeader =
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization
      : undefined;

  const verify = await verifyFirebaseAdminToken(authHeader);
  if (!verify.ok) {
    res.status(verify.status).json({ error: verify.error });
    return;
  }

  const rawSlot = req.query?.slotKey;
  const slotKey = String(Array.isArray(rawSlot) ? rawSlot[0] : rawSlot || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(slotKey)) {
    res.status(400).json({ error: 'Identificador de foto inválido.' });
    return;
  }

  deleteStoredPhoto(slotKey);
  const catalog = await getPublicMenuData(false);
  const state = await ensurePhotosHydrated();

  res.status(200).json({
    ok: true,
    customSlots: Object.keys(state.photos),
    catalog,
  });
}

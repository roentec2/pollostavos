import {
  ensurePhotosHydrated,
  getPublicMenuData,
  saveStoredPhoto,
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
    const state = await ensurePhotosHydrated();
    res.status(200).json({ ok: true, customSlots: Object.keys(state.photos) });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = (req.body || {}) as {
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
    /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(body.imageData)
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

  res.status(200).json({
    ok: true,
    slotKey: saved.slotKey,
    photoUrl: `/api/photos/${encodeURIComponent(saved.slotKey)}?v=${encodeURIComponent(saved.updatedAt)}`,
    customSlots: Object.keys(state.photos),
    catalog,
  });
}

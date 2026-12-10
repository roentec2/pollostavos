import { getStoredPhotoBinary } from '../../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  send: (body: Buffer) => void;
  end: () => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).end();
    return;
  }

  const rawSlot = req.query?.slotKey;
  const slotKey = String(Array.isArray(rawSlot) ? rawSlot[0] : rawSlot || '').trim();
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
}

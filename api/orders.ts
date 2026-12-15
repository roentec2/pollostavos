import { recordCustomerOrder } from '../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = (req.body ?? {}) as {
    nombre?: unknown;
    direccion?: unknown;
    pedido?: unknown;
    total?: unknown;
    deliveryType?: unknown;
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
}

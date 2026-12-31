import { recordCustomerOrder } from '../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

function parseJsonBody(raw: unknown): Record<string, unknown> {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  return {};
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body = parseJsonBody(req.body);

  try {
    const result = await recordCustomerOrder({
      nombre: body.nombre,
      direccion: body.direccion,
      pedido: body.pedido,
      total: body.total,
      deliveryType: body.deliveryType,
    });
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    res.status(201).json({
      ok: true,
      id: result.record.id,
      syncedToSheet: result.syncedToSheet,
    });
  } catch {
    res.status(500).json({
      ok: false,
      error: 'No se pudo registrar el pedido en este momento.',
    });
  }
}

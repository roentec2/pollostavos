import {
  getOrdersAdminSnapshot,
  markOrdersSynced,
  setOrdersWebhookUrl,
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
    res.status(200).json({ ok: true, ...getOrdersAdminSnapshot() });
    return;
  }

  if (req.method === 'POST') {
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
      res.status(200).json({ ok: true, ...getOrdersAdminSnapshot() });
      return;
    }

    if (body.action === 'set-webhook') {
      const urlVal = typeof body.webhookUrl === 'string' ? body.webhookUrl : null;
      const updated = setOrdersWebhookUrl(urlVal);
      if (!updated.ok) {
        res.status(400).json({ error: updated.error });
        return;
      }
      res.status(200).json({ ok: true, ...getOrdersAdminSnapshot() });
      return;
    }

    res.status(400).json({ error: 'Acción inválida.' });
    return;
  }

  res.status(405).json({ error: 'Method Not Allowed' });
}

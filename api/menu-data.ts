import { getPublicMenuData } from '../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const refreshParam = req.query?.refresh;
  const forceRefresh = refreshParam === '1';

  const catalog = await getPublicMenuData(forceRefresh);
  res.status(200).json(catalog);
}

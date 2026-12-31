import { DEFAULT_CATALOG_DATA } from '../src/data/menuData.ts';
import { getPublicMenuData } from '../server/sheetsBackend.ts';

interface VercelReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  res.setHeader?.('Cache-Control', 'no-store, max-age=0');

  const refreshParam = req.query?.refresh;
  const forceRefresh = refreshParam === '1';

  try {
    const catalog = await getPublicMenuData(forceRefresh);
    res.status(200).json(catalog);
  } catch {
    res.status(200).json({
      ...DEFAULT_CATALOG_DATA,
      spreadsheetId: null,
      spreadsheetUrl: null,
    });
  }
}

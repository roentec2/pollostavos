import {
  buildSheetSeedData,
  parseSheetTablesToCatalog,
  RawSheetTables,
} from '../data/menuData';
import { DynamicCatalogData } from '../types';

export interface CreateSheetResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  isPublicReadable: boolean;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

const TAB_NAMES = ['Promociones', 'Paquetes', 'Menu', 'Complementos', 'Horario'] as const;

export async function createPollosTavosSpreadsheet(
  accessToken: string,
  catalog: DynamicCatalogData
): Promise<CreateSheetResult> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  // 1. Create spreadsheet with the 5 domain tabs
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      properties: {
        title: 'Pollos Tavos — Menú y Horario',
        locale: 'es_MX',
      },
      sheets: TAB_NAMES.map((title) => ({
        properties: {
          title,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  if (!createRes.ok) {
    const errBody = await createRes.text();
    throw new Error(`No se pudo crear la hoja (${createRes.status}): ${errBody}`);
  }

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  };

  const spreadsheetId = created.spreadsheetId;
  const spreadsheetUrl =
    created.spreadsheetUrl ||
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // 2. Populate all 5 tabs with current menu & schedule values
  const seed = buildSheetSeedData(catalog);
  const valueData = TAB_NAMES.map((tab) => ({
    range: `'${tab}'!A1`,
    majorDimension: 'ROWS',
    values: seed[tab],
  }));

  const populateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueData,
      }),
    }
  );

  if (!populateRes.ok) {
    const errBody = await populateRes.text();
    throw new Error(`Hoja creada, pero falló al llenar datos: ${errBody}`);
  }

  // 3. Style header rows (Flame Red #C1121F background, bold white text) & auto-resize columns
  const styleRequests = created.sheets.flatMap((sheet) => {
    const sheetId = sheet.properties.sheetId;
    return [
      {
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.757, green: 0.071, blue: 0.122 },
              textFormat: {
                foregroundColor: { red: 1, green: 1, blue: 1 },
                bold: true,
                fontSize: 10,
              },
              horizontalAlignment: 'LEFT',
            },
          },
          fields:
            'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)',
        },
      },
      {
        autoResizeDimensions: {
          dimensions: {
            sheetId,
            dimension: 'COLUMNS',
            startIndex: 0,
            endIndex: 7,
          },
        },
      },
    ];
  });

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ requests: styleRequests }),
    }
  ).catch(() => {
    // Formatting is non-critical; continue if styling request fails
  });

  // 4. Enable read-only link sharing for customers via drive.file scope
  let isPublicReadable = false;
  try {
    const permRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${spreadsheetId}/permissions`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      }
    );
    isPublicReadable = permRes.ok;
  } catch {
    isPublicReadable = false;
  }

  return { spreadsheetId, spreadsheetUrl, isPublicReadable };
}

export async function fetchSpreadsheetWithToken(
  accessToken: string,
  spreadsheetId: string
): Promise<DynamicCatalogData> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
  };

  // Best practice: fetch spreadsheet metadata first to identify actual tab names
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,spreadsheetUrl,sheets.properties.title`,
    { headers }
  );

  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(
      `No se pudo leer la hoja de Google Sheets (${metaRes.status}): ${errText}`
    );
  }

  const meta = (await metaRes.json()) as {
    spreadsheetUrl?: string;
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  const existingTitles = (meta.sheets || [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  // Match desired tab names case-insensitively
  const matchTab = (target: string) =>
    existingTitles.find(
      (t) =>
        t
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '') === target.toLowerCase()
    );

  const matchedPairs = TAB_NAMES.map((target) => ({
    target,
    actual: matchTab(target),
  })).filter((pair): pair is { target: (typeof TAB_NAMES)[number]; actual: string } =>
    Boolean(pair.actual)
  );

  if (matchedPairs.length === 0) {
    throw new Error(
      'La hoja no contiene pestañas con los nombres esperados (Promociones, Paquetes, Menu, Complementos, Horario).'
    );
  }

  const rangesQuery = matchedPairs
    .map((p) => `ranges=${encodeURIComponent(`'${p.actual}'!A1:G200`)}`)
    .join('&');

  const batchRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${rangesQuery}`,
    { headers }
  );

  if (!batchRes.ok) {
    const errText = await batchRes.text();
    throw new Error(`Error al descargar valores de la hoja: ${errText}`);
  }

  const batchData = (await batchRes.json()) as {
    valueRanges?: Array<{ range?: string; values?: string[][] }>;
  };

  const tables: RawSheetTables = {};
  (batchData.valueRanges || []).forEach((vr, idx) => {
    const target = matchedPairs[idx]?.target;
    if (target && vr.values) {
      tables[target] = vr.values;
    }
  });

  return parseSheetTablesToCatalog(tables, spreadsheetId, meta.spreadsheetUrl);
}

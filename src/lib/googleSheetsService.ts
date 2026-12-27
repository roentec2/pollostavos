import {
  buildSheetSeedData,
  parseSheetTablesToCatalog,
  RawSheetTables,
} from '../data/menuData';
import { DynamicCatalogData, OrderLogRecord } from '../types';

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

const CATALOG_TAB_NAMES = ['Promociones', 'Paquetes', 'Menu', 'Complementos', 'Horario'] as const;
const CREATE_TAB_NAMES = [...CATALOG_TAB_NAMES, 'Pedidos'] as const;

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
      sheets: CREATE_TAB_NAMES.map((title) => ({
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

  // 2. Populate all 6 tabs (including Pedidos headers)
  const seed = buildSheetSeedData(catalog);
  const valueData = CREATE_TAB_NAMES.map((tab) => ({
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

  const matchedPairs = CATALOG_TAB_NAMES.map((target) => ({
    target,
    actual: matchTab(target),
  })).filter((pair): pair is { target: (typeof CATALOG_TAB_NAMES)[number]; actual: string } =>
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

function formatOrderTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      timeZone: 'America/Monterrey',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export async function syncOrdersToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  orders: OrderLogRecord[]
): Promise<{ syncedIds: string[]; tabCreated: boolean; tabTitle: string }> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties(sheetId,title)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(
      `No se pudo abrir la hoja de Google Sheets (${metaRes.status}): ${errText}`
    );
  }

  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const existingPedidos = (meta.sheets || []).find((s) => {
    const t = s.properties?.title || '';
    return (
      t
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') === 'pedidos'
    );
  });

  let tabTitle = existingPedidos?.properties?.title || 'Pedidos';
  let tabCreated = false;

  if (!existingPedidos) {
    const addRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requests: [
            {
              addSheet: {
                properties: {
                  title: 'Pedidos',
                  gridProperties: { frozenRowCount: 1 },
                },
              },
            },
          ],
        }),
      }
    );

    if (!addRes.ok) {
      const errText = await addRes.text();
      throw new Error(`No se pudo crear la pestaña "Pedidos": ${errText}`);
    }

    const addData = (await addRes.json()) as {
      replies?: Array<{ addSheet?: { properties?: { sheetId?: number } } }>;
    };
    const newSheetId = addData.replies?.[0]?.addSheet?.properties?.sheetId;
    tabCreated = true;
    tabTitle = 'Pedidos';

    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'Pedidos'!A1:F1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          values: [['Nombre', 'Direccion', 'Pedido', 'Total', 'Fecha', 'Ruta_Mapa']],
        }),
      }
    );

    if (typeof newSheetId === 'number') {
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            requests: [
              {
                repeatCell: {
                  range: { sheetId: newSheetId, startRowIndex: 0, endRowIndex: 1 },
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
                    sheetId: newSheetId,
                    dimension: 'COLUMNS',
                    startIndex: 0,
                    endIndex: 6,
                  },
                },
              },
            ],
          }),
        }
      ).catch(() => {});
    }
  } else {
    // Ensure header row exists (and append Ruta_Mapa header in F1 if missing on older 5-col tabs)
    const checkHeaderRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
        `'${tabTitle}'!A1:F1`
      )}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (checkHeaderRes.ok) {
      const checkJson = (await checkHeaderRes.json()) as {
        values?: string[][];
      };
      const headerRow = checkJson.values?.[0] || [];
      if (headerRow.length === 0) {
        await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
            `'${tabTitle}'!A1:F1`
          )}?valueInputOption=USER_ENTERED`,
          {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              values: [['Nombre', 'Direccion', 'Pedido', 'Total', 'Fecha', 'Ruta_Mapa']],
            }),
          }
        );
      } else if (!String(headerRow[5] ?? '').trim()) {
        await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
            `'${tabTitle}'!F1`
          )}?valueInputOption=USER_ENTERED`,
          {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              values: [['Ruta_Mapa']],
            }),
          }
        );
      }
    }
  }

  const pending = orders.filter((o) => !o.syncedToSheet);
  if (pending.length === 0) {
    return { syncedIds: [], tabCreated, tabTitle };
  }

  const rows = pending.map((order) => [
    order.nombre,
    order.direccion,
    order.pedido,
    `$${Number(order.total || 0).toFixed(2)}`,
    formatOrderTimestamp(order.createdAt),
    order.rutaUrl || '',
  ]);

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${tabTitle}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ values: rows }),
    }
  );

  if (!appendRes.ok) {
    const errText = await appendRes.text();
    throw new Error(
      `No se pudieron guardar los pedidos en Google Sheets: ${errText}`
    );
  }

  return {
    syncedIds: pending.map((o) => o.id),
    tabCreated,
    tabTitle,
  };
}

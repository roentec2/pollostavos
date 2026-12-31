import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Lock,
  LogOut,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  createPollosTavosSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetWithToken,
  syncOrdersToGoogleSheet,
} from '../lib/googleSheetsService';
import {
  AuthPopupBlockedError,
  getAccessToken,
  getFirebaseIdToken,
  googleSignIn,
  googleSignInWithRedirect,
  isEmbeddedInIframe,
  isSameOriginAuthDomain,
  logout,
} from '../lib/firebaseAuth';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  deleteSheetConfigFromFirestore,
  deleteSitePhotoFromFirestore,
  fetchPrivateSheetConfigFromFirestore,
  saveMaintenanceToFirestore,
  savePublicCatalogToFirestore,
  saveSheetConfigToFirestore,
  saveSitePhotoToFirestore,
} from '../lib/firestoreStore';
import { compressImageFile } from '../lib/imageUpload';
import {
  buildPhotoSlotsFromCatalog,
  type PhotoSection,
  type PhotoSlotDescriptor,
} from '../lib/photoSlots';
import {
  DynamicCatalogData,
  type MaintenanceStatus,
  type OrderLogRecord,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface AdminPageProps {
  user: User | null;
  hasToken: boolean;
  initialAuthError?: string | null;
  onAuthChange: (user: User | null, hasToken: boolean) => void;
  catalog: DynamicCatalogData;
  onCatalogUpdated: (next: DynamicCatalogData) => void;
  onExitAdmin: () => void;
}

type PendingConfirmation =
  | { type: 'create' }
  | { type: 'unlink' }
  | { type: 'sync-auth'; spreadsheetId: string }
  | null;

interface AdminSheetInfoResponse {
  ok?: boolean;
  adminEmail?: string;
  spreadsheetId?: string | null;
  spreadsheetUrl?: string | null;
  envSheetConfigured?: boolean;
  envAdminConfigured?: boolean;
  customSlots?: string[];
  maintenance?: MaintenanceStatus;
  catalog?: DynamicCatalogData;
  needsClaim?: boolean;
  error?: string;
}

const PHOTO_SECTION_TABS: { id: PhotoSection; label: string }[] = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'promociones', label: 'Promociones' },
  { id: 'menu', label: 'Menú' },
  { id: 'paquetes', label: 'Paquetes' },
  { id: 'complementos', label: 'Complementos' },
];

const APPS_SCRIPT_ORDERS_SNIPPET = `function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Pedidos') || ss.getSheetByName('pedidos') || ss.insertSheet('Pedidos');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Nombre', 'Direccion', 'Pedido', 'Total', 'Fecha']);
  }
  var raw = e && e.postData && e.postData.contents ? e.postData.contents : '';
  var data = raw ? JSON.parse(raw) : (e && e.parameter ? e.parameter : {});
  sheet.appendRow([
    data.nombre || '',
    data.direccion || '',
    data.pedido || '',
    data.total || '',
    data.fecha || ''
  ]);
  return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
}`;

export function AdminPage({
  user,
  hasToken,
  initialAuthError,
  onAuthChange,
  catalog,
  onCatalogUpdated,
  onExitAdmin,
}: AdminPageProps) {
  const [adminVerified, setAdminVerified] = useState(false);
  const [needsClaim, setNeedsClaim] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [privateSheetId, setPrivateSheetId] = useState<string | null>(null);
  const [privateSheetUrl, setPrivateSheetUrl] = useState<string | null>(null);
  const [envSheetConfigured, setEnvSheetConfigured] = useState(false);
  const [envAdminConfigured, setEnvAdminConfigured] = useState(false);
  const [customSlotKeys, setCustomSlotKeys] = useState<string[]>([]);
  const [activePhotoSection, setActivePhotoSection] = useState<PhotoSection>('inicio');
  const [uploadingSlotKey, setUploadingSlotKey] = useState<string | null>(null);

  const [maintenanceEnabled, setMaintenanceEnabled] = useState<boolean>(
    Boolean(catalog.maintenance?.enabled)
  );
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    catalog.maintenance?.message || DEFAULT_MAINTENANCE_MESSAGE
  );
  const [togglingMaintenance, setTogglingMaintenance] = useState(false);

  const [orders, setOrders] = useState<OrderLogRecord[]>([]);
  const [ordersWebhookUrl, setOrdersWebhookUrl] = useState('');
  const [envWebhookConfigured, setEnvWebhookConfigured] = useState(false);
  const [lastWebhookError, setLastWebhookError] = useState<string | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [syncingOrders, setSyncingOrders] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [showWebhookConfig, setShowWebhookConfig] = useState(false);

  const [sheetInput, setSheetInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation>(null);
  const [copiedKey, setCopiedKey] = useState<'sheet' | 'email' | 'script' | null>(null);
  const onCatalogUpdatedRef = useRef(onCatalogUpdated);
  onCatalogUpdatedRef.current = onCatalogUpdated;
  const lastVerifiedUidRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingPhotoSlotRef = useRef<PhotoSlotDescriptor | null>(null);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => !o.syncedToSheet).length,
    [orders]
  );

  const customSlotSet = useMemo(() => new Set(customSlotKeys), [customSlotKeys]);
  const allPhotoSlots = useMemo(
    () => buildPhotoSlotsFromCatalog(catalog, customSlotSet),
    [catalog, customSlotSet]
  );
  const visiblePhotoSlots = useMemo(
    () => allPhotoSlots.filter((slot) => slot.section === activePhotoSection),
    [allPhotoSlots, activePhotoSection]
  );

  const fetchAdminOrders = useCallback(async (explicitIdToken?: string) => {
    const idToken = explicitIdToken || (await getFirebaseIdToken());
    if (!idToken) return;
    setLoadingOrders(true);
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        ok?: boolean;
        orders?: OrderLogRecord[];
        webhookUrl?: string | null;
        envWebhookConfigured?: boolean;
        lastWebhookError?: string | null;
      };
      if (payload.ok && Array.isArray(payload.orders)) {
        setOrders(payload.orders);
        setOrdersWebhookUrl(payload.webhookUrl || '');
        setEnvWebhookConfigured(Boolean(payload.envWebhookConfigured));
        setLastWebhookError(payload.lastWebhookError || null);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  const verifyAdminSession = useCallback(async () => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) {
      setAdminVerified(false);
      setNeedsClaim(false);
      setPrivateSheetId(null);
      setPrivateSheetUrl(null);
      return;
    }

    setCheckingAccess(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/admin/sheet-info', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await res.json()) as AdminSheetInfoResponse;

      if (res.ok && data.ok) {
        setAdminVerified(true);
        setNeedsClaim(false);
        setAdminEmail(data.adminEmail || user?.email || null);
        setEnvSheetConfigured(Boolean(data.envSheetConfigured));
        setEnvAdminConfigured(Boolean(data.envAdminConfigured));
        if (Array.isArray(data.customSlots)) {
          setCustomSlotKeys(data.customSlots);
        }
        if (data.maintenance) {
          setMaintenanceEnabled(Boolean(data.maintenance.enabled));
          setMaintenanceMessage(
            data.maintenance.message || DEFAULT_MAINTENANCE_MESSAGE
          );
        }

        if (data.spreadsheetId && data.spreadsheetUrl) {
          setPrivateSheetId(data.spreadsheetId);
          setPrivateSheetUrl(data.spreadsheetUrl);
          setSheetInput(data.spreadsheetUrl);
          if (data.catalog) onCatalogUpdatedRef.current(data.catalog);
        } else {
          // Restore saved sheet link from Firestore if server restarted
          try {
            const fsConfig = await fetchPrivateSheetConfigFromFirestore();
            if (fsConfig?.spreadsheetId) {
              setPrivateSheetId(fsConfig.spreadsheetId);
              setPrivateSheetUrl(fsConfig.spreadsheetUrl);
              setSheetInput(fsConfig.spreadsheetUrl);
              const restoreRes = await fetch('/api/sheet-config', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({
                  spreadsheetId: fsConfig.spreadsheetId,
                  spreadsheetUrl: fsConfig.spreadsheetUrl,
                }),
              });
              if (restoreRes.ok) {
                const restored = (await restoreRes.json()) as {
                  catalog?: DynamicCatalogData;
                };
                if (restored.catalog) onCatalogUpdatedRef.current(restored.catalog);
              }
            } else {
              setPrivateSheetId(null);
              setPrivateSheetUrl(null);
              if (data.catalog) onCatalogUpdatedRef.current(data.catalog);
            }
          } catch {
            setPrivateSheetId(null);
            setPrivateSheetUrl(null);
            if (data.catalog) onCatalogUpdatedRef.current(data.catalog);
          }
        }

        void fetchAdminOrders(idToken);
      } else {
        setAdminVerified(false);
        setNeedsClaim(Boolean(data.needsClaim));
        setPrivateSheetId(null);
        setPrivateSheetUrl(null);
        if (!data.needsClaim) {
          setErrorMessage(data.error || 'No tienes permisos de administrador.');
        }
      }
    } catch {
      setAdminVerified(false);
      setErrorMessage('Error al verificar permisos con el servidor.');
    } finally {
      setCheckingAccess(false);
    }
  }, [user?.email, fetchAdminOrders]);

  const userUid = user?.uid ?? null;
  useEffect(() => {
    if (userUid) {
      if (lastVerifiedUidRef.current === userUid) return;
      lastVerifiedUidRef.current = userUid;
      verifyAdminSession();
    } else {
      lastVerifiedUidRef.current = null;
      setAdminVerified(false);
      setNeedsClaim(false);
      setPrivateSheetId(null);
      setPrivateSheetUrl(null);
    }
  }, [userUid, verifyAdminSession]);

  useEffect(() => {
    if (initialAuthError && !user) {
      setErrorMessage(initialAuthError);
      setPopupBlocked(true);
    }
  }, [initialAuthError, user]);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setPopupBlocked(false);
    setIsBusy(true);
    try {
      const res = await googleSignIn();
      if (res) {
        onAuthChange(res.user, Boolean(res.accessToken));
      } else {
        setStatusMessage('Redirigiendo a Google para iniciar sesión...');
      }
    } catch (err) {
      if (err instanceof AuthPopupBlockedError) {
        setPopupBlocked(true);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con Google.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage('Redirigiendo a Google para iniciar sesión...');
    setIsBusy(true);
    try {
      await googleSignInWithRedirect();
    } catch (err) {
      setStatusMessage(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con redirección.'
      );
      setIsBusy(false);
    }
  };

  const handleClaimAdmin = async () => {
    const idToken = await getFirebaseIdToken();
    if (!idToken) return;
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/admin/sheet-info', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await res.json()) as AdminSheetInfoResponse;
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo registrar administrador.');
      }
      setStatusMessage('Cuenta registrada como administradora.');
      await verifyAdminSession();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al registrar administrador.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onAuthChange(null, false);
    setAdminVerified(false);
    setNeedsClaim(false);
    setPrivateSheetId(null);
    setPrivateSheetUrl(null);
    setStatusMessage('Sesión cerrada.');
    setErrorMessage(null);
  };

  const ensureSheetsToken = async (): Promise<string | null> => {
    const existing = getAccessToken();
    if (existing) return existing;
    const res = await googleSignIn();
    if (res) {
      onAuthChange(res.user, Boolean(res.accessToken));
      return res.accessToken;
    }
    return null;
  };

  const executeCreateSheet = async () => {
    setPendingConfirm(null);
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const token = await ensureSheetsToken();
      if (!token) {
        setStatusMessage('Redirigiendo a Google para autorizar acceso...');
        return;
      }
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Vuelve a iniciar sesión con Google para crear la hoja.');
      }

      const result = await createPollosTavosSpreadsheet(token, catalog);
      const freshCatalog = await fetchSpreadsheetWithToken(
        token,
        result.spreadsheetId
      );

      const saveRes = await fetch('/api/sheet-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          spreadsheetId: result.spreadsheetId,
          spreadsheetUrl: result.spreadsheetUrl,
          snapshot: freshCatalog,
        }),
      });

      if (!saveRes.ok) {
        const errData = (await saveRes.json()) as { error?: string };
        throw new Error(errData.error || 'No se pudo guardar la configuración.');
      }

      const payload = (await saveRes.json()) as {
        spreadsheetId: string;
        spreadsheetUrl: string;
        catalog: DynamicCatalogData;
      };
      setPrivateSheetId(payload.spreadsheetId);
      setPrivateSheetUrl(payload.spreadsheetUrl);
      setSheetInput(payload.spreadsheetUrl);
      onCatalogUpdated(payload.catalog);
      try {
        await saveSheetConfigToFirestore(payload.spreadsheetId, payload.spreadsheetUrl);
        await savePublicCatalogToFirestore(payload.catalog);
      } catch {
        // Non-fatal if user is server-only admin without Firestore rule entry
      }
      setStatusMessage(
        result.isPublicReadable
          ? '¡Hoja privada creada y respaldada en Firebase! Ya puedes abrirla y editarla desde cualquier dispositivo.'
          : '¡Hoja creada! Compártela como "Cualquier persona con el enlace: Lector" para sincronización automática.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al generar la hoja.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const executeSyncFromAuthSheet = async (spreadsheetId: string) => {
    setPendingConfirm(null);
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sesión expirada. Inicia sesión nuevamente.');
      }

      const token = getAccessToken();
      let snapshot: DynamicCatalogData | undefined;
      if (token) {
        snapshot = await fetchSpreadsheetWithToken(token, spreadsheetId);
      }

      const saveRes = await fetch('/api/sheet-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          spreadsheetId,
          spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
          snapshot,
        }),
      });

      const payload = (await saveRes.json()) as {
        error?: string;
        spreadsheetId?: string;
        spreadsheetUrl?: string;
        catalog?: DynamicCatalogData;
      };

      if (!saveRes.ok) {
        throw new Error(payload.error || 'No se pudo sincronizar la hoja.');
      }

      if (payload.spreadsheetId) setPrivateSheetId(payload.spreadsheetId);
      if (payload.spreadsheetUrl) setPrivateSheetUrl(payload.spreadsheetUrl);
      if (payload.catalog) {
        onCatalogUpdated(payload.catalog);
        try {
          if (payload.spreadsheetId && payload.spreadsheetUrl) {
            await saveSheetConfigToFirestore(payload.spreadsheetId, payload.spreadsheetUrl);
          }
          await savePublicCatalogToFirestore(payload.catalog);
        } catch {
          // Non-fatal if server-only admin
        }
      }
      setStatusMessage('Menú y horario actualizados para tus clientes.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al sincronizar la hoja.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const executeUnlink = async () => {
    setPendingConfirm(null);
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) throw new Error('Sesión expirada.');
      const res = await fetch('/api/sheet-config', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await res.json()) as {
        error?: string;
        catalog?: DynamicCatalogData;
      };
      if (!res.ok) throw new Error(data.error || 'No se pudo desvincular.');
      if (data.catalog) onCatalogUpdated(data.catalog);
      try {
        await deleteSheetConfigFromFirestore();
      } catch {
        // Non-fatal
      }
      setPrivateSheetId(null);
      setPrivateSheetUrl(null);
      setSheetInput('');
      setStatusMessage('Hoja desvinculada. Se restauró el menú integrado.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo desvincular la hoja.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleLinkOrSyncClick = () => {
    const id = extractSpreadsheetId(sheetInput) || privateSheetId || null;
    if (!id) {
      setErrorMessage('Ingresa un enlace o ID válido de Google Sheets.');
      return;
    }
    setPendingConfirm({ type: 'sync-auth', spreadsheetId: id });
  };

  const copyValue = async (key: 'sheet' | 'email' | 'script', value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSyncOrdersToSheet = async () => {
    const targetSheetId = extractSpreadsheetId(sheetInput) || privateSheetId;
    if (!targetSheetId) {
      setErrorMessage(
        'Primero genera o vincula tu hoja de Google Sheets para crear la pestaña "Pedidos".'
      );
      return;
    }

    setSyncingOrders(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const token = await ensureSheetsToken();
      if (!token) {
        setStatusMessage('Redirigiendo a Google para autorizar acceso...');
        return;
      }
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error(
          'Vuelve a iniciar sesión con Google para escribir en tu hoja.'
        );
      }

      const result = await syncOrdersToGoogleSheet(token, targetSheetId, orders);

      if (result.syncedIds.length > 0) {
        const markRes = await fetch('/api/admin/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            action: 'mark-synced',
            orderIds: result.syncedIds,
          }),
        });
        if (markRes.ok) {
          const markJson = (await markRes.json()) as {
            orders?: OrderLogRecord[];
          };
          if (Array.isArray(markJson.orders)) {
            setOrders(markJson.orders);
          }
        }
      }

      if (result.tabCreated && result.syncedIds.length > 0) {
        setStatusMessage(
          `Se creó la pestaña "${result.tabTitle}" y se enviaron ${result.syncedIds.length} pedido(s) a Google Sheets.`
        );
      } else if (result.tabCreated) {
        setStatusMessage(
          `Se creó la pestaña "${result.tabTitle}" (Nombre, Direccion, Pedido, Total, Fecha) en tu Google Sheet.`
        );
      } else if (result.syncedIds.length > 0) {
        setStatusMessage(
          `Se guardaron ${result.syncedIds.length} pedido(s) nuevos en la pestaña "${result.tabTitle}".`
        );
      } else {
        setStatusMessage(
          `La pestaña "${result.tabTitle}" ya existe y no hay pedidos pendientes por enviar.`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudieron sincronizar los pedidos a Google Sheets.'
      );
    } finally {
      setSyncingOrders(false);
    }
  };

  const handleSaveOrdersWebhook = async () => {
    setSavingWebhook(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      }
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'set-webhook',
          webhookUrl: ordersWebhookUrl.trim(),
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        webhookUrl?: string | null;
        lastWebhookError?: string | null;
      };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'No se pudo guardar el webhook.');
      }
      setOrdersWebhookUrl(payload.webhookUrl || '');
      setLastWebhookError(payload.lastWebhookError || null);
      setStatusMessage(
        payload.webhookUrl
          ? 'URL guardada. Ahora presiona "Probar envío" para verificar que llegue a tu pestaña "Pedidos" (y en Vercel agrégala también en GOOGLE_ORDERS_WEBHOOK_URL + Redeploy).'
          : 'Webhook de envío automático eliminado.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al guardar la URL del webhook.'
      );
    } finally {
      setSavingWebhook(false);
    }
  };

  const handleTestOrdersWebhook = async () => {
    setTestingWebhook(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      }
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'test-webhook',
          webhookUrl: ordersWebhookUrl.trim(),
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        usedEnv?: boolean;
        webhookUrl?: string | null;
        lastWebhookError?: string | null;
      };
      setLastWebhookError(payload.lastWebhookError || null);
      if (payload.webhookUrl !== undefined) {
        setOrdersWebhookUrl(payload.webhookUrl || '');
      }
      if (!res.ok || !payload.ok) {
        throw new Error(
          payload.error || 'Google Apps Script no aceptó el envío de prueba.'
        );
      }
      setStatusMessage(
        payload.usedEnv
          ? '¡Conexión exitosa con GOOGLE_ORDERS_WEBHOOK_URL! Revisa tu pestaña "Pedidos": ya debe aparecer una fila de prueba.'
          : '¡Conexión exitosa con tu Apps Script! Ya debe aparecer una fila de prueba en tu pestaña "Pedidos".'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al probar el webhook.'
      );
    } finally {
      setTestingWebhook(false);
    }
  };

  const triggerPhotoUpload = (slot: PhotoSlotDescriptor) => {
    pendingPhotoSlotRef.current = slot;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handlePhotoFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const slot = pendingPhotoSlotRef.current;
    pendingPhotoSlotRef.current = null;
    if (!file || !slot) return;

    setUploadingSlotKey(slot.slotKey);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const compressed = await compressImageFile(file);
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      }

      const res = await fetch('/api/admin/photos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          slotKey: slot.slotKey,
          section: slot.section,
          label: slot.label,
          imageData: compressed.dataUrl,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        customSlots?: string[];
        catalog?: DynamicCatalogData;
      };

      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'No se pudo subir la foto.');
      }

      if (Array.isArray(payload.customSlots)) {
        setCustomSlotKeys(payload.customSlots);
      } else {
        setCustomSlotKeys((prev) =>
          Array.from(new Set([...prev, slot.slotKey]))
        );
      }

      if (payload.catalog) {
        onCatalogUpdated(payload.catalog);
      }

      try {
        await saveSitePhotoToFirestore(
          slot.slotKey,
          slot.section,
          slot.label,
          compressed.dataUrl
        );
      } catch {
        // Non-fatal if server-only admin without Firestore rule entry
      }

      setStatusMessage(
        `Foto de "${slot.label}" actualizada (${compressed.sizeKB} KB) y visible desde cualquier dispositivo.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al subir la fotografía.'
      );
    } finally {
      setUploadingSlotKey(null);
    }
  };

  const handleResetPhoto = async (slot: PhotoSlotDescriptor) => {
    setUploadingSlotKey(slot.slotKey);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      }

      const res = await fetch(
        `/api/admin/photos/${encodeURIComponent(slot.slotKey)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        customSlots?: string[];
        catalog?: DynamicCatalogData;
      };

      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'No se pudo restaurar la foto.');
      }

      if (Array.isArray(payload.customSlots)) {
        setCustomSlotKeys(payload.customSlots);
      } else {
        setCustomSlotKeys((prev) => prev.filter((k) => k !== slot.slotKey));
      }

      if (payload.catalog) {
        onCatalogUpdated(payload.catalog);
      }

      try {
        await deleteSitePhotoFromFirestore(slot.slotKey);
      } catch {
        // Non-fatal
      }

      setStatusMessage(`Se restauró la foto original de "${slot.label}".`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al restaurar la foto.'
      );
    } finally {
      setUploadingSlotKey(null);
    }
  };

  const handleSaveMaintenance = async (
    nextEnabled: boolean,
    nextMessageOverride?: string
  ) => {
    setTogglingMaintenance(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const finalMessage =
      (nextMessageOverride ?? maintenanceMessage).trim().slice(0, 240) ||
      DEFAULT_MAINTENANCE_MESSAGE;

    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
      }

      const res = await fetch('/api/admin/maintenance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          enabled: nextEnabled,
          message: finalMessage,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        maintenance?: MaintenanceStatus;
        catalog?: DynamicCatalogData;
      };

      if (!res.ok || !payload.ok) {
        throw new Error(
          payload.error || 'No se pudo actualizar el modo mantenimiento.'
        );
      }

      setMaintenanceEnabled(nextEnabled);
      setMaintenanceMessage(finalMessage);
      if (payload.catalog) {
        onCatalogUpdated(payload.catalog);
      }

      try {
        await saveMaintenanceToFirestore(nextEnabled, finalMessage);
      } catch {
        // Non-fatal if secondary admin is not in /admins Firestore registry
      }

      setStatusMessage(
        nextEnabled
          ? 'Modo Mantenimiento ACTIVADO: tus clientes ven el aviso mientras editas el menú.'
          : 'Modo Mantenimiento DESACTIVADO: la tienda ya está visible al público.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Error al cambiar el modo mantenimiento.'
      );
    } finally {
      setTogglingMaintenance(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExitAdmin}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-on-surface-variant hover:text-flame-red cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la tienda</span>
        </button>
        <span className="text-xs font-bold text-on-surface-variant flex items-center gap-1">
          <Lock className="w-3.5 h-3.5 text-roast-amber" />
          <span>Acceso privado de administrador</span>
        </span>
      </div>

      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-warm-creamy-surface border-b border-outline-variant/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-flame-red/10 text-flame-red flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-extrabold text-charcoal-black truncate">
                Administración de Menú — Pollos Tavos
              </h1>
              <p className="text-xs text-on-surface-variant truncate">
                Acceso exclusivo para gestionar tu hoja de Google Sheets desde cualquier dispositivo
              </p>
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs font-bold text-on-surface-variant hover:text-flame-red flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Salir</span>
            </button>
          )}
        </div>

        <div className="p-5 space-y-5">
          {/* Not signed in */}
          {!user && (
            <div className="rounded-xl border border-outline-variant/30 p-5 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-secondary-fixed text-secondary flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="font-headline text-base font-extrabold text-charcoal-black">
                  Inicia sesión con tu cuenta de Google
                </h2>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Solo la cuenta administradora autorizada puede abrir el enlace de Google Sheets o modificar el catálogo de la aplicación.
                </p>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-lg bg-white border border-[#747775]/40 text-[#1f1f1f] font-medium text-sm shadow-xs hover:bg-[#f8f9fa] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
              >
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-4 h-4 flex-shrink-0"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </button>
              {popupBlocked && (
                <div className="max-w-md mx-auto text-left rounded-xl bg-amber-50 border border-roast-amber/40 p-3.5 text-xs text-charcoal-black space-y-1.5">
                  <p className="font-extrabold text-roast-amber">
                    ¿Cómo permitir el inicio de sesión con Google?
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-on-surface-variant leading-snug">
                    <li>
                      <strong>En PC (Chrome/Edge):</strong> haz clic en el ícono de ventana bloqueada en la barra de direcciones (arriba a la derecha) y elige <strong>Permitir siempre ventanas emergentes</strong>.
                    </li>
                    <li>
                      <strong>En iPhone (Safari):</strong> ve a <em>Ajustes → Safari</em> y desactiva <strong>Bloquear ventanas</strong> (o pulsa <strong>Permitir</strong> cuando aparezca el aviso).
                    </li>
                    <li>
                      <strong>Desde WhatsApp/Facebook:</strong> toca los 3 puntos y elige <strong>Abrir en Chrome / Safari</strong>.
                    </li>
                  </ul>
                </div>
              )}
              {!isEmbeddedInIframe() && isSameOriginAuthDomain() && (
                <div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleGoogleRedirectSignIn}
                    className="text-xs font-bold text-roast-amber hover:text-flame-red underline underline-offset-2 cursor-pointer disabled:opacity-50"
                  >
                    Entrar sin ventana emergente
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Signed in, checking server permissions */}
          {user && checkingAccess && (
            <div className="py-8 text-center text-sm font-semibold text-on-surface-variant">
              Verificando permisos de administrador...
            </div>
          )}

          {/* First-run Admin Claim */}
          {user && !checkingAccess && needsClaim && (
            <div className="rounded-xl bg-warm-creamy-surface border-2 border-roast-amber p-4 space-y-3">
              <h2 className="font-headline text-base font-extrabold text-charcoal-black">
                Registrar cuenta administradora
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Aún no hay un correo administrador configurado en el servidor. ¿Deseas registrar a{' '}
                <strong>{user.email}</strong> como la única cuenta autorizada para administrar la app y acceder a Google Sheets?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-charcoal-black cursor-pointer"
                >
                  Usar otra cuenta
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleClaimAdmin}
                  className="px-4 py-2 rounded-lg bg-flame-red text-white text-xs font-extrabold cursor-pointer"
                >
                  Confirmar como Administrador
                </button>
              </div>
            </div>
          )}

          {/* Signed in, but server rejected or failed verification */}
          {user && !checkingAccess && !needsClaim && !adminVerified && (
            <div className="rounded-xl bg-error-container/40 border border-flame-red/30 p-4 space-y-3">
              <div className="space-y-1">
                <h2 className="font-headline text-base font-extrabold text-charcoal-black">
                  No se pudo verificar el acceso de administrador
                </h2>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Iniciaste sesión como <strong>{user.email || 'cuenta sin correo'}</strong>, pero el servidor aún no confirmó permisos para entrar al panel.
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-charcoal-black cursor-pointer"
                >
                  Usar otra cuenta
                </button>
                <button
                  type="button"
                  disabled={checkingAccess}
                  onClick={() => void verifyAdminSession()}
                  className="px-4 py-2 rounded-lg bg-flame-red text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Reintentar verificación
                </button>
              </div>
            </div>
          )}

          {/* Verified Admin Controls */}
          {user && !checkingAccess && adminVerified && (
            <>
              {/* Direct Access to Sheet */}
              <div className="rounded-xl bg-warm-cream border border-outline-variant/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
                    <span className="text-xs font-extrabold text-charcoal-black truncate">
                      Administrador verificado: {adminEmail}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    {privateSheetUrl
                      ? 'Tu hoja está conectada y oculta para los clientes.'
                      : 'Aún no has vinculado una hoja de Google Sheets.'}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {privateSheetUrl && (
                    <a
                      href={privateSheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm whitespace-nowrap transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Abrir mi Hoja de Google Sheets</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* One-Click Maintenance Mode Control */}
              <div
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  maintenanceEnabled
                    ? 'bg-amber-50 border-roast-amber shadow-xs'
                    : 'bg-surface-container-lowest border-outline-variant/30'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        maintenanceEnabled
                          ? 'bg-roast-amber text-white'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-extrabold text-charcoal-black">
                          Modo Mantenimiento / Editando
                        </h2>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            maintenanceEnabled
                              ? 'bg-flame-red text-white'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {maintenanceEnabled ? 'Activo (Tienda oculta)' : 'Inactivo (Tienda pública)'}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-snug">
                        Oculta el menú con un clic mientras haces ajustes; tú puedes seguir entrando a <code>/admin</code>.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={togglingMaintenance || isBusy}
                    onClick={() => handleSaveMaintenance(!maintenanceEnabled)}
                    className={`px-4 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap transition-all cursor-pointer disabled:opacity-50 ${
                      maintenanceEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-roast-amber hover:bg-flame-red text-white'
                    }`}
                  >
                    <Power className="w-4 h-4" />
                    <span>
                      {togglingMaintenance
                        ? 'Guardando...'
                        : maintenanceEnabled
                        ? 'Desactivar y Abrir Tienda'
                        : 'Activar Modo Mantenimiento'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    maxLength={240}
                    value={maintenanceMessage}
                    onChange={(e) => setMaintenanceMessage(e.target.value)}
                    placeholder={DEFAULT_MAINTENANCE_MESSAGE}
                    aria-label="Mensaje visible en modo mantenimiento"
                    className="flex-1 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs text-charcoal-black outline-none focus:border-roast-amber"
                  />
                  {maintenanceEnabled && (
                    <button
                      type="button"
                      disabled={togglingMaintenance || isBusy}
                      onClick={() => handleSaveMaintenance(true, maintenanceMessage)}
                      className="px-3.5 py-2 rounded-lg bg-charcoal-black hover:bg-charcoal-black/90 text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      Guardar mensaje
                    </button>
                  )}
                </div>
              </div>

              {/* Create / Link Actions */}
              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-xl border border-outline-variant/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-charcoal-black">
                      Crear hoja automática desde cero
                    </h2>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Genera en tu Google Drive la hoja con Promociones, Paquetes, Menu, Complementos, Horario y Pedidos.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setPendingConfirm({ type: 'create' })}
                    className="px-4 py-2.5 rounded-lg bg-flame-red hover:bg-primary text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Generar Nueva Hoja</span>
                  </button>
                </div>

                <div className="rounded-xl border border-outline-variant/30 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-roast-amber" />
                    <h2 className="text-sm font-bold text-charcoal-black">
                      Vincular o sincronizar cambios manualmente
                    </h2>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={sheetInput}
                      onChange={(e) => setSheetInput(e.target.value)}
                      placeholder="URL o ID de tu hoja de Google Sheets"
                      className="flex-1 px-3 py-2 rounded-lg bg-warm-cream border border-outline-variant/40 text-xs sm:text-sm text-charcoal-black outline-none focus:border-roast-amber"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleLinkOrSyncClick}
                      className="px-4 py-2 rounded-lg bg-charcoal-black hover:bg-charcoal-black/90 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                      <span>Sincronizar y Publicar</span>
                    </button>
                  </div>
                  {privateSheetId && !envSheetConfigured && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingConfirm({ type: 'unlink' })}
                        className="text-xs text-outline hover:text-flame-red font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Desvincular hoja</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Orders Log & "Pedidos" Sheet Tab Sync */}
              <div className="rounded-xl border border-outline-variant/30 p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-flame-red/10 text-flame-red flex items-center justify-center flex-shrink-0">
                      <ClipboardList className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-bold text-charcoal-black">
                          Pedidos Realizados (Pestaña «Pedidos»)
                        </h2>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            pendingOrdersCount > 0
                              ? 'bg-roast-amber text-white'
                              : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {pendingOrdersCount > 0
                            ? `${pendingOrdersCount} pendiente(s)`
                            : `${orders.length} registrado(s)`}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Columnas en Google Sheets: <strong>Nombre</strong>,{' '}
                        <strong>Direccion</strong>, <strong>Pedido</strong>, Total y Fecha.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      disabled={loadingOrders || syncingOrders}
                      onClick={() => void fetchAdminOrders()}
                      title="Actualizar lista de pedidos"
                      className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-charcoal-black text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${loadingOrders ? 'animate-spin' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      disabled={syncingOrders || isBusy}
                      onClick={() => void handleSyncOrdersToSheet()}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>
                        {syncingOrders
                          ? 'Enviando...'
                          : pendingOrdersCount > 0
                          ? `Enviar ${pendingOrdersCount} a «Pedidos»`
                          : 'Crear / Verificar pestaña «Pedidos»'}
                      </span>
                    </button>
                  </div>
                </div>

                {lastWebhookError && (
                  <div className="rounded-lg bg-error-container border border-error/25 px-3.5 py-2.5 flex items-start gap-2 text-xs text-on-error-container font-semibold">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold">Error al enviar pedido automático a Google Sheets:</p>
                      <p className="mt-0.5 font-normal">{lastWebhookError}</p>
                    </div>
                  </div>
                )}

                {orders.length === 0 ? (
                  <div className="rounded-lg bg-warm-cream/70 border border-outline-variant/25 px-3.5 py-3 text-xs text-on-surface-variant">
                    Aún no hay pedidos capturados en esta instancia. Cada vez que un cliente presione{' '}
                    <strong>Pedir por WhatsApp</strong>, se registrará aquí y se enviará a tu pestaña{' '}
                    <strong>Pedidos</strong> si el envío automático está conectado.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-outline-variant/25">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-warm-creamy-surface text-charcoal-black border-b border-outline-variant/25">
                          <th className="py-2 px-3 font-extrabold">Nombre</th>
                          <th className="py-2 px-3 font-extrabold">Dirección</th>
                          <th className="py-2 px-3 font-extrabold">Pedido</th>
                          <th className="py-2 px-3 font-extrabold text-right">Total</th>
                          <th className="py-2 px-3 font-extrabold text-center">Hoja</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/20 bg-surface-container-lowest">
                        {orders.slice(0, 20).map((ord) => (
                          <tr key={ord.id} className="align-top">
                            <td className="py-2 px-3 font-bold text-charcoal-black whitespace-nowrap">
                              {ord.nombre}
                            </td>
                            <td className="py-2 px-3 text-on-surface-variant min-w-[150px] max-w-[220px]">
                              {ord.direccion}
                            </td>
                            <td className="py-2 px-3 text-charcoal-black min-w-[180px] max-w-[280px]">
                              {ord.pedido}
                            </td>
                            <td className="py-2 px-3 font-bold text-flame-red text-right whitespace-nowrap tabular-nums">
                              ${Number(ord.total || 0).toFixed(2)}
                            </td>
                            <td className="py-2 px-3 text-center whitespace-nowrap">
                              <span
                                className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  ord.syncedToSheet
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {ord.syncedToSheet ? 'En hoja' : 'Pendiente'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Optional 24/7 Apps Script Automatic Webhook */}
                <div className="rounded-lg bg-surface-container-low border border-outline-variant/25 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setShowWebhookConfig((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left text-xs font-bold text-charcoal-black cursor-pointer"
                  >
                    <span className="flex items-center flex-wrap gap-1.5">
                      <span>Envío automático instantáneo 24/7 (Google Apps Script)</span>
                      {envWebhookConfigured ? (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          Variable GOOGLE_ORDERS_WEBHOOK_URL activa
                        </span>
                      ) : ordersWebhookUrl ? (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          Configurado en panel (en Vercel agrega también GOOGLE_ORDERS_WEBHOOK_URL)
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant">
                          Sin configurar
                        </span>
                      )}
                    </span>
                    {showWebhookConfig ? (
                      <ChevronUp className="w-4 h-4 text-on-surface-variant flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-on-surface-variant flex-shrink-0" />
                    )}
                  </button>

                  {showWebhookConfig && (
                    <div className="mt-3 space-y-2.5 text-xs text-on-surface-variant">
                      <p className="leading-relaxed">
                        Abre tu Google Sheet → <strong>Extensiones → Apps Script</strong>, pega este código y guárdalo. Luego ve a{' '}
                        <strong>Implementar → Nueva implementación → Aplicación web</strong>, elige{' '}
                        <strong>Ejecutar como: Yo</strong> y <strong>Quién tiene acceso: Cualquier usuario</strong> (muy importante; si dejas «Solo yo», no guardará nada). Pega aquí la URL terminada en <code>/exec</code> y agrégala en Vercel como <code>GOOGLE_ORDERS_WEBHOOK_URL</code> (+ Redeploy):
                      </p>

                      <div className="relative rounded-lg bg-charcoal-black text-warm-cream p-2.5 font-mono text-[11px] overflow-x-auto">
                        <button
                          type="button"
                          onClick={() => copyValue('script', APPS_SCRIPT_ORDERS_SNIPPET)}
                          className="absolute top-2 right-2 px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[10px] font-sans font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'script' ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === 'script' ? 'Copiado' : 'Copiar código'}</span>
                        </button>
                        <pre className="pr-20 whitespace-pre-wrap">{APPS_SCRIPT_ORDERS_SNIPPET}</pre>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={ordersWebhookUrl}
                          onChange={(e) => setOrdersWebhookUrl(e.target.value)}
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className="flex-1 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs text-charcoal-black outline-none focus:border-roast-amber"
                        />
                        <button
                          type="button"
                          disabled={savingWebhook || testingWebhook}
                          onClick={() => void handleSaveOrdersWebhook()}
                          className="px-3.5 py-2 rounded-lg bg-charcoal-black hover:bg-flame-red text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {savingWebhook ? 'Guardando...' : 'Guardar Webhook'}
                        </button>
                        <button
                          type="button"
                          disabled={testingWebhook || savingWebhook}
                          onClick={() => void handleTestOrdersWebhook()}
                          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {testingWebhook ? 'Probando...' : 'Probar envío'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Section Photo Manager */}
              <div className="rounded-xl border border-outline-variant/30 p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-flame-red flex-shrink-0" />
                    <div>
                      <h2 className="text-sm font-bold text-charcoal-black">
                        Fotos de cada sección
                      </h2>
                      <p className="text-xs text-on-surface-variant">
                        Sube imágenes desde cualquier PC; se optimizan y guardan para todos tus clientes.
                      </p>
                    </div>
                  </div>
                  {customSlotKeys.length > 0 && (
                    <span className="text-[11px] font-bold text-secondary whitespace-nowrap">
                      {customSlotKeys.length}{' '}
                      {customSlotKeys.length === 1 ? 'foto personalizada' : 'fotos personalizadas'}
                    </span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileSelected}
                  className="hidden"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {PHOTO_SECTION_TABS.map((tab) => {
                    const active = activePhotoSection === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePhotoSection(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-flame-red text-white shadow-xs'
                            : 'bg-warm-cream text-on-surface-variant hover:text-charcoal-black border border-outline-variant/30'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visiblePhotoSlots.map((slot) => {
                    const isUploadingThis = uploadingSlotKey === slot.slotKey;
                    const anyPhotoBusy = uploadingSlotKey !== null;
                    return (
                      <div
                        key={slot.slotKey}
                        className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-3 flex items-center gap-3"
                      >
                        <div className="w-20 h-16 rounded-lg overflow-hidden bg-surface-container flex-shrink-0 border border-outline-variant/25">
                          <ResilientImage
                            src={slot.currentUrl}
                            alt={slot.label}
                            className="w-full h-full object-cover"
                            fallbackLabel={slot.label}
                          />
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <h3 className="text-xs font-extrabold text-charcoal-black truncate">
                              {slot.label}
                            </h3>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                slot.isCustom
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-surface-container text-on-surface-variant'
                              }`}
                            >
                              {slot.isCustom ? 'Personalizada' : 'Original'}
                            </span>
                          </div>
                          <p className="text-[11px] text-on-surface-variant truncate">
                            {slot.subtitle}
                          </p>

                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              disabled={anyPhotoBusy || isBusy}
                              onClick={() => triggerPhotoUpload(slot)}
                              className="px-2.5 py-1.5 rounded-lg bg-charcoal-black hover:bg-flame-red text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Upload
                                className={`w-3 h-3 ${isUploadingThis ? 'animate-pulse' : ''}`}
                              />
                              <span>
                                {isUploadingThis ? 'Guardando...' : 'Subir foto'}
                              </span>
                            </button>

                            {slot.isCustom && (
                              <button
                                type="button"
                                disabled={anyPhotoBusy || isBusy}
                                onClick={() => handleResetPhoto(slot)}
                                title="Restaurar foto original"
                                className="px-2 py-1.5 rounded-lg bg-surface-container hover:bg-error-container text-on-surface-variant hover:text-flame-red text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Original</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Explicit Confirmation Dialog */}
              {pendingConfirm && (
                <div
                  role="alertdialog"
                  className="rounded-xl bg-warm-creamy-surface border-2 border-roast-amber p-4 space-y-3 shadow-md"
                >
                  <h3 className="font-headline text-sm font-extrabold text-charcoal-black">
                    {pendingConfirm.type === 'create'
                      ? '¿Crear nueva hoja de Google Sheets?'
                      : pendingConfirm.type === 'sync-auth'
                      ? '¿Actualizar el menú público desde Google Sheets?'
                      : '¿Desvincular la hoja de Google Sheets?'}
                  </h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {pendingConfirm.type === 'create' &&
                      'Se creará la hoja "Pollos Tavos — Menú y Horario" en tu Google Drive con las 6 pestañas (incluyendo Pedidos) y se vinculará en el servidor sin mostrar el enlace a los clientes.'}
                    {pendingConfirm.type === 'sync-auth' &&
                      'Se leerán las pestañas del catálogo desde Google Sheets y se actualizará el menú visible para tus clientes.'}
                    {pendingConfirm.type === 'unlink' &&
                      'La tienda volverá a mostrar el menú base integrado.'}
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingConfirm(null)}
                      className="px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-charcoal-black cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (pendingConfirm.type === 'create') executeCreateSheet();
                        else if (pendingConfirm.type === 'sync-auth')
                          executeSyncFromAuthSheet(pendingConfirm.spreadsheetId);
                        else executeUnlink();
                      }}
                      className="px-4 py-2 rounded-lg bg-flame-red text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              )}

              {/* Render / Vercel Deployment Setup Guide */}
              <div className="rounded-xl bg-surface-container-low border border-outline-variant/30 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-charcoal-black text-sm">
                    Variables para publicar en Render o Vercel (GitHub)
                  </span>
                  <span className="text-[11px] font-bold text-secondary">
                    {envSheetConfigured && envAdminConfigured
                      ? 'Configurado en servidor'
                      : 'Recomendado para producción'}
                  </span>
                </div>
                <p className="text-on-surface-variant leading-relaxed">
                  En tu proyecto de Render o Vercel (<strong>Environment Variables</strong>), agrega estas variables de solo servidor para que tu enlace quede oculto y tus cambios se mantengan siempre activos (puedes poner varios correos separados por coma en <code>ADMIN_EMAIL</code>):
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between bg-surface-container-lowest px-3 py-2 rounded-lg border border-outline-variant/25 gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-charcoal-black">
                        ADMIN_EMAIL
                      </span>
                      <span className="text-on-surface-variant ml-2 truncate">
                        {adminEmail ? `${adminEmail}, otro@gmail.com` : 'correo1@gmail.com, correo2@gmail.com'}
                      </span>
                    </div>
                    {adminEmail && (
                      <button
                        type="button"
                        onClick={() => copyValue('email', adminEmail)}
                        className="px-2 py-1 rounded bg-secondary-fixed/50 text-secondary font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === 'email' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'email' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between bg-surface-container-lowest px-3 py-2 rounded-lg border border-outline-variant/25 gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-charcoal-black">
                        GOOGLE_SHEET_ID
                      </span>
                      <span className="text-on-surface-variant ml-2 truncate">
                        {privateSheetId || '(Genera o vincula tu hoja arriba)'}
                      </span>
                    </div>
                    {privateSheetId && (
                      <button
                        type="button"
                        onClick={() => copyValue('sheet', privateSheetId)}
                        className="px-2 py-1 rounded bg-secondary-fixed/50 text-secondary font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === 'sheet' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'sheet' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between bg-surface-container-lowest px-3 py-2 rounded-lg border border-outline-variant/25 gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-charcoal-black">
                        GOOGLE_ORDERS_WEBHOOK_URL
                      </span>
                      <span className="text-on-surface-variant ml-2 truncate">
                        {envWebhookConfigured
                          ? 'Configurada en el servidor'
                          : ordersWebhookUrl || '(URL /exec de Apps Script)'}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  Nota: Al publicar en Render o Vercel, agrega tu dominio (ej. <code>tu-app.onrender.com</code>) en Firebase Console → Authentication → Settings → Authorized domains para poder iniciar sesión desde cualquier dispositivo.
                </p>
              </div>
            </>
          )}

          {statusMessage && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-emerald-900 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl bg-error-container px-3.5 py-2.5 flex items-start gap-2 text-xs text-on-error-container font-semibold">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

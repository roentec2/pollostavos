import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  createPollosTavosSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetWithToken,
} from '../lib/googleSheetsService';
import {
  getAccessToken,
  getFirebaseIdToken,
  googleSignIn,
  logout,
} from '../lib/firebaseAuth';
import {
  deleteSheetConfigFromFirestore,
  fetchPrivateSheetConfigFromFirestore,
  savePublicCatalogToFirestore,
  saveSheetConfigToFirestore,
} from '../lib/firestoreStore';
import { DynamicCatalogData } from '../types';

interface AdminPageProps {
  user: User | null;
  hasToken: boolean;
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
  catalog?: DynamicCatalogData;
  needsClaim?: boolean;
  error?: string;
}

export function AdminPage({
  user,
  hasToken,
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

  const [sheetInput, setSheetInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation>(null);
  const [copiedKey, setCopiedKey] = useState<'sheet' | 'email' | null>(null);
  const onCatalogUpdatedRef = useRef(onCatalogUpdated);
  onCatalogUpdatedRef.current = onCatalogUpdated;
  const lastVerifiedUidRef = useRef<string | null>(null);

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
  }, [user?.email]);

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

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);
    try {
      const res = await googleSignIn();
      if (res) {
        onAuthChange(res.user, true);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión con Google.'
      );
    } finally {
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
      onAuthChange(res.user, true);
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
      const idToken = await getFirebaseIdToken();
      if (!token || !idToken) {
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

  const copyValue = async (key: 'sheet' | 'email', value: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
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

              {/* Create / Link Actions */}
              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-xl border border-outline-variant/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-charcoal-black">
                      Crear hoja automática desde cero
                    </h2>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Genera en tu Google Drive la hoja con Promociones, Paquetes, Menu, Complementos y Horario.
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
                      'Se creará la hoja "Pollos Tavos — Menú y Horario" en tu Google Drive con las 5 pestañas y se vinculará en el servidor sin mostrar el enlace a los clientes.'}
                    {pendingConfirm.type === 'sync-auth' &&
                      'Se leerán las 5 pestañas desde Google Sheets y se actualizará el menú visible para tus clientes.'}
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

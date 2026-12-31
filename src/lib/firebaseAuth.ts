import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
let redirectResultHandled = false;
// In-memory cache ONLY (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
const REDIRECT_PENDING_KEY = 'pollos_tavos_google_redirect_pending';

export const isEmbeddedInIframe = (): boolean => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

export const isSameOriginAuthDomain = (): boolean => {
  try {
    return window.location.hostname === firebaseConfig.authDomain;
  } catch {
    return false;
  }
};

const markRedirectPending = () => {
  try {
    sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
  } catch {
    // Ignore storage errors
  }
};

const consumeRedirectPending = (): boolean => {
  try {
    const val = sessionStorage.getItem(REDIRECT_PENDING_KEY);
    if (val) {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
};

export const formatFirebaseAuthError = (error: unknown): string => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-blocked') {
    return 'Tu navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes para este sitio y vuelve a pulsar «Sign in with Google».';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Cerraste la ventana de inicio de sesión antes de completar el acceso.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Se canceló la ventana anterior de inicio de sesión. Intenta de nuevo.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Este dominio aún no está autorizado en Firebase Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Error de conexión al iniciar sesión con Google. Revisa tu internet e intenta de nuevo.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return 'Tu navegador tiene bloqueadas las cookies o almacenamiento necesario para iniciar sesión con Google.';
  }
  if (code === 'auth/internal-error' || code === 'auth/operation-not-allowed') {
    return 'Google rechazó la solicitud de acceso en este navegador o dominio. Verifica que el dominio esté autorizado en Firebase y vuelve a intentarlo.';
  }

  return error instanceof Error
    ? `${error.message}${code ? ` (${code})` : ''}`
    : `No se pudo iniciar sesión con Google.${code ? ` (${code})` : ''}`;
};

export class AuthPopupBlockedError extends Error {
  code = 'auth/popup-blocked';
  constructor(message: string) {
    super(message);
    this.name = 'AuthPopupBlockedError';
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void,
  onRedirectError?: (message: string) => void
) => {
  if (!redirectResultHandled) {
    redirectResultHandled = true;
    const wasRedirectPending = consumeRedirectPending();

    void getRedirectResult(auth)
      .then((result) => {
        if (result) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
          }
          onAuthSuccess?.(result.user, cachedAccessToken);
          return;
        }
        if (wasRedirectPending && !auth.currentUser) {
          onRedirectError?.(
            'Tu navegador bloqueó las cookies entre sitios al regresar de Google y por eso volviste al inicio de sesión. Permite las ventanas emergentes (popups) para este sitio en tu navegador y pulsa «Sign in with Google».'
          );
        }
      })
      .catch((error) => {
        const message = formatFirebaseAuthError(error);
        console.error('Google redirect sign-in error:', message);
        onRedirectError?.(message);
      });
  }

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        onAuthSuccess?.(user, null);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignInWithRedirect = async (): Promise<void> => {
  isSigningIn = true;
  markRedirectPending();
  await signInWithRedirect(auth, provider);
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string | null;
  idToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
    }
    const idToken = await result.user.getIdToken();
    return { user: result.user, accessToken: cachedAccessToken, idToken };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';

    if (
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment') &&
      isSameOriginAuthDomain() &&
      !isEmbeddedInIframe()
    ) {
      markRedirectPending();
      await signInWithRedirect(auth, provider);
      return null;
    }

    if (code === 'auth/popup-blocked') {
      throw new AuthPopupBlockedError(
        'Tu navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes para este sitio (o abre el enlace en Chrome/Safari) y vuelve a intentarlo.'
      );
    }

    throw new Error(formatFirebaseAuthError(error));
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const getFirebaseIdToken = async (): Promise<string | null> => {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
};

export const logout = async () => {
  consumeRedirectPending();
  await auth.signOut();
  cachedAccessToken = null;
};

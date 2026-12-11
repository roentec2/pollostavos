import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { DEFAULT_CATALOG_DATA } from '../data/menuData';
import type { DynamicCatalogData, MaintenanceStatus } from '../types';
import { auth, db } from './firebaseAuth';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

const PUBLIC_CATALOG_PATH = 'publicCatalog/current';
const ADMIN_SHEET_CONFIG_PATH = 'adminConfig/sheets';

export interface PrivateSheetConfigRecord {
  spreadsheetId: string;
  spreadsheetUrl: string;
  adminEmail: string;
}

export async function fetchPublicCatalogFromFirestore(): Promise<DynamicCatalogData | null> {
  try {
    const snap = await getDoc(doc(db, 'publicCatalog', 'current'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<DynamicCatalogData>;
    if (!raw || !raw.storeInfo) return null;

    return {
      storeInfo: {
        ...DEFAULT_CATALOG_DATA.storeInfo,
        ...raw.storeInfo,
        mascotUrl: DEFAULT_CATALOG_DATA.storeInfo.mascotUrl,
        grillHeroUrl: DEFAULT_CATALOG_DATA.storeInfo.grillHeroUrl,
      },
      inicioSpecialties: DEFAULT_CATALOG_DATA.inicioSpecialties,
      promoItems: Array.isArray(raw.promoItems)
        ? raw.promoItems
        : DEFAULT_CATALOG_DATA.promoItems,
      polloVariants: Array.isArray(raw.polloVariants)
        ? raw.polloVariants
        : DEFAULT_CATALOG_DATA.polloVariants,
      carneVariants: Array.isArray(raw.carneVariants)
        ? raw.carneVariants
        : DEFAULT_CATALOG_DATA.carneVariants,
      paqueteItems: Array.isArray(raw.paqueteItems)
        ? raw.paqueteItems
        : DEFAULT_CATALOG_DATA.paqueteItems,
      salchichaVariants: Array.isArray(raw.salchichaVariants)
        ? raw.salchichaVariants
        : DEFAULT_CATALOG_DATA.salchichaVariants,
      salchichaPrepVariants: Array.isArray(raw.salchichaPrepVariants)
        ? raw.salchichaPrepVariants
        : DEFAULT_CATALOG_DATA.salchichaPrepVariants,
      complementoCards: Array.isArray(raw.complementoCards)
        ? raw.complementoCards
        : DEFAULT_CATALOG_DATA.complementoCards,
      extraSideRows: Array.isArray(raw.extraSideRows)
        ? raw.extraSideRows
        : DEFAULT_CATALOG_DATA.extraSideRows,
      menuHeroImages: raw.menuHeroImages || DEFAULT_CATALOG_DATA.menuHeroImages,
      source: raw.source === 'sheets' ? 'sheets' : 'default',
      lastSyncedAt: typeof raw.lastSyncedAt === 'string' ? raw.lastSyncedAt : undefined,
      spreadsheetId: null,
      spreadsheetUrl: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, PUBLIC_CATALOG_PATH);
  }
}

export async function fetchPrivateSheetConfigFromFirestore(): Promise<PrivateSheetConfigRecord | null> {
  if (!auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'adminConfig', 'sheets'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<PrivateSheetConfigRecord>;
    if (!data.spreadsheetId || !data.spreadsheetUrl) return null;
    return {
      spreadsheetId: data.spreadsheetId,
      spreadsheetUrl: data.spreadsheetUrl,
      adminEmail: data.adminEmail || auth.currentUser.email || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, ADMIN_SHEET_CONFIG_PATH);
  }
}

export async function saveSheetConfigToFirestore(
  spreadsheetId: string,
  spreadsheetUrl: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Debes iniciar sesión con Google para guardar en Firestore.');
  }

  const cleanId = spreadsheetId.trim().slice(0, 120);
  const cleanUrl = spreadsheetUrl.startsWith('https://docs.google.com/spreadsheets/')
    ? spreadsheetUrl.trim().slice(0, 300)
    : `https://docs.google.com/spreadsheets/d/${cleanId}/edit`;

  const ref = doc(db, 'adminConfig', 'sheets');
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        spreadsheetId: cleanId,
        spreadsheetUrl: cleanUrl,
        adminEmail: user.email.slice(0, 200),
        updatedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        spreadsheetId: cleanId,
        spreadsheetUrl: cleanUrl,
        adminEmail: user.email.slice(0, 200),
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ADMIN_SHEET_CONFIG_PATH);
  }
}

export async function savePublicCatalogToFirestore(
  catalog: DynamicCatalogData
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión con Google para publicar en Firestore.');
  }

  const sanitizedStoreInfo = stripUndefined({ ...catalog.storeInfo }) as Record<string, unknown>;
  delete sanitizedStoreInfo.spreadsheetId;
  delete sanitizedStoreInfo.spreadsheetUrl;

  const payload = {
    storeInfo: sanitizedStoreInfo,
    promoItems: stripUndefined(catalog.promoItems.slice(0, 50)),
    polloVariants: stripUndefined(catalog.polloVariants.slice(0, 50)),
    carneVariants: stripUndefined(catalog.carneVariants.slice(0, 50)),
    paqueteItems: stripUndefined(catalog.paqueteItems.slice(0, 50)),
    salchichaVariants: stripUndefined(catalog.salchichaVariants.slice(0, 50)),
    salchichaPrepVariants: stripUndefined(catalog.salchichaPrepVariants.slice(0, 50)),
    complementoCards: stripUndefined(catalog.complementoCards.slice(0, 50)),
    extraSideRows: stripUndefined(catalog.extraSideRows.slice(0, 50)),
    menuHeroImages: stripUndefined(catalog.menuHeroImages),
    source: catalog.source === 'sheets' ? 'sheets' : 'default',
    lastSyncedAt: (catalog.lastSyncedAt || new Date().toISOString()).slice(0, 64),
    updatedByUid: user.uid,
  };

  const ref = doc(db, 'publicCatalog', 'current');
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PUBLIC_CATALOG_PATH);
  }
}

export async function deleteSheetConfigFromFirestore(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await deleteDoc(doc(db, 'adminConfig', 'sheets'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, ADMIN_SHEET_CONFIG_PATH);
  }
  try {
    await deleteDoc(doc(db, 'publicCatalog', 'current'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, PUBLIC_CATALOG_PATH);
  }
}

export async function grantAdminAccessInFirestore(
  targetUid: string,
  targetEmail: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión como administrador.');
  }

  const cleanUid = targetUid.trim();
  const cleanEmail = targetEmail.trim().toLowerCase();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
    throw new Error('UID de usuario inválido.');
  }
  if (cleanEmail.length < 5 || cleanEmail.length > 200 || !cleanEmail.includes('@')) {
    throw new Error('Correo electrónico inválido.');
  }

  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      role: 'admin',
      addedByUid: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const SITE_PHOTO_MANIFEST_PATH = 'sitePhotoManifest/current';

export async function fetchPhotoOverridesFromFirestore(): Promise<
  Record<string, string>
> {
  try {
    const manifestSnap = await getDoc(doc(db, 'sitePhotoManifest', 'current'));
    if (!manifestSnap.exists()) return {};
    const manifestData = manifestSnap.data() as { activeSlots?: unknown };
    const activeSlots = Array.isArray(manifestData.activeSlots)
      ? manifestData.activeSlots
          .filter((s): s is string => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s))
          .slice(0, 40)
      : [];

    if (activeSlots.length === 0) return {};

    const results = await Promise.all(
      activeSlots.map(async (slotKey) => {
        try {
          const snap = await getDoc(doc(db, 'sitePhotos', slotKey));
          if (!snap.exists()) return null;
          const data = snap.data() as { imageData?: unknown };
          if (
            typeof data.imageData === 'string' &&
            /^data:image\/(webp|jpeg|png);base64,/.test(data.imageData)
          ) {
            return [slotKey, data.imageData] as const;
          }
          return null;
        } catch {
          return null;
        }
      })
    );

    const out: Record<string, string> = {};
    for (const pair of results) {
      if (pair) {
        out[pair[0]] = pair[1];
      }
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, SITE_PHOTO_MANIFEST_PATH);
  }
}

export async function saveSitePhotoToFirestore(
  slotKey: string,
  section: 'inicio' | 'promociones' | 'menu' | 'paquetes' | 'complementos',
  label: string,
  imageData: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión con Google para guardar la foto.');
  }

  const cleanSlot = slotKey.trim().slice(0, 128);
  const cleanLabel = label.trim().slice(0, 120) || cleanSlot;
  const photoPath = `sitePhotos/${cleanSlot}`;
  const photoRef = doc(db, 'sitePhotos', cleanSlot);

  try {
    const existing = await getDoc(photoRef);
    if (!existing.exists()) {
      await setDoc(photoRef, {
        slotKey: cleanSlot,
        section,
        label: cleanLabel,
        imageData,
        updatedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(photoRef, {
        section,
        label: cleanLabel,
        imageData,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, photoPath);
  }

  const manifestRef = doc(db, 'sitePhotoManifest', 'current');
  try {
    const manifestSnap = await getDoc(manifestRef);
    if (!manifestSnap.exists()) {
      await setDoc(manifestRef, {
        activeSlots: [cleanSlot],
        updatedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const currentSlots = Array.isArray(manifestSnap.data()?.activeSlots)
        ? (manifestSnap.data().activeSlots as string[])
        : [];
      const nextSlots = Array.from(new Set([...currentSlots, cleanSlot])).slice(0, 40);
      await updateDoc(manifestRef, {
        activeSlots: nextSlots,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SITE_PHOTO_MANIFEST_PATH);
  }
}

export async function deleteSitePhotoFromFirestore(slotKey: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const cleanSlot = slotKey.trim().slice(0, 128);
  const photoPath = `sitePhotos/${cleanSlot}`;

  try {
    await deleteDoc(doc(db, 'sitePhotos', cleanSlot));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, photoPath);
  }

  const manifestRef = doc(db, 'sitePhotoManifest', 'current');
  try {
    const manifestSnap = await getDoc(manifestRef);
    if (manifestSnap.exists()) {
      const currentSlots = Array.isArray(manifestSnap.data()?.activeSlots)
        ? (manifestSnap.data().activeSlots as string[])
        : [];
      const nextSlots = currentSlots.filter((s) => s !== cleanSlot);
      await updateDoc(manifestRef, {
        activeSlots: nextSlots,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SITE_PHOTO_MANIFEST_PATH);
  }
}

export const DEFAULT_MAINTENANCE_MESSAGE =
  'Estamos actualizando nuestro menú y precios. Volvemos pronto.';

const SITE_STATUS_MAINTENANCE_PATH = 'siteStatus/maintenance';

export async function fetchMaintenanceFromFirestore(): Promise<MaintenanceStatus | null> {
  try {
    const snap = await getDoc(doc(db, 'siteStatus', 'maintenance'));
    if (!snap.exists()) return null;
    const data = snap.data() as {
      enabled?: unknown;
      message?: unknown;
      updatedAt?: { toDate?: () => Date };
    };
    return {
      enabled: Boolean(data.enabled),
      message:
        typeof data.message === 'string' && data.message.trim().length > 0
          ? data.message.trim().slice(0, 240)
          : DEFAULT_MAINTENANCE_MESSAGE,
      updatedAt: data.updatedAt?.toDate
        ? data.updatedAt.toDate().toISOString()
        : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, SITE_STATUS_MAINTENANCE_PATH);
  }
}

export async function saveMaintenanceToFirestore(
  enabled: boolean,
  message: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error(
      'Debes iniciar sesión con Google para cambiar el modo mantenimiento.'
    );
  }

  const cleanMessage =
    message.trim().slice(0, 240) || DEFAULT_MAINTENANCE_MESSAGE;
  const statusRef = doc(db, 'siteStatus', 'maintenance');

  try {
    const existing = await getDoc(statusRef);
    if (!existing.exists()) {
      await setDoc(statusRef, {
        enabled: Boolean(enabled),
        message: cleanMessage,
        updatedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(statusRef, {
        enabled: Boolean(enabled),
        message: cleanMessage,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SITE_STATUS_MAINTENANCE_PATH);
  }
}

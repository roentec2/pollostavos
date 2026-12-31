import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import type { User } from 'firebase/auth';
import { AdminPage } from './components/AdminPage';
import { BottomNav } from './components/BottomNav';
import { Header } from './components/Header';
import { InicioView } from './components/InicioView';
import { MaintenanceView } from './components/MaintenanceView';
import { MenuView } from './components/MenuView';
import { OrderView } from './components/OrderView';
import { Toast } from './components/Toast';
import { DEFAULT_CATALOG_DATA } from './data/menuData';
import { initAuth } from './lib/firebaseAuth';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  fetchMaintenanceFromFirestore,
  fetchPhotoOverridesFromFirestore,
  fetchPublicCatalogFromFirestore,
} from './lib/firestoreStore';
import { applyPhotoOverridesToCatalog } from './lib/photoSlots';
import { getPromoAvailability, getStoreOpenStatus } from './lib/storeSchedule';
import { CartItem, DynamicCatalogData, TabId } from './types';

const STORAGE_KEY = 'pollos_tavos_cart_v2';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (item): item is CartItem =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              item.id.trim().length > 0 &&
              typeof item.name === 'string' &&
              item.name.trim().length > 0 &&
              Number.isFinite(Number(item.price)) &&
              Number(item.price) >= 0 &&
              Number.isFinite(Number(item.qty)) &&
              Number(item.qty) >= 1
          )
          .map((item) => ({
            ...item,
            price: Number(item.price),
            qty: Math.max(1, Math.min(99, Math.floor(Number(item.qty)))),
          }));
      }
    }
  } catch {
    // Fallback to empty cart
  }
  return [];
}

function checkIsAdminRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return path === '/admin' || params.get('admin') === '1';
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminRoute);
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [cartItems, setCartItems] = useState<CartItem[]>(loadInitialCart);
  const [catalog, setCatalog] = useState<DynamicCatalogData>(DEFAULT_CATALOG_DATA);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [authRedirectError, setAuthRedirectError] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [toastState, setToastState] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });
  const toastTimerRef = useRef<number | null>(null);

  const firestoreCheckedRef = useRef(false);

  const fetchLiveCatalog = useCallback(async (force = false) => {
    try {
      const res = await fetch(`/api/menu-data${force ? '?refresh=1' : ''}`);
      if (res.ok) {
        const data = (await res.json()) as DynamicCatalogData;
        if (data && data.storeInfo) {
          if (data.source === 'sheets') {
            setCatalog(data);
            return;
          }
          setCatalog(data);
        }
      }
    } catch {
      // Keep current catalog if offline
    }

    if (force || !firestoreCheckedRef.current) {
      firestoreCheckedRef.current = true;
      try {
        const [fsCatalog, fsPhotos, fsMaintenance] = await Promise.all([
          fetchPublicCatalogFromFirestore(),
          fetchPhotoOverridesFromFirestore().catch(() => ({})),
          fetchMaintenanceFromFirestore().catch(() => null),
        ]);
        if (fsCatalog && fsCatalog.source === 'sheets') {
          setCatalog({
            ...applyPhotoOverridesToCatalog(fsCatalog, fsPhotos),
            ...(fsMaintenance ? { maintenance: fsMaintenance } : {}),
          });
        } else if (Object.keys(fsPhotos).length > 0 || fsMaintenance) {
          setCatalog((prev) => ({
            ...applyPhotoOverridesToCatalog(prev, fsPhotos),
            ...(fsMaintenance ? { maintenance: fsMaintenance } : {}),
          }));
        }
      } catch {
        // Ignore if Firestore publicCatalog is not seeded yet
      }
    }
  }, []);

  useEffect(() => {
    fetchLiveCatalog(false);
    const interval = window.setInterval(() => {
      fetchLiveCatalog(false);
      setNow(new Date());
    }, 30000);
    const onFocus = () => {
      fetchLiveCatalog(true);
      setNow(new Date());
    };
    const onPopState = () => setIsAdminRoute(checkIsAdminRoute());
    window.addEventListener('focus', onFocus);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('popstate', onPopState);
    };
  }, [fetchLiveCatalog]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setAuthUser(user);
        setHasToken(Boolean(token));
        setAuthRedirectError(null);
      },
      () => {
        setAuthUser(null);
        setHasToken(false);
      },
      (message) => {
        setAuthRedirectError(message);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage errors
    }
  }, [cartItems]);

  const totalItems = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cartItems]
  );

  const showFloatingCartBar =
    !isAdminRoute && activeTab !== 'mi-pedido' && totalItems > 0;

  const openStatus = useMemo(
    () => getStoreOpenStatus(catalog.storeInfo, now),
    [catalog.storeInfo, now]
  );

  useEffect(() => {
    setCartItems((prev) => {
      const filtered = prev.filter(
        (it) => getPromoAvailability({ id: it.id, name: it.name, badge: it.badge }, now).isActive
      );
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [now]);

  const handleSelectTab = (tab: TabId) => {
    if (isAdminRoute) {
      window.history.pushState({}, '', '/');
      setIsAdminRoute(false);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdmin = useCallback(() => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    setActiveTab('inicio');
    fetchLiveCatalog(true);
  }, [fetchLiveCatalog]);

  const handleAuthChange = useCallback((user: User | null, tokenReady: boolean) => {
    setAuthUser(user);
    setHasToken(tokenReady);
    if (user) {
      setAuthRedirectError(null);
    }
  }, []);

  const showToast = (message: string) => {
    setToastState({ visible: true, message });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastState((prev) => ({ ...prev, visible: false }));
    }, 2400);
  };

  const handleAddToCart = (newItem: Omit<CartItem, 'qty'>, qty = 1) => {
    if (!openStatus.isOpen) {
      showToast(`Cerrado (${catalog.storeInfo.hours})`);
      return;
    }
    const promoCheck = getPromoAvailability(
      { id: newItem.id, name: newItem.name, badge: newItem.badge },
      now
    );
    if (!promoCheck.isActive) {
      showToast(promoCheck.reason || 'Promoción disponible solo los miércoles');
      return;
    }
    setCartItems((prev) => {
      const existing = prev.find((it) => it.id === newItem.id);
      if (existing) {
        return prev.map((it) =>
          it.id === newItem.id ? { ...it, qty: it.qty + qty } : it
        );
      }
      return [...prev, { ...newItem, qty }];
    });
    const label =
      qty > 1 ? `+${qty} ${newItem.name} agregado` : `¡${newItem.name} agregado!`;
    showToast(label);
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, qty: Math.max(1, it.qty + delta) } : it
      )
    );
  };

  const handleRemoveItem = (id: string) => {
    setCartItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const isMaintenanceActive = Boolean(catalog.maintenance?.enabled);

  if (!isAdminRoute && isMaintenanceActive) {
    return (
      <MaintenanceView
        storeInfo={catalog.storeInfo}
        message={
          catalog.maintenance?.message || DEFAULT_MAINTENANCE_MESSAGE
        }
        onRetry={() => fetchLiveCatalog(true)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        totalItems={totalItems}
        storeInfo={catalog.storeInfo}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-[72px] md:pt-20 pb-6 md:pb-8">
        {isAdminRoute ? (
          <AdminPage
            user={authUser}
            hasToken={hasToken}
            initialAuthError={authRedirectError}
            onAuthChange={handleAuthChange}
            catalog={catalog}
            onCatalogUpdated={setCatalog}
            onExitAdmin={handleExitAdmin}
          />
        ) : (
          <>
            {activeTab === 'inicio' && (
              <InicioView
                catalog={catalog}
                openStatus={openStatus}
                now={now}
                onNavigate={handleSelectTab}
                onAddToCart={handleAddToCart}
              />
            )}
            {activeTab === 'menu-catalogo' && (
              <MenuView
                catalog={catalog}
                openStatus={openStatus}
                now={now}
                onAddToCart={handleAddToCart}
              />
            )}
            {activeTab === 'mi-pedido' && (
              <OrderView
                storeInfo={catalog.storeInfo}
                openStatus={openStatus}
                items={cartItems}
                onUpdateQty={handleUpdateQty}
                onRemoveItem={handleRemoveItem}
                onClearCart={handleClearCart}
                onNavigate={handleSelectTab}
              />
            )}
          </>
        )}
      </main>

      <footer
        className={`border-t border-outline-variant/25 bg-warm-creamy-surface/80 pt-4 ${
          showFloatingCartBar ? 'pb-[132px] md:pb-24' : 'pb-[72px] md:py-4'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs text-on-surface-variant">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 flex-wrap">
            <span className="font-headline font-extrabold text-flame-red text-sm">
              {catalog.storeInfo.name}
            </span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>{catalog.storeInfo.address}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>Horario {catalog.storeInfo.hours}</span>
          </div>
          <button
            type="button"
            onClick={() => handleSelectTab('menu-catalogo')}
            className="font-bold text-charcoal-black hover:text-flame-red transition-colors tabular-nums whitespace-nowrap w-fit py-0.5 cursor-pointer"
          >
            Pedidos: {catalog.storeInfo.phoneDisplay}
          </button>
        </div>
      </footer>

      {showFloatingCartBar && (
        <div className="fixed bottom-[64px] md:bottom-6 left-3.5 right-3.5 md:left-auto md:right-6 md:w-auto z-40">
          <button
            type="button"
            onClick={() => handleSelectTab('mi-pedido')}
            className="w-full md:w-auto min-h-[50px] px-4 py-2.5 rounded-2xl bg-flame-red hover:bg-primary text-white shadow-[0_6px_20px_rgba(193,18,31,0.35)] flex items-center justify-between gap-4 active:scale-[0.98] transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </span>
              <span className="text-sm font-extrabold whitespace-nowrap tabular-nums">
                {totalItems} {totalItems === 1 ? 'producto' : 'productos'} · $
                {cartSubtotal.toFixed(2)}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0">
              <span>Ir a mi pedido</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      <Toast
        visible={toastState.visible}
        message={toastState.message}
        raised={showFloatingCartBar}
        onViewCart={() => {
          setToastState((prev) => ({ ...prev, visible: false }));
          handleSelectTab('mi-pedido');
        }}
      />

      {!isAdminRoute && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          totalItems={totalItems}
        />
      )}
    </div>
  );
}

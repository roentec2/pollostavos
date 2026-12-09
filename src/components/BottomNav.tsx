import { Flame, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  totalItems: number;
}

export function BottomNav({ activeTab, onSelectTab, totalItems }: BottomNavProps) {
  return (
    <nav
      aria-label="Navegación móvil"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 pb-safe bg-warm-creamy-surface/95 backdrop-blur-xl border-t border-outline-variant/30 shadow-[0_-2px_12px_rgba(23,17,16,0.08)]"
    >
      <div className="grid grid-cols-3 items-center h-14 px-2 max-w-md mx-auto">
        <button
          type="button"
          aria-current={activeTab === 'inicio' ? 'page' : undefined}
          onClick={() => onSelectTab('inicio')}
          className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] w-full rounded-xl transition-colors cursor-pointer ${
            activeTab === 'inicio'
              ? 'text-flame-red font-bold'
              : 'text-on-surface-variant hover:text-on-surface font-semibold'
          }`}
        >
          <Flame className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight whitespace-nowrap">Inicio</span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'menu-catalogo' ? 'page' : undefined}
          onClick={() => onSelectTab('menu-catalogo')}
          className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] w-full rounded-xl transition-colors cursor-pointer ${
            activeTab === 'menu-catalogo'
              ? 'text-flame-red font-bold'
              : 'text-on-surface-variant hover:text-on-surface font-semibold'
          }`}
        >
          <UtensilsCrossed className="w-5 h-5" />
          <span className="text-[11px] mt-0.5 leading-tight whitespace-nowrap">Menú</span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'mi-pedido' ? 'page' : undefined}
          onClick={() => onSelectTab('mi-pedido')}
          className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] w-full rounded-xl transition-colors relative cursor-pointer ${
            activeTab === 'mi-pedido'
              ? 'text-flame-red font-bold'
              : 'text-on-surface-variant hover:text-on-surface font-semibold'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <ShoppingBag className="w-5 h-5" />
            <span className="absolute -top-1.5 -right-2.5 bg-flame-red text-on-primary text-[10px] font-extrabold h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center tabular-nums">
              {totalItems}
            </span>
          </div>
          <span className="text-[11px] mt-0.5 leading-tight whitespace-nowrap">Mi Pedido</span>
        </button>
      </div>
    </nav>
  );
}

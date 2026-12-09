import { Phone } from 'lucide-react';
import { StoreInfo, TabId } from '../types';
import { ResilientImage } from './ResilientImage';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  totalItems: number;
  storeInfo: StoreInfo;
}

export function Header({
  activeTab,
  onSelectTab,
  totalItems,
  storeInfo,
}: HeaderProps) {

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-warm-creamy-surface/95 backdrop-blur-xl border-b border-outline-variant/30 shadow-[0_1px_8px_rgba(23,17,16,0.05)] pt-safe">
      <div className="max-w-6xl mx-auto h-14 md:h-16 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelectTab('inicio')}
          className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame-red rounded-lg pr-1 cursor-pointer min-h-[44px]"
        >
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg overflow-hidden flex-shrink-0 bg-warm-cream flex items-center justify-center">
            <ResilientImage
              src={storeInfo.logoUrl}
              alt="Pollos Tavos Logo"
              className="h-9 w-9 sm:h-10 sm:w-10 object-contain"
              fallbackLabel="PT"
            />
          </div>
          <div className="flex flex-col justify-center min-w-0">
            <span className="font-headline text-[21px] sm:text-[24px] tracking-tight text-flame-red font-extrabold leading-none truncate whitespace-nowrap">
              {storeInfo.name}
            </span>
          </div>
        </button>

        {/* Desktop navigation links */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6"
        >
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            className={`text-sm font-bold whitespace-nowrap shrink-0 px-2 py-1.5 transition-colors border-b-2 cursor-pointer ${
              activeTab === 'inicio'
                ? 'text-flame-red border-flame-red'
                : 'text-on-surface-variant border-transparent hover:text-charcoal-black'
            }`}
          >
            Inicio
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('menu-catalogo')}
            className={`text-sm font-bold whitespace-nowrap shrink-0 px-2 py-1.5 transition-colors border-b-2 cursor-pointer ${
              activeTab === 'menu-catalogo'
                ? 'text-flame-red border-flame-red'
                : 'text-on-surface-variant border-transparent hover:text-charcoal-black'
            }`}
          >
            Menú
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('mi-pedido')}
            className={`text-sm font-bold whitespace-nowrap shrink-0 px-2 py-1.5 transition-colors border-b-2 flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'mi-pedido'
                ? 'text-flame-red border-flame-red'
                : 'text-on-surface-variant border-transparent hover:text-charcoal-black'
            }`}
          >
            <span>Mi Pedido</span>
            {totalItems > 0 && (
              <span className="bg-flame-red text-on-primary text-[11px] font-extrabold px-1.5 py-0.5 rounded-full tabular-nums leading-none">
                {totalItems}
              </span>
            )}
          </button>
        </nav>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('menu-catalogo')}
            aria-label={`Ir al menú (${storeInfo.phoneDisplay})`}
            className="min-h-[40px] px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/40 shadow-sm flex items-center gap-1.5 text-on-surface hover:bg-secondary-fixed/30 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Phone className="w-4 h-4 text-roast-amber flex-shrink-0" />
            <span className="text-xs sm:text-sm text-charcoal-black font-bold tabular-nums">
              {storeInfo.phoneDisplay}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

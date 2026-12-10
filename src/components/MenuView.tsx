import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Minus,
  Package,
  Plus,
  Star,
  Utensils,
  UtensilsCrossed,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { getPromoAvailability, type StoreOpenStatus } from '../lib/storeSchedule';
import { CartItem, CategoryId, DynamicCatalogData } from '../types';
import { ResilientImage } from './ResilientImage';

interface MenuViewProps {
  catalog: DynamicCatalogData;
  openStatus: StoreOpenStatus;
  now?: Date;
  onAddToCart: (item: Omit<CartItem, 'qty'>, qty?: number) => void;
}

interface PreviewItem {
  title: string;
  description: string;
  image: string;
  badge?: string;
  price?: number;
  inactiveReason?: string;
  cartItem?: Omit<CartItem, 'qty'>;
}

const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'promociones', label: 'Promociones' },
  { id: 'menu', label: 'Menú' },
  { id: 'paquetes', label: 'Paquetes' },
  { id: 'complementos', label: 'Complementos' },
];

export function MenuView({ catalog, openStatus, now, onAddToCart }: MenuViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');
  const [variantQuantities, setVariantQuantities] = useState<Record<string, number>>({});
  const [previewItem, setPreviewItem] = useState<PreviewItem | null>(null);

  useEffect(() => {
    if (!previewItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewItem(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewItem]);

  const {
    promoItems,
    polloVariants,
    carneVariants,
    paqueteItems,
    salchichaVariants,
    salchichaPrepVariants,
    complementoCards,
    extraSideRows,
    menuHeroImages,
    storeInfo,
  } = catalog;

  const getQty = (id: string) => variantQuantities[id] ?? 1;

  const adjustQty = (id: string, delta: number) => {
    setVariantQuantities((prev) => {
      const next = Math.max(1, Math.min(20, (prev[id] ?? 1) + delta));
      return { ...prev, [id]: next };
    });
  };

  const showSection = (cat: Exclude<CategoryId, 'all'>) =>
    selectedCategory === 'all' || selectedCategory === cat;

  return (
    <div className="flex flex-col w-full space-y-5">
      {/* Interactive Category Filter Chips */}
      <section className="w-full overflow-x-auto no-scrollbar">
        <div
          role="tablist"
          aria-label="Categorías del Menú"
          className="flex items-center gap-2 py-1 min-w-max"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold transition-all flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-flame-red text-on-primary'
                    : 'bg-warm-creamy-surface text-on-surface hover:text-flame-red border border-outline-variant/25'
                }`}
              >
                {cat.id === 'all' && <UtensilsCrossed className="w-4 h-4" />}
                {cat.id === 'promociones' && <Flame className="w-4 h-4" />}
                {cat.id === 'menu' && <Utensils className="w-4 h-4" />}
                {cat.id === 'paquetes' && <Package className="w-4 h-4" />}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {!openStatus.isOpen && (
        <div
          role="status"
          className="w-full bg-error-container border border-error/25 p-3 rounded-xl flex items-center gap-2.5 text-on-error-container shadow-xs"
        >
          <Clock className="w-5 h-5 text-flame-red flex-shrink-0" />
          <p className="text-xs sm:text-[13px] font-semibold leading-snug">
            <strong className="font-extrabold">{openStatus.label}:</strong> Atendemos de{' '}
            {storeInfo.hours}.
          </p>
        </div>
      )}

      {/* ================= SECTION 1: PROMOCIONES ================= */}
      {showSection('promociones') && promoItems.length > 0 && (
        <section className="w-full flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-flame-red" />
              <h2 className="font-headline text-xl text-charcoal-black font-bold">
                Promociones Especiales
              </h2>
            </div>
            <span className="text-xs text-secondary font-bold">¡Aprovecha!</span>
          </div>

          <div className="w-full bg-warm-creamy-surface border border-secondary-fixed/50 p-3 rounded-xl flex items-center gap-2.5 text-charcoal-black shadow-sm">
            <CheckCircle2 className="w-5 h-5 text-roast-amber flex-shrink-0" />
            <p className="text-xs sm:text-[13px] leading-snug text-on-surface-variant">
              <strong className="text-flame-red font-bold">
                ¡Todas las promociones incluyen:
              </strong>{' '}
              {storeInfo.promoNotice}
            </p>
          </div>

          <div
            className={`grid grid-cols-2 ${
              promoItems.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
            } gap-3 sm:gap-4 w-full`}
          >
            {promoItems.map((item, idx) => {
              const promoAvail = getPromoAvailability(item, now);
              const canOrderPromo = openStatus.isOpen && promoAvail.isActive;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col rounded-xl border shadow-sm overflow-hidden relative transition-shadow ${
                    promoAvail.isActive
                      ? 'bg-surface-container-lowest border-outline-variant/20 hover:shadow-md'
                      : 'bg-surface-container-low border-outline-variant/30 opacity-85'
                  } ${
                    idx === promoItems.length - 1 && promoItems.length % 2 === 1
                      ? 'col-span-2 sm:col-span-1'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewItem({
                        title: item.name,
                        description: item.shortDesc,
                        image: item.image,
                        badge: item.badge,
                        price: item.price,
                        inactiveReason: promoAvail.isActive ? undefined : promoAvail.reason,
                        cartItem: {
                          id: item.id,
                          name: item.name,
                          description: item.shortDesc,
                          price: item.price,
                          image: item.image,
                          badge: item.badge,
                        },
                      })
                    }
                    aria-label={`Ver imagen más grande de ${item.name}`}
                    className={`relative w-full bg-surface-container overflow-hidden group cursor-zoom-in text-left block ${
                      idx === promoItems.length - 1 && promoItems.length % 2 === 1
                        ? 'aspect-[16/9] sm:aspect-[4/3]'
                        : 'aspect-[4/3]'
                    }`}
                  >
                    <ResilientImage
                      src={item.image}
                      alt={item.name}
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                        !promoAvail.isActive ? 'grayscale-[60%] opacity-80' : ''
                      }`}
                      fallbackLabel={item.name}
                    />
                    {item.badge && (
                      <span
                        className={`absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[11px] shadow-sm font-bold flex items-center gap-1 ${
                          !promoAvail.isActive
                            ? 'bg-charcoal-black/85 text-warm-cream'
                            : idx % 3 === 0
                            ? 'bg-flame-red text-on-primary'
                            : idx % 3 === 1
                            ? 'bg-roast-amber text-on-primary'
                            : 'bg-charcoal-black text-on-primary'
                        }`}
                      >
                        {idx % 3 === 0 && <Star className="w-3 h-3" />}
                        {idx % 3 === 1 && <Zap className="w-3 h-3" />}
                        {idx % 3 === 2 && <Calendar className="w-3 h-3" />}
                        <span>{item.badge}</span>
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-charcoal-black/65 text-white flex items-center justify-center backdrop-blur-xs shadow-sm group-hover:bg-flame-red transition-colors"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  <div className="flex flex-col flex-1 p-3 sm:p-4 justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-headline text-[15px] sm:text-base leading-tight text-charcoal-black font-bold">
                        {item.name}
                      </h3>
                      <p className="text-xs text-on-surface-variant mt-1 line-clamp-2">
                        {item.shortDesc}
                      </p>
                      {!promoAvail.isActive && (
                        <p className="text-[11px] font-bold text-flame-red mt-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3 flex-shrink-0" />
                          <span>No activa hoy · Solo miércoles</span>
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-auto pt-1.5">
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] text-on-surface-variant leading-none font-semibold">
                          Precio
                        </span>
                        <span
                          className={`font-headline text-[17px] font-extrabold leading-tight tabular-nums ${
                            promoAvail.isActive ? 'text-flame-red' : 'text-on-surface-variant'
                          }`}
                        >
                          ${item.price}{' '}
                          <span className="text-[10px] text-on-surface-variant font-normal">
                            MXN
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!canOrderPromo}
                        aria-label={
                          promoAvail.isActive
                            ? `Añadir ${item.name}`
                            : `${item.name} disponible solo los miércoles`
                        }
                        onClick={() =>
                          onAddToCart({
                            id: item.id,
                            name: item.name,
                            description: item.shortDesc,
                            price: item.price,
                            image: item.image,
                            badge: item.badge,
                          })
                        }
                        className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shadow-sm transition-all ${
                          canOrderPromo
                            ? 'bg-secondary-fixed text-on-secondary-fixed active:scale-95 hover:bg-flame-red hover:text-on-primary cursor-pointer'
                            : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ================= SECTION 2: MENÚ ================= */}
      {showSection('menu') && (polloVariants.length > 0 || carneVariants.length > 0) && (
        <section className="w-full flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Utensils className="w-5 h-5 text-roast-amber" />
              <h2 className="font-headline text-xl text-charcoal-black font-bold">
                Menú Principal
              </h2>
            </div>
            <span className="text-xs text-secondary font-bold">Al Carbón</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
            {polloVariants.length > 0 && (
              <div className="bg-surface-container-lowest text-on-surface rounded-xl shadow-sm border border-secondary-fixed/60 flex flex-col justify-between overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewItem({
                      title: 'Pollos Asados',
                      description:
                        'Marinado artesanal, piel dorada y carne jugosa. Incluye: Cebolla asada, tortillas calientes, salsas caseras y limones.',
                      image: menuHeroImages.pollos,
                      badge: 'Especialidad de la Casa',
                    })
                  }
                  aria-label="Ver imagen más grande de Pollos Asados"
                  className="relative w-full aspect-[16/9] lg:max-h-[240px] overflow-hidden bg-surface-container group cursor-zoom-in text-left block"
                >
                  <ResilientImage
                    src={menuHeroImages.pollos}
                    alt="Pollos Asados al Carbón Tavos"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    fallbackLabel="Pollos Asados"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-charcoal-black/65 text-white flex items-center justify-center backdrop-blur-xs shadow-sm group-hover:bg-flame-red transition-colors"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal-black/85 via-charcoal-black/30 to-transparent flex flex-col justify-end p-4">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="bg-flame-red text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                        <Flame className="w-3.5 h-3.5" />
                        Especialidad de la Casa
                      </span>
                    </div>
                    <h3 className="font-headline text-[20px] font-extrabold text-white leading-tight">
                      Pollos Asados
                    </h3>
                    <p className="text-xs text-warm-creamy-surface/90">
                      Marinado artesanal, piel dorada y carne jugosa
                    </p>
                  </div>
                </button>

                <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                  <div className="flex flex-col divide-y divide-dashed divide-surface-container-high">
                    {polloVariants.map((variant) => {
                      const qty = getQty(variant.id);
                      return (
                        <div
                          key={variant.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between py-3 first:pt-0 last:pb-0 gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2 min-w-0 sm:flex-1">
                            <div className="flex flex-col min-w-0">
                              <span className="text-[15px] font-bold text-charcoal-black leading-snug">
                                {variant.name}
                              </span>
                              <span className="text-[12px] text-on-surface-variant leading-snug">
                                {variant.subtitle}
                              </span>
                            </div>
                            <span className="sm:hidden font-headline text-[18px] text-flame-red font-extrabold tabular-nums whitespace-nowrap">
                              ${variant.price}
                            </span>
                          </div>
                          <div className="flex items-center justify-end gap-2 flex-shrink-0">
                            <span className="hidden sm:inline font-headline text-[17px] text-flame-red font-extrabold tabular-nums">
                              ${variant.price}
                            </span>
                            <div className="flex items-center bg-surface-container rounded-full p-0.5 gap-0.5">
                              <button
                                type="button"
                                aria-label={`Disminuir cantidad de ${variant.name}`}
                                onClick={() => adjustQty(variant.id, -1)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-primary-container text-white flex items-center justify-center hover:bg-flame-red active:scale-95 transition-transform cursor-pointer"
                              >
                                <Minus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                              <span className="text-[14px] sm:text-[13px] font-bold px-2 sm:px-1.5 text-charcoal-black tabular-nums min-w-[24px] text-center">
                                {qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Aumentar cantidad de ${variant.name}`}
                                onClick={() => adjustQty(variant.id, 1)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-primary-container text-white flex items-center justify-center hover:bg-flame-red active:scale-95 transition-transform cursor-pointer"
                              >
                                <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              disabled={!openStatus.isOpen}
                              onClick={() => {
                                onAddToCart(
                                  {
                                    id: variant.id,
                                    name: variant.name,
                                    description: `Pollo asado al carbón — ${variant.subtitle}`,
                                    price: variant.price,
                                    image: menuHeroImages.pollos,
                                    badge: 'Al Carbón',
                                  },
                                  qty
                                );
                                setVariantQuantities((prev) => ({
                                  ...prev,
                                  [variant.id]: 1,
                                }));
                              }}
                              className={`min-h-[40px] sm:min-h-[36px] text-xs sm:text-[13px] font-bold px-4 sm:px-3.5 py-2 rounded-full transition-all whitespace-nowrap ${
                                openStatus.isOpen
                                  ? 'bg-flame-red hover:bg-primary-container text-white shadow-sm active:scale-95 cursor-pointer'
                                  : 'bg-surface-container-high text-on-surface-variant opacity-65 cursor-not-allowed'
                              }`}
                            >
                              {openStatus.isOpen ? 'Pedir' : 'Cerrado'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 bg-warm-creamy-surface p-2.5 rounded-lg border border-secondary-fixed/50 mt-1">
                    <CheckCircle2 className="w-4 h-4 text-roast-amber flex-shrink-0" />
                    <span className="text-[12px] text-on-surface-variant leading-tight">
                      <strong className="text-flame-red font-bold">Incluye:</strong> Cebolla
                      asada, tortillas calientes, salsas caseras y limones.
                    </span>
                  </div>
                </div>
              </div>
            )}

            {carneVariants.length > 0 && (
              <div className="bg-surface-container-lowest text-on-surface rounded-xl shadow-sm border border-secondary-fixed/60 flex flex-col justify-between overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setPreviewItem({
                      title: 'Carne Asada Tavos',
                      description:
                        'Marinada artesanal, corte suave y jugoso al carbón. Incluye: Cebolla asada, chiles toreados, tortillas calientes y salsas caseras.',
                      image: menuHeroImages.carne,
                      badge: 'Especialidad a las Brasas',
                    })
                  }
                  aria-label="Ver imagen más grande de Carne Asada Tavos"
                  className="relative w-full aspect-[16/9] lg:max-h-[240px] overflow-hidden bg-surface-container group cursor-zoom-in text-left block"
                >
                  <ResilientImage
                    src={menuHeroImages.carne}
                    alt="Carne Asada al Carbón Tavos"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    fallbackLabel="Carne Asada Tavos"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-charcoal-black/65 text-white flex items-center justify-center backdrop-blur-xs shadow-sm group-hover:bg-flame-red transition-colors"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </span>
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal-black/85 via-charcoal-black/30 to-transparent flex flex-col justify-end p-4">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="bg-flame-red text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                        <Flame className="w-3.5 h-3.5" />
                        Especialidad a las Brasas
                      </span>
                    </div>
                    <h3 className="font-headline text-[20px] font-extrabold text-white leading-tight">
                      Carne Asada Tavos
                    </h3>
                    <p className="text-xs text-warm-creamy-surface/90">
                      Marinada artesanal, corte suave y jugoso al carbón
                    </p>
                  </div>
                </button>

                <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                  <div className="flex flex-col divide-y divide-dashed divide-surface-container-high">
                    {carneVariants.map((variant) => {
                      const qty = getQty(variant.id);
                      return (
                        <div
                          key={variant.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between py-3 first:pt-0 last:pb-0 gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2 min-w-0 sm:flex-1">
                            <div className="flex flex-col min-w-0">
                              <span className="text-[15px] font-bold text-charcoal-black leading-snug">
                                {variant.name}
                              </span>
                              <span className="text-[12px] text-on-surface-variant leading-snug">
                                {variant.subtitle}
                              </span>
                            </div>
                            <span className="sm:hidden font-headline text-[18px] text-flame-red font-extrabold tabular-nums whitespace-nowrap">
                              ${variant.price}
                            </span>
                          </div>
                          <div className="flex items-center justify-end gap-2 flex-shrink-0">
                            <span className="hidden sm:inline font-headline text-[17px] text-flame-red font-extrabold tabular-nums">
                              ${variant.price}
                            </span>
                            <div className="flex items-center bg-surface-container rounded-full p-0.5 gap-0.5">
                              <button
                                type="button"
                                aria-label={`Disminuir cantidad de ${variant.name}`}
                                onClick={() => adjustQty(variant.id, -1)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-primary-container text-white flex items-center justify-center hover:bg-flame-red active:scale-95 transition-transform cursor-pointer"
                              >
                                <Minus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                              <span className="text-[14px] sm:text-[13px] font-bold px-2 sm:px-1.5 text-charcoal-black tabular-nums min-w-[24px] text-center">
                                {qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Aumentar cantidad de ${variant.name}`}
                                onClick={() => adjustQty(variant.id, 1)}
                                className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-primary-container text-white flex items-center justify-center hover:bg-flame-red active:scale-95 transition-transform cursor-pointer"
                              >
                                <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              disabled={!openStatus.isOpen}
                              onClick={() => {
                                onAddToCart(
                                  {
                                    id: variant.id,
                                    name: variant.name,
                                    description: `Carne asada al carbón — ${variant.subtitle}`,
                                    price: variant.price,
                                    image: menuHeroImages.carne,
                                    badge: 'Al Carbón',
                                  },
                                  qty
                                );
                                setVariantQuantities((prev) => ({
                                  ...prev,
                                  [variant.id]: 1,
                                }));
                              }}
                              className={`min-h-[40px] sm:min-h-[36px] text-xs sm:text-[13px] font-bold px-4 sm:px-3.5 py-2 rounded-full transition-all whitespace-nowrap ${
                                openStatus.isOpen
                                  ? 'bg-flame-red hover:bg-primary-container text-white shadow-sm active:scale-95 cursor-pointer'
                                  : 'bg-surface-container-high text-on-surface-variant opacity-65 cursor-not-allowed'
                              }`}
                            >
                              {openStatus.isOpen ? 'Pedir' : 'Cerrado'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 bg-warm-creamy-surface p-2.5 rounded-lg border border-secondary-fixed/50 mt-1">
                    <CheckCircle2 className="w-4 h-4 text-roast-amber flex-shrink-0" />
                    <span className="text-[12px] text-on-surface-variant leading-tight">
                      <strong className="text-flame-red font-bold">Incluye:</strong> Cebolla
                      asada, chiles toreados, tortillas calientes y salsas caseras.
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================= SECTION 3: PAQUETES ================= */}
      {showSection('paquetes') && paqueteItems.length > 0 && (
        <section className="w-full flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-roast-amber" />
              <h2 className="font-headline text-xl text-charcoal-black font-bold">
                Paquetes
              </h2>
            </div>
            <span className="text-xs text-secondary font-bold">Completos</span>
          </div>

          <div
            className={`grid grid-cols-2 ${
              paqueteItems.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
            } gap-3 sm:gap-4 w-full`}
          >
            {paqueteItems.map((item, idx) => (
              <article
                key={item.id}
                className={`flex flex-col bg-surface-container-lowest rounded-xl border border-outline-variant/20 shadow-sm hover:shadow-md overflow-hidden relative transition-shadow ${
                  idx === paqueteItems.length - 1 && paqueteItems.length % 2 === 1
                    ? 'col-span-2 sm:col-span-1'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setPreviewItem({
                      title: item.name,
                      description: item.shortDesc,
                      image: item.image,
                      badge: item.badge,
                      price: item.price,
                      cartItem: {
                        id: item.id,
                        name: item.name,
                        description: item.shortDesc,
                        price: item.price,
                        image: item.image,
                        badge: item.badge,
                      },
                    })
                  }
                  aria-label={`Ver imagen más grande de ${item.name}`}
                  className={`relative w-full bg-surface-container overflow-hidden group cursor-zoom-in text-left block ${
                    idx === paqueteItems.length - 1 && paqueteItems.length % 2 === 1
                      ? 'aspect-[16/9] sm:aspect-[4/3]'
                      : 'aspect-[4/3]'
                  }`}
                >
                  <ResilientImage
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    fallbackLabel={item.name}
                  />
                  {item.badge && (
                    <span
                      className={`absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[11px] shadow-sm font-bold flex items-center gap-1 ${
                        idx === 0
                          ? 'bg-flame-red text-on-primary'
                          : idx === 1 || idx === 4
                          ? 'bg-roast-amber text-on-primary'
                          : idx === 2
                          ? 'bg-charcoal-black text-on-primary'
                          : 'bg-secondary text-on-secondary'
                      }`}
                    >
                      {idx === 0 && <Star className="w-3 h-3" />}
                      {idx === 1 && <Flame className="w-3 h-3" />}
                      <span>{item.badge}</span>
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-charcoal-black/65 text-white flex items-center justify-center backdrop-blur-xs shadow-sm group-hover:bg-flame-red transition-colors"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </span>
                </button>

                <div className="flex flex-col flex-1 p-3 sm:p-4 justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <h3 className="font-headline text-[15px] sm:text-base leading-tight text-charcoal-black font-bold">
                      {item.name}
                    </h3>
                    <p className="text-xs text-on-surface-variant mt-1 line-clamp-2">
                      {item.shortDesc}
                    </p>
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-1.5">
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-on-surface-variant leading-none font-semibold">
                        Precio
                      </span>
                      <span className="font-headline text-[17px] text-flame-red font-extrabold leading-tight tabular-nums">
                        ${item.price}{' '}
                        <span className="text-[10px] text-on-surface-variant font-normal">
                          MXN
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={!openStatus.isOpen}
                      aria-label={`Añadir ${item.name}`}
                      onClick={() =>
                        onAddToCart({
                          id: item.id,
                          name: item.name,
                          description: item.shortDesc,
                          price: item.price,
                          image: item.image,
                          badge: item.badge,
                        })
                      }
                      className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shadow-sm transition-all ${
                        openStatus.isOpen
                          ? 'bg-secondary-fixed text-on-secondary-fixed active:scale-95 hover:bg-flame-red hover:text-on-primary cursor-pointer'
                          : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ================= SECTION 4: COMPLEMENTOS ================= */}
      {showSection('complementos') && (
        <section className="w-full flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-roast-amber" />
              <h2 className="font-headline text-xl text-charcoal-black font-bold">
                Complementos
              </h2>
            </div>
            <span className="text-xs text-secondary font-bold">Guarniciones</span>
          </div>

          {(salchichaVariants.length > 0 || salchichaPrepVariants.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {salchichaVariants.length > 0 && (
                <div className="w-full bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-secondary-fixed/50 flex flex-col gap-3">
                  <div className="flex items-center gap-3 border-b border-surface-container pb-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewItem({
                          title: 'Salchichas',
                          description: 'Rojas de asador doraditas al carbón con cebolla y chile.',
                          image: menuHeroImages.salchichas,
                        })
                      }
                      aria-label="Ver imagen más grande de Salchichas"
                      className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container group cursor-zoom-in block"
                    >
                      <ResilientImage
                        src={menuHeroImages.salchichas}
                        alt="Salchichas Asadas"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        fallbackLabel="Salchichas"
                      />
                    </button>
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-headline text-base font-bold text-charcoal-black">
                        Salchichas
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        Rojas de asador doraditas al carbón con cebolla y chile.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col divide-y divide-dashed divide-surface-container-high">
                    {salchichaVariants.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-charcoal-black">{v.name}</span>
                          <span className="text-[11px] text-on-surface-variant">{v.subtitle}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-headline text-base text-flame-red font-extrabold tabular-nums">
                            ${v.price}{' '}
                            <span className="text-[10px] text-on-surface-variant font-normal">
                              MXN
                            </span>
                          </span>
                          <button
                            type="button"
                            disabled={!openStatus.isOpen}
                            onClick={() =>
                              onAddToCart({
                                id: v.id,
                                name: `Salchichas (${v.name})`,
                                description: 'Rojas de asador doraditas al carbón',
                                price: v.price,
                                image: menuHeroImages.salchichas,
                                badge: v.subtitle,
                              })
                            }
                            className={`min-h-[40px] sm:min-h-[36px] text-xs font-bold px-3.5 py-2 rounded-full shadow-xs transition-all whitespace-nowrap ${
                              openStatus.isOpen
                                ? 'bg-secondary-fixed text-on-secondary-fixed hover:bg-flame-red hover:text-on-primary active:scale-95 cursor-pointer'
                                : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                            }`}
                          >
                            {openStatus.isOpen ? '+ Pedir' : 'Cerrado'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {salchichaPrepVariants.length > 0 && (
                <div className="w-full bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-secondary-fixed/50 flex flex-col gap-3">
                  <div className="flex items-center gap-3 border-b border-surface-container pb-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewItem({
                          title: 'Salchichas Preparadas',
                          description: 'Envueltas en tocino crocante, queso y cebolla acitronada.',
                          image: menuHeroImages.salchichasPreparadas,
                        })
                      }
                      aria-label="Ver imagen más grande de Salchichas Preparadas"
                      className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container group cursor-zoom-in block"
                    >
                      <ResilientImage
                        src={menuHeroImages.salchichasPreparadas}
                        alt="Salchichas Preparadas"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        fallbackLabel="Salchichas Prep."
                      />
                    </button>
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-headline text-base font-bold text-charcoal-black">
                        Salchichas Preparadas
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        Envueltas en tocino crocante, queso y cebolla acitronada.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col divide-y divide-dashed divide-surface-container-high">
                    {salchichaPrepVariants.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-charcoal-black">{v.name}</span>
                          <span className="text-[11px] text-on-surface-variant">{v.subtitle}</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-headline text-base text-flame-red font-extrabold tabular-nums">
                            ${v.price}{' '}
                            <span className="text-[10px] text-on-surface-variant font-normal">
                              MXN
                            </span>
                          </span>
                          <button
                            type="button"
                            disabled={!openStatus.isOpen}
                            onClick={() =>
                              onAddToCart({
                                id: v.id,
                                name: 'Salchichas Preparadas',
                                description: `${v.name} — envueltas en tocino con queso`,
                                price: v.price,
                                image: menuHeroImages.salchichasPreparadas,
                                badge: v.id === 'salchicha-prep-3' ? '3 Pzas' : '1 Pza',
                              })
                            }
                            className={`min-h-[40px] sm:min-h-[36px] text-xs font-bold px-3.5 py-2 rounded-full shadow-xs transition-all whitespace-nowrap ${
                              openStatus.isOpen
                                ? 'bg-secondary-fixed text-on-secondary-fixed hover:bg-flame-red hover:text-on-primary active:scale-95 cursor-pointer'
                                : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                            }`}
                          >
                            {openStatus.isOpen ? '+ Pedir' : 'Cerrado'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Totopos, Coca-Cola y Chiles/Cebolla */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {complementoCards.length > 0 && (
              <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-4">
                {complementoCards.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col bg-surface-container-lowest rounded-xl border border-outline-variant/20 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewItem({
                          title: item.name,
                          description: item.shortDesc,
                          image: item.image,
                          price: item.price,
                          cartItem: {
                            id: item.id,
                            name: item.name,
                            description: item.shortDesc,
                            price: item.price,
                            image: item.image,
                          },
                        })
                      }
                      aria-label={`Ver imagen más grande de ${item.name}`}
                      className="relative w-full aspect-[4/3] bg-surface-container overflow-hidden group cursor-zoom-in block"
                    >
                      <ResilientImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        fallbackLabel={item.name}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-charcoal-black/65 text-white flex items-center justify-center backdrop-blur-xs shadow-sm group-hover:bg-flame-red transition-colors"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </span>
                    </button>
                    <div className="flex flex-col flex-1 p-3 justify-between gap-1.5">
                      <div>
                        <h3 className="font-headline text-[15px] leading-tight text-charcoal-black font-bold">
                          {item.name}
                        </h3>
                        <p className="text-xs text-on-surface-variant line-clamp-1 mt-0.5">
                          {item.shortDesc}
                        </p>
                      </div>
                      <div className="flex items-center justify-between mt-auto pt-1">
                        <span className="font-headline text-base text-flame-red font-extrabold tabular-nums">
                          ${item.price}{' '}
                          <span className="text-[10px] text-on-surface-variant font-normal">
                            MXN
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={!openStatus.isOpen}
                          aria-label={`Añadir ${item.name}`}
                          onClick={() =>
                            onAddToCart({
                              id: item.id,
                              name: item.name,
                              description: item.shortDesc,
                              price: item.price,
                              image: item.image,
                            })
                          }
                          className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shadow-xs transition-all ${
                            openStatus.isOpen
                              ? 'bg-secondary-fixed text-on-secondary-fixed active:scale-95 hover:bg-flame-red hover:text-on-primary cursor-pointer'
                              : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                          }`}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {extraSideRows.length > 0 && (
              <div
                className={`${
                  complementoCards.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'
                } w-full bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-secondary-fixed/50 flex flex-col justify-between divide-y divide-dashed divide-surface-container-high`}
              >
                {extraSideRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between py-2 first:pt-0 last:pb-0 gap-2"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-charcoal-black">
                        {row.emoji} {row.name}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        {row.subtitle}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 flex-shrink-0">
                      <span className="font-headline text-[15px] text-flame-red font-extrabold tabular-nums">
                        ${row.price}{' '}
                        <span className="text-[10px] text-on-surface-variant font-normal">
                          MXN
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={!openStatus.isOpen}
                        onClick={() =>
                          onAddToCart({
                            id: row.id,
                            name: row.name,
                            description: row.subtitle,
                            price: row.price,
                            image: menuHeroImages.carne,
                            badge: 'Extra',
                          })
                        }
                        className={`min-h-[40px] sm:min-h-[36px] text-xs font-bold px-3.5 py-1.5 rounded-full shadow-xs transition-all whitespace-nowrap ${
                          openStatus.isOpen
                            ? 'bg-secondary-fixed text-on-secondary-fixed hover:bg-flame-red hover:text-on-primary active:scale-95 cursor-pointer'
                            : 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-not-allowed'
                        }`}
                      >
                        {openStatus.isOpen ? '+ Pedir' : 'Cerrado'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
      {/* Modal de imagen ampliada y detalle del paquete/producto */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-[100] bg-charcoal-black/80 backdrop-blur-xs flex items-center justify-center p-3.5 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest rounded-2xl overflow-hidden border border-outline-variant/40 shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="relative w-full bg-charcoal-black flex items-center justify-center overflow-hidden">
              <ResilientImage
                src={previewItem.image}
                alt={previewItem.title}
                className="w-full max-h-[55vh] object-contain"
                fallbackLabel={previewItem.title}
              />
              {previewItem.badge && (
                <span className="absolute top-3 left-3 bg-flame-red text-on-primary px-3 py-1 rounded-full text-xs font-bold shadow-md">
                  {previewItem.badge}
                </span>
              )}
              <button
                type="button"
                aria-label="Cerrar imagen"
                onClick={() => setPreviewItem(null)}
                className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-charcoal-black/75 hover:bg-flame-red text-white flex items-center justify-center shadow-md transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 flex flex-col gap-3 overflow-y-auto bg-warm-creamy-surface">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="preview-modal-title"
                  className="font-headline text-lg sm:text-xl font-extrabold text-charcoal-black leading-snug"
                >
                  {previewItem.title}
                </h3>
                {typeof previewItem.price === 'number' && (
                  <span className="font-headline text-xl text-flame-red font-extrabold tabular-nums whitespace-nowrap">
                    ${previewItem.price}{' '}
                    <span className="text-xs text-on-surface-variant font-normal">MXN</span>
                  </span>
                )}
              </div>

              {previewItem.description && (
                <p className="text-sm text-on-surface-variant leading-relaxed">
                  {previewItem.description}
                </p>
              )}

              {previewItem.inactiveReason && (
                <div className="rounded-xl bg-error-container/70 border border-error/25 px-3 py-2 flex items-center gap-2 text-xs font-bold text-on-error-container">
                  <Calendar className="w-4 h-4 text-flame-red flex-shrink-0" />
                  <span>{previewItem.inactiveReason}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-outline-variant/25">
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="min-h-[44px] px-4 py-2 rounded-full border border-outline-variant/40 bg-surface-container-lowest text-sm font-bold text-charcoal-black hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Cerrar
                </button>
                {previewItem.cartItem && (
                  <button
                    type="button"
                    disabled={!openStatus.isOpen || Boolean(previewItem.inactiveReason)}
                    onClick={() => {
                      if (!previewItem.cartItem || previewItem.inactiveReason) return;
                      onAddToCart(previewItem.cartItem);
                      setPreviewItem(null);
                    }}
                    className={`min-h-[44px] px-5 py-2 rounded-full text-sm font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      openStatus.isOpen && !previewItem.inactiveReason
                        ? 'bg-flame-red hover:bg-primary text-on-primary shadow-sm active:scale-95 cursor-pointer'
                        : 'bg-surface-container-high text-on-surface-variant opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {previewItem.inactiveReason
                        ? 'Solo los miércoles'
                        : openStatus.isOpen
                        ? 'Agregar al pedido'
                        : 'Cerrado'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

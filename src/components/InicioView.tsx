import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Bike,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Flame,
  Landmark,
  MapPin,
  PhoneCall,
  Plus,
  Sparkles,
  Star,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { getPromoAvailability, type StoreOpenStatus } from '../lib/storeSchedule';
import { CartItem, DynamicCatalogData, TabId } from '../types';
import { ResilientImage } from './ResilientImage';

const OPEN_INVITE_MESSAGES = [
  '¡Pide el tuyo hoy!',
  '¡Bien calientito!',
  '¡Toca y ordena!',
  '¡Te va a encantar!',
];

const CLOSED_INVITE_MESSAGES = [
  '¡Mira el menú!',
  '¡Te esperamos pronto!',
  '¡Elige tu favorito!',
];

interface InicioViewProps {
  catalog: DynamicCatalogData;
  openStatus: StoreOpenStatus;
  now?: Date;
  onNavigate: (tab: TabId) => void;
  onAddToCart: (item: Omit<CartItem, 'qty'>, qty?: number) => void;
}

export function InicioView({
  catalog,
  openStatus,
  now,
  onNavigate,
  onAddToCart,
}: InicioViewProps) {
  const { storeInfo, promoItems } = catalog;
  const prefersReducedMotion = useReducedMotion();
  const inviteMessages = openStatus.isOpen
    ? OPEN_INVITE_MESSAGES
    : CLOSED_INVITE_MESSAGES;
  const [inviteIdx, setInviteIdx] = useState(0);

  useEffect(() => {
    setInviteIdx(0);
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setInviteIdx((prev) => (prev + 1) % inviteMessages.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [inviteMessages.length, prefersReducedMotion]);

  const currentInviteMessage = inviteMessages[inviteIdx % inviteMessages.length];

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    storeInfo.address
  )}`;

  return (
    <div className="flex flex-col w-full space-y-4 sm:space-y-5">
      {/* Banner festivo de Año Nuevo 2027 (marquesina suave con pausa al pasar el cursor) */}
      <div
        role="region"
        aria-label="¡Feliz Año 2027! Pollos Tavos te desea un año lleno de salud, alegría y buen sazón"
        className="group relative overflow-hidden rounded-2xl bg-gradient-to-r from-charcoal-black via-[#2d1810] to-charcoal-black border border-tertiary-fixed-dim/40 shadow-[0_4px_14px_rgba(23,17,16,0.14)] py-2.5 sm:py-3"
      >
        {/* Sutil degradado lateral para que el texto entre y salga suavemente */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-charcoal-black to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-charcoal-black to-transparent z-10"
        />

        {prefersReducedMotion ? (
          <div className="flex items-center justify-center gap-2 px-4 text-center text-warm-creamy-surface">
            <Sparkles className="w-4 h-4 text-tertiary-fixed-dim flex-shrink-0" />
            <span className="font-headline text-sm sm:text-base font-extrabold text-tertiary-fixed-dim">
              ¡Feliz Año 2027!
            </span>
            <span className="hidden sm:inline text-warm-creamy-surface/85 text-xs sm:text-sm font-semibold">
              · Gracias por tu preferencia · ¡Pollos Tavos te desea lo mejor!
            </span>
          </div>
        ) : (
          <div className="flex w-max animate-tavos-marquee">
            {[0, 1].map((dupIdx) => (
              <div
                key={dupIdx}
                aria-hidden={dupIdx === 1}
                className="flex items-center shrink-0 gap-8 pr-8 text-warm-creamy-surface"
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <Sparkles className="w-4 h-4 text-tertiary-fixed-dim flex-shrink-0" />
                  <span className="font-headline text-sm sm:text-[15px] font-extrabold tracking-wide text-tertiary-fixed-dim">
                    ¡Feliz Año 2027!
                  </span>
                </span>
                <span className="text-xs sm:text-sm font-semibold text-warm-creamy-surface/90 whitespace-nowrap">
                  Gracias por tu preferencia — ¡Que sea un año lleno de salud, alegría y buen sazón!
                </span>
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <Sparkles className="w-4 h-4 text-roast-amber flex-shrink-0" />
                  <span className="font-headline text-sm sm:text-[15px] font-extrabold tracking-wide text-tertiary-fixed-dim">
                    ¡Feliz Año 2027!
                  </span>
                </span>
                <span className="text-xs sm:text-sm font-semibold text-warm-creamy-surface/90 whitespace-nowrap">
                  {storeInfo.name} te desea lo mejor junto a tu familia
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top Hero Area: Foto de parrilla primero en móvil, bienvenida al lado en desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 lg:gap-5 items-stretch">
        {/* Hero Visual de la Gran Parrilla */}
        <section className="order-1 lg:order-2 lg:col-span-7 relative w-full rounded-2xl overflow-hidden shadow-[0_4px_18px_rgba(23,17,16,0.12)] bg-charcoal-black min-h-[224px] sm:min-h-[264px] lg:min-h-0 lg:h-[340px] xl:h-[368px]">
          <ResilientImage
            src={storeInfo.grillHeroUrl}
            alt="Tabla con pollo asado al carbón, carne asada, salchichas, cebolla, chiles toreados y totopos"
            className="w-full h-56 sm:h-68 lg:h-full object-cover object-center opacity-95"
            fallbackLabel="Pollos Tavos"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal-black/95 via-charcoal-black/35 to-transparent" />

          {/* Mensaje principal en la base del Hero */}
          <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:bottom-5 sm:left-5 sm:right-5 lg:bottom-6 lg:left-6 lg:right-6 flex items-end justify-between gap-3">
            <div className="text-surface-container-lowest max-w-[94%] sm:max-w-[78%]">
              <h2 className="font-headline text-[24px] sm:text-[30px] lg:text-[32px] xl:text-[34px] text-surface-container-lowest font-extrabold leading-[1.15] text-balance drop-shadow-md">
                ¡El Mejor Pollo Asado de la Zona!
              </h2>
            </div>
            <div className="hidden sm:flex items-center gap-1 bg-warm-creamy-surface/95 text-charcoal-black text-xs font-bold px-2.5 py-1 rounded-full shadow whitespace-nowrap shrink-0">
              <BadgeCheck className="w-4 h-4 text-roast-amber" />
              <span>100% Fresco</span>
            </div>
          </div>
        </section>

        {/* Tarjeta de Bienvenida, Mascota y Ubicación con Mapa */}
        <section className="order-2 lg:order-1 lg:col-span-5 relative overflow-hidden rounded-2xl bg-warm-creamy-surface p-4 sm:p-5 lg:p-6 border border-outline-variant/35 shadow-[0_2px_10px_rgba(23,17,16,0.04)] flex items-center justify-between gap-3 lg:gap-4 lg:h-[340px] xl:h-[368px]">
          <div className="flex flex-col z-10 flex-1 min-w-0 justify-between h-full">
            <div>
              <div className="inline-flex items-center gap-1.5 text-roast-amber text-xs font-bold mb-1 lg:mb-1.5">
                <Star className="w-3.5 h-3.5 fill-roast-amber/20 flex-shrink-0" />
                <span>{storeInfo.since}</span>
              </div>
              <h1 className="font-headline text-[22px] sm:text-[28px] lg:text-[30px] xl:text-[34px] text-charcoal-black font-extrabold leading-tight lg:leading-[1.1] text-balance">
                ¡Ricos y Sabrosos!
              </h1>
              <p className="text-[13px] sm:text-[14px] lg:text-[15px] text-on-surface-variant font-medium mt-1 lg:mt-2 leading-snug">
                El auténtico sazón a la parrilla.
              </p>
            </div>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 pt-2 lg:pt-3 border-t border-outline-variant/25 flex items-start gap-1.5 text-[12px] lg:text-[12.5px] text-charcoal-black hover:text-flame-red font-semibold leading-snug group transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-flame-red flex-shrink-0 mt-0.5" />
              <span className="flex-1">
                {storeInfo.address}
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-roast-amber ml-1.5 whitespace-nowrap group-hover:underline">
                  Ver mapa
                  <ExternalLink className="w-3 h-3" />
                </span>
              </span>
            </a>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('menu-catalogo')}
            aria-label={
              openStatus.isOpen
                ? 'Ver el menú y ordenar con Pollos Tavos'
                : 'Explorar el menú de Pollos Tavos'
            }
            className="group relative flex-shrink-0 flex flex-col items-center justify-end w-[116px] sm:w-36 lg:w-44 xl:w-48 pt-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-flame-red rounded-2xl"
          >
            {/* Globo de diálogo animado que invita a comprar */}
            <div className="relative z-20 mb-1 sm:mb-1.5 min-h-[28px] sm:min-h-[32px] flex items-center justify-center w-full">
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentInviteMessage}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 6, scale: 0.88 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -5, scale: 0.9 }
                  }
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="relative inline-flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-surface-container-lowest border border-flame-red/35 text-flame-red text-[10px] sm:text-[11px] lg:text-xs font-extrabold leading-tight text-center shadow-[0_3px_10px_rgba(193,18,31,0.14)] group-hover:bg-flame-red group-hover:text-white group-hover:border-flame-red transition-colors whitespace-nowrap"
                >
                  <Flame className="w-3 h-3 text-roast-amber group-hover:text-secondary-fixed flex-shrink-0 hidden sm:inline" />
                  <span>{currentInviteMessage}</span>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-surface-container-lowest border-r border-b border-flame-red/35 group-hover:bg-flame-red group-hover:border-flame-red transition-colors"
                  />
                </motion.span>
              </AnimatePresence>
            </div>

            {/* Mascota con rebote alegre, inclinación y brillo cálido */}
            <div className="relative w-24 h-28 sm:w-32 sm:h-36 lg:w-40 lg:h-48 xl:w-44 xl:h-52 flex items-center justify-center">
              <motion.div
                aria-hidden="true"
                className="absolute inset-2 bg-secondary-fixed/70 rounded-full blur-md"
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        scale: [0.92, 1.12, 0.92],
                        opacity: [0.55, 0.9, 0.55],
                      }
                }
                transition={{
                  duration: 2.4,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />

              {/* Sombra en el piso sincronizada con el salto */}
              <motion.div
                aria-hidden="true"
                className="absolute bottom-1 left-1/2 -translate-x-1/2 w-14 sm:w-20 lg:w-24 h-2.5 sm:h-3 rounded-full bg-charcoal-black/15 blur-[2px]"
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        scaleX: [1, 0.78, 1.05, 0.85, 1],
                        opacity: [0.22, 0.12, 0.24, 0.14, 0.22],
                      }
                }
                transition={{
                  duration: 2.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />

              <motion.div
                className="relative z-10 w-full h-full origin-bottom"
                initial={
                  prefersReducedMotion
                    ? false
                    : { scale: 0.78, y: 18, opacity: 0 }
                }
                animate={
                  prefersReducedMotion
                    ? { scale: 1, y: 0, opacity: 1 }
                    : {
                        scale: 1,
                        opacity: 1,
                        y: [0, -10, 0, -5, 0],
                        rotate: [0, -5, 4, -3, 0],
                      }
                }
                whileHover={
                  prefersReducedMotion
                    ? undefined
                    : {
                        scale: 1.08,
                        y: -12,
                        rotate: [0, -7, 7, -4, 0],
                        transition: { duration: 0.45 },
                      }
                }
                whileTap={
                  prefersReducedMotion ? undefined : { scale: 0.94, y: -2 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : {
                        scale: { duration: 0.45, ease: 'easeOut' },
                        opacity: { duration: 0.35 },
                        y: {
                          duration: 2.6,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        },
                        rotate: {
                          duration: 2.6,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        },
                      }
                }
              >
                <ResilientImage
                  src={storeInfo.mascotUrl}
                  alt="Mascota Pollos Tavos con lentes oscuros invitándote a ordenar"
                  className="w-full h-full object-contain filter drop-shadow-md"
                  fallbackLabel="Pollos Tavos"
                />
              </motion.div>
            </div>
          </button>
        </section>
      </div>

      {/* Aviso de Horario Abierto / Cerrado */}
      <div
        role="status"
        className={`rounded-2xl px-4 py-3 lg:px-5 lg:py-2.5 border flex items-center justify-between gap-3 shadow-[0_1px_6px_rgba(23,17,16,0.04)] ${
          openStatus.isOpen
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : 'bg-error-container border-error/25 text-on-error-container'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {openStatus.isOpen ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 flex-shrink-0" />
          ) : (
            <Clock className="w-5 h-5 text-flame-red flex-shrink-0" />
          )}
          <div className="flex flex-col lg:flex-row lg:items-center lg:gap-2 min-w-0">
            {openStatus.isOpen ? (
              <>
                <span className="text-xs sm:text-sm font-extrabold leading-tight">
                  ¡Abierto ahora! Estamos tomando pedidos
                </span>
                <span className="hidden lg:inline text-emerald-700/50" aria-hidden="true">
                  ·
                </span>
                <span className="text-[11px] sm:text-xs font-medium opacity-90 leading-snug mt-0.5 lg:mt-0">
                  {openStatus.detail}
                </span>
              </>
            ) : (
              <span className="text-xs sm:text-sm font-bold leading-snug">
                {openStatus.detail}
              </span>
            )}
          </div>
        </div>
        <span
          className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap shrink-0 ${
            openStatus.isOpen
              ? 'bg-emerald-700 text-white'
              : 'bg-flame-red text-white'
          }`}
        >
          {openStatus.isOpen ? 'Abierto' : 'Cerrado'}
        </span>
      </div>

      {/* Franja rápida + Botón principal (en fila en laptop, apilados en móvil) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Franja compacta de Horario · Teléfono · Reparto */}
        <section
          aria-label="Información rápida de servicio"
          className="lg:col-span-7 rounded-2xl bg-surface-container-lowest p-2 sm:p-3 border border-outline-variant/30 shadow-[0_1px_6px_rgba(23,17,16,0.04)] flex items-center"
        >
          <div className="grid grid-cols-3 divide-x divide-outline-variant/25 w-full">
            {/* Horario */}
            <div className="flex flex-col items-center justify-center text-center px-1.5 sm:px-3 py-1.5 min-w-0">
              <div className="flex items-center gap-1 text-[10px] sm:text-xs text-on-surface-variant font-semibold">
                <Clock className="w-3.5 h-3.5 text-roast-amber flex-shrink-0" />
                <span>Horario</span>
              </div>
              <span className="text-[12px] sm:text-sm text-charcoal-black font-extrabold leading-tight mt-0.5 tabular-nums whitespace-nowrap">
                {storeInfo.hoursShort}
              </span>
              <span
                className={`text-[10px] sm:text-[11px] font-bold mt-0.5 whitespace-nowrap ${
                  openStatus.isOpen ? 'text-emerald-700' : 'text-flame-red'
                }`}
              >
                {openStatus.isOpen ? 'Abierto' : 'Cerrado'}
              </span>
            </div>

            {/* Pedidos Teléfono / Ir al Menú */}
            <button
              type="button"
              onClick={() => onNavigate('menu-catalogo')}
              className="flex flex-col items-center justify-center text-center px-1.5 sm:px-3 py-1.5 hover:bg-warm-creamy-surface/70 rounded-lg active:scale-95 transition-all min-w-0 min-h-[56px] cursor-pointer"
            >
              <div className="flex items-center gap-1 text-[10px] sm:text-xs text-on-surface-variant font-semibold">
                <PhoneCall className="w-3.5 h-3.5 text-flame-red flex-shrink-0" />
                <span>Pedidos</span>
              </div>
              <span className="text-[12px] sm:text-sm text-flame-red font-extrabold leading-tight mt-0.5 tabular-nums whitespace-nowrap">
                {storeInfo.phoneDisplay}
              </span>
              <span className="text-[10px] sm:text-[11px] text-on-surface-variant font-semibold mt-0.5 whitespace-nowrap">
                Ver menú
              </span>
            </button>

            {/* Domicilio Express */}
            <div className="flex flex-col items-center justify-center text-center px-1.5 sm:px-3 py-1.5 min-w-0">
              <div className="flex items-center gap-1 text-[10px] sm:text-xs text-on-surface-variant font-semibold">
                <Bike className="w-3.5 h-3.5 text-roast-amber flex-shrink-0" />
                <span>Reparto</span>
              </div>
              <span className="text-[12px] sm:text-sm text-charcoal-black font-extrabold leading-tight mt-0.5 whitespace-nowrap">
                Domicilio
              </span>
              <span className="text-[10px] sm:text-[11px] text-roast-amber font-bold mt-0.5 whitespace-nowrap">
                {storeInfo.deliveryHours} · +${storeInfo.deliveryFee}
              </span>
            </div>
          </div>
        </section>

        {/* Botón Principal de Acción Destacado */}
        <div className="w-full lg:col-span-5 flex">
          <button
            type="button"
            onClick={() => onNavigate('menu-catalogo')}
            className="w-full min-h-[48px] sm:min-h-[52px] lg:h-full bg-flame-red hover:bg-primary text-on-primary py-3 px-4 lg:px-5 rounded-full lg:rounded-2xl text-[15px] sm:text-base lg:text-[15px] xl:text-base font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(193,18,31,0.28)] active:scale-[0.98] transition-all cursor-pointer"
          >
            <UtensilsCrossed className="w-5 h-5 flex-shrink-0" />
            <span className="whitespace-nowrap">
              {openStatus.isOpen
                ? 'Ver Menú Completo y Ordenar'
                : 'Ver Menú (Cerrado)'}
            </span>
            <ArrowRight className="w-5 h-5 flex-shrink-0" />
          </button>
        </div>
      </div>

      {/* Sección: Promociones Tavos */}
      <section className="flex flex-col space-y-3.5 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Flame className="w-5 h-5 sm:w-6 sm:h-6 text-roast-amber" />
            <h2 className="font-headline text-xl lg:text-[22px] text-charcoal-black font-extrabold">
              Promociones Tavos
            </h2>
          </div>
          <span className="text-xs text-roast-amber font-bold tracking-wide">
            Ahorra Más
          </span>
        </div>

        {/* Aviso destacado de guarniciones incluidas */}
        <div className="bg-warm-creamy-surface border border-outline-variant/45 rounded-2xl p-3.5 lg:px-4 lg:py-3 shadow-[0_1px_6px_rgba(23,17,16,0.03)] flex items-start lg:items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-roast-amber/15 text-roast-amber flex items-center justify-center flex-shrink-0 mt-0.5 lg:mt-0">
            <BadgeCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col lg:flex-row lg:items-baseline lg:gap-1.5 min-w-0">
            <span className="text-[13px] text-roast-amber font-extrabold whitespace-nowrap">
              ¡Todas las promociones incluyen!
            </span>
            <p className="text-[13px] leading-snug text-charcoal-black font-semibold mt-0.5 lg:mt-0">
              {storeInfo.promoNotice}
            </p>
          </div>
        </div>

        {/* Grid de Promociones del Menú */}
        {promoItems.length > 0 && (
          <div
            className={`grid grid-cols-1 md:grid-cols-2 ${
              promoItems.length === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
            } gap-4`}
          >
            {promoItems.map((item, idx) => {
              const promoAvail = getPromoAvailability(item, now);
              const canOrderPromo = openStatus.isOpen && promoAvail.isActive;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col rounded-2xl overflow-hidden border transition-all ${
                    promoAvail.isActive
                      ? 'bg-surface-container-lowest border-outline-variant/30 shadow-[0_2px_10px_rgba(23,17,16,0.05)] hover:shadow-[0_4px_16px_rgba(23,17,16,0.09)]'
                      : 'bg-surface-container-low border-outline-variant/30 opacity-85 shadow-xs'
                  }`}
                >
                  <div className="relative w-full h-44 sm:h-48 bg-surface-container">
                    <ResilientImage
                      src={item.image}
                      alt={item.name}
                      className={`w-full h-full object-cover ${
                        !promoAvail.isActive ? 'grayscale-[60%] opacity-80' : ''
                      }`}
                      fallbackLabel={item.name}
                    />
                    {item.badge && (
                      <div className="absolute top-3 left-3 bg-charcoal-black/85 backdrop-blur-sm text-warm-cream px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 shadow-sm">
                        {idx % 3 === 0 && <Star className="w-3 h-3 text-roast-amber" />}
                        {idx % 3 === 1 && <Zap className="w-3 h-3 text-roast-amber" />}
                        {idx % 3 === 2 && <Calendar className="w-3 h-3 text-roast-amber" />}
                        <span>{item.badge}</span>
                      </div>
                    )}
                    <div
                      className={`absolute bottom-3 right-3 bg-surface-container-lowest/95 font-headline text-[20px] sm:text-[22px] font-extrabold px-3 py-0.5 rounded-full shadow-md border border-outline-variant/30 flex items-center tabular-nums ${
                        promoAvail.isActive ? 'text-flame-red' : 'text-on-surface-variant'
                      }`}
                    >
                      ${item.price}
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-4 flex flex-col flex-1 justify-between">
                    <div>
                      <h3 className="font-headline text-base sm:text-lg text-charcoal-black font-bold leading-snug">
                        {item.name}
                      </h3>
                      <p className="text-[13px] text-on-surface-variant mt-1.5 leading-relaxed">
                        {item.shortDesc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3.5 pt-3 border-t border-outline-variant/20 gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          promoAvail.isActive ? 'text-on-surface-variant' : 'text-flame-red font-bold'
                        }`}
                      >
                        {promoAvail.isActive ? 'Promoción vigente' : 'Solo disponible los miércoles'}
                      </span>
                      <button
                        type="button"
                        disabled={!canOrderPromo}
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
                        className={`min-h-[44px] px-4 py-2 rounded-full text-sm font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                          canOrderPromo
                            ? 'bg-flame-red text-on-primary hover:bg-primary shadow-[0_2px_8px_rgba(193,18,31,0.25)] active:scale-95 cursor-pointer'
                            : 'bg-surface-container-high text-on-surface-variant opacity-70 cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-4 h-4" />
                        <span>
                          {!promoAvail.isActive
                            ? 'Solo miércoles'
                            : openStatus.isOpen
                            ? 'Agregar'
                            : 'Cerrado'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bloque de Métodos de pago */}
      <section
        aria-label="Métodos de pago"
        className="rounded-2xl bg-warm-creamy-surface p-4 sm:p-5 border border-outline-variant/35 shadow-[0_1px_6px_rgba(23,17,16,0.04)]"
      >
        <div>
          <h3 className="font-headline text-base sm:text-lg text-charcoal-black text-center mb-3 font-extrabold">
            Métodos de pago
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 text-center">
            <div className="flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/25">
              <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center mb-1">
                <CreditCard className="w-4 h-4 text-roast-amber" />
              </div>
              <span className="text-xs sm:text-sm text-charcoal-black font-bold leading-tight">
                Tarjetas de crédito
              </span>
            </div>

            <div className="flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/25">
              <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center mb-1">
                <CreditCard className="w-4 h-4 text-charcoal-black" />
              </div>
              <span className="text-xs sm:text-sm text-charcoal-black font-bold leading-tight">
                Tarjetas de débito
              </span>
            </div>

            <div className="flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/25">
              <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center mb-1">
                <Landmark className="w-4 h-4 text-roast-amber" />
              </div>
              <span className="text-xs sm:text-sm text-charcoal-black font-bold leading-tight">
                Transferencias
              </span>
            </div>

            <div className="flex flex-col items-center justify-center p-2.5 sm:p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/25">
              <div className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center mb-1">
                <Banknote className="w-4 h-4 text-secondary" />
              </div>
              <span className="text-xs sm:text-sm text-charcoal-black font-bold leading-tight">
                Pago en Efectivo
              </span>
            </div>
          </div>

          <p className="mt-3 text-center text-xs text-on-surface-variant font-medium flex items-center justify-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-roast-amber flex-shrink-0" />
            <span>
              Nota: También contamos con <strong className="text-charcoal-black">pago con tarjeta en sucursal</strong> (crédito y débito).
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}

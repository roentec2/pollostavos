import { useState } from 'react';
import { Clock, MapPin, Phone, RefreshCw, Wrench } from 'lucide-react';
import type { StoreInfo } from '../types';
import { ResilientImage } from './ResilientImage';

interface MaintenanceViewProps {
  storeInfo: StoreInfo;
  message: string;
  onRetry: () => Promise<void> | void;
}

export function MaintenanceView({
  storeInfo,
  message,
  onRetry,
}: MaintenanceViewProps) {
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      window.setTimeout(() => setRetrying(false), 450);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Compact Brand Header */}
      <header className="bg-warm-creamy-surface/95 border-b border-outline-variant/30 shadow-[0_1px_8px_rgba(23,17,16,0.05)]">
        <div className="max-w-5xl mx-auto h-14 md:h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg overflow-hidden flex-shrink-0 bg-warm-cream flex items-center justify-center">
              <ResilientImage
                src={storeInfo.logoUrl}
                alt={storeInfo.name}
                className="h-9 w-9 sm:h-10 sm:w-10 object-contain"
                fallbackLabel="PT"
              />
            </div>
            <span className="font-headline text-[21px] sm:text-[24px] tracking-tight text-flame-red font-extrabold leading-none truncate">
              {storeInfo.name}
            </span>
          </div>

          <a
            href={storeInfo.phoneHref}
            className="min-h-[40px] px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/40 shadow-xs flex items-center gap-1.5 text-on-surface hover:bg-secondary-fixed/30 transition-colors whitespace-nowrap shrink-0"
          >
            <Phone className="w-4 h-4 text-roast-amber flex-shrink-0" />
            <span className="text-xs sm:text-sm text-charcoal-black font-bold tabular-nums">
              {storeInfo.phoneDisplay}
            </span>
          </a>
        </div>
      </header>

      {/* Centered Maintenance Notice */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-xl rounded-3xl bg-warm-creamy-surface border border-outline-variant/35 shadow-[0_6px_28px_rgba(23,17,16,0.07)] p-6 sm:p-8 text-center flex flex-col items-center gap-5">
          <div className="relative w-28 h-32 sm:w-32 sm:h-36 flex items-center justify-center">
            <div className="absolute inset-2 bg-secondary-fixed/70 rounded-full blur-md" />
            <ResilientImage
              src={storeInfo.mascotUrl}
              alt="Mascota Pollos Tavos"
              className="relative z-10 w-full h-full object-contain filter drop-shadow-md"
              fallbackLabel="Pollos Tavos"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-roast-amber/15 border border-roast-amber/30 text-roast-amber text-xs font-extrabold">
            <Wrench className="w-3.5 h-3.5" />
            <span>Actualización en curso</span>
          </div>

          <div className="space-y-2 max-w-md">
            <h1 className="font-headline text-2xl sm:text-[28px] font-extrabold text-charcoal-black leading-tight text-balance">
              Estamos actualizando nuestro menú
            </h1>
            <p className="text-sm sm:text-[15px] text-on-surface-variant font-medium leading-relaxed">
              {message}
            </p>
          </div>

          <div className="w-full rounded-2xl bg-surface-container-lowest border border-outline-variant/25 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left text-xs">
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-charcoal-black">Horario habitual</p>
                <p className="text-on-surface-variant font-medium mt-0.5">
                  {storeInfo.hours}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-flame-red flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-charcoal-black">Sucursal</p>
                <p className="text-on-surface-variant font-medium mt-0.5 leading-snug">
                  {storeInfo.address}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full pt-1">
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetry}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-flame-red hover:bg-primary text-on-primary text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`}
              />
              <span>{retrying ? 'Comprobando...' : 'Volver a intentar'}</span>
            </button>

            <a
              href={storeInfo.phoneHref}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-full bg-surface-container-lowest border border-outline-variant/40 text-charcoal-black hover:bg-surface-container text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Phone className="w-4 h-4 text-roast-amber" />
              <span>Llamar: {storeInfo.phoneDisplay}</span>
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}

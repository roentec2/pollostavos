import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  visible: boolean;
  message: string;
  onViewCart: () => void;
  raised?: boolean;
}

export function Toast({ visible, message, onViewCart, raised = false }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-3.5 right-3.5 md:left-auto md:right-6 md:w-96 z-50 bg-charcoal-black text-on-primary px-4 py-2.5 rounded-xl shadow-xl flex items-center justify-between gap-3 transition-all duration-200 ${
        raised ? 'bottom-[128px] md:bottom-24' : 'bottom-[68px] md:bottom-6'
      } ${
        visible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : 'translate-y-12 opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <CheckCircle2 className="w-5 h-5 text-tertiary-fixed flex-shrink-0" />
        <span className="text-sm font-bold text-surface-container-lowest truncate">
          {message}
        </span>
      </div>
      <button
        type="button"
        onClick={onViewCart}
        className="text-xs text-tertiary-fixed font-extrabold hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2 flex items-center cursor-pointer"
      >
        Ver carrito
      </button>
    </div>
  );
}

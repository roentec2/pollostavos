import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  Info,
  Landmark,
  MapPin,
  Minus,
  PiggyBank,
  Plus,
  ShoppingBag,
  Store,
  Timer,
  Trash2,
  Truck,
  User,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import type { StoreOpenStatus } from '../lib/storeSchedule';
import {
  CartItem,
  DeliveryFormState,
  DeliveryType,
  PaymentMethod,
  StoreInfo,
  TabId,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface OrderViewProps {
  storeInfo: StoreInfo;
  openStatus: StoreOpenStatus;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onNavigate: (tab: TabId) => void;
}

const ORDER_DRAFT_STORAGE_KEY = 'pollos_tavos_order_draft_v1';

interface OrderDraft {
  deliveryType: DeliveryType;
  paymentMethod: PaymentMethod;
  form: DeliveryFormState;
  cashAmount?: string;
}

function loadOrderDraft(): OrderDraft | null {
  try {
    const raw = localStorage.getItem(ORDER_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OrderDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    const form = parsed.form ?? ({} as Partial<DeliveryFormState>);
    return {
      deliveryType: parsed.deliveryType === 'delivery' ? 'delivery' : 'pickup',
      paymentMethod: parsed.paymentMethod === 'transfer' ? 'transfer' : 'cash',
      form: {
        customerName: typeof form.customerName === 'string' ? form.customerName : '',
        address: typeof form.address === 'string' ? form.address : '',
        references: typeof form.references === 'string' ? form.references : '',
        phone: typeof form.phone === 'string' ? form.phone : '',
        notes: typeof form.notes === 'string' ? form.notes : '',
      },
      cashAmount: typeof parsed.cashAmount === 'string' ? parsed.cashAmount : undefined,
    };
  } catch {
    return null;
  }
}

function parseCashInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9.,]/g, '').replace(/,/g, '');
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function sanitizeWhatsappNumber(raw: string | undefined): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 10) return `52${digits}`;
  if (digits.length >= 11) return digits;
  return '528112735442';
}

export function OrderView({
  storeInfo,
  openStatus,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onNavigate,
}: OrderViewProps) {
  const initialDraft = useMemo(() => loadOrderDraft(), []);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>(
    initialDraft?.deliveryType ?? 'pickup'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialDraft?.paymentMethod ?? 'cash'
  );
  const [form, setForm] = useState<DeliveryFormState>(
    initialDraft?.form ?? {
      customerName: '',
      address: '',
      references: '',
      phone: '',
      notes: '',
    }
  );
  const [copiedDebitCard, setCopiedDebitCard] = useState(false);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const customerNameInputRef = useRef<HTMLInputElement | null>(null);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const cashInputRef = useRef<HTMLInputElement | null>(null);
  const lastLoggedOrderRef = useRef<{ signature: string; at: number } | null>(
    null
  );

  const safeDeliveryFee = useMemo(() => {
    const n = Number(storeInfo.deliveryFee);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [storeInfo.deliveryFee]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.qty, 0),
    [items]
  );
  const totalItems = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items]
  );
  const deliveryCost =
    deliveryType === 'delivery' && items.length > 0 ? safeDeliveryFee : 0;
  const total = subtotal + deliveryCost;

  const suggestedLowChip = useMemo(() => {
    if (total <= 200) return 200;
    if (total <= 500) return 500;
    return Math.ceil(total / 100) * 100;
  }, [total]);

  const suggestedHighChip = useMemo(() => {
    if (suggestedLowChip < 1000) return 1000;
    return suggestedLowChip + 500;
  }, [suggestedLowChip]);

  const [cashAmount, setCashAmount] = useState<string>(() => {
    if (initialDraft?.cashAmount && parseCashInput(initialDraft.cashAmount) >= total) {
      return initialDraft.cashAmount;
    }
    return String(Math.max(500, Math.ceil(total / 100) * 100));
  });

  useEffect(() => {
    try {
      const payload: OrderDraft = {
        deliveryType,
        paymentMethod,
        form,
        cashAmount,
      };
      localStorage.setItem(ORDER_DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [deliveryType, paymentMethod, form, cashAmount]);

  useEffect(() => {
    if (!cashAmount.trim()) return;
    const parsed = parseCashInput(cashAmount);
    if (!Number.isFinite(parsed) || parsed < total) {
      setCashAmount(String(suggestedLowChip));
    }
  }, [total, suggestedLowChip]);

  useEffect(() => {
    setOrderSubmitted(false);
  }, [items, deliveryType, paymentMethod, form, cashAmount]);

  const parsedCash = parseCashInput(cashAmount);
  const changeDue = Math.max(0, parsedCash - total);
  const cashInsufficient = paymentMethod === 'cash' && parsedCash < total;

  const paymentSubtitle = useMemo(() => {
    const deliveryLabel = deliveryType === 'delivery' ? 'A Domicilio' : 'En Sucursal';
    if (paymentMethod === 'transfer') {
      return `${deliveryLabel} · Transferencia BBVA`;
    }
    if (cashInsufficient) {
      return `${deliveryLabel} · Efectivo (Ingresa $${total.toFixed(2)} o más)`;
    }
    if (parsedCash === total) {
      return `${deliveryLabel} · Efectivo (Pago exacto)`;
    }
    return `${deliveryLabel} · Efectivo (Pagas con $${parsedCash.toFixed(2)} · Cambio: $${changeDue.toFixed(2)} MXN)`;
  }, [deliveryType, paymentMethod, cashInsufficient, parsedCash, total, changeDue]);

  const whatsappText = useMemo(() => {
    const itemsLines = items
      .map((it) => `• ${it.qty}x ${it.name} ($${(it.price * it.qty).toFixed(2)})`)
      .join('\n');

    let msg = `🍗 *¡Hola Pollos Tavos! Quiero hacer un pedido:*\n\n${itemsLines}\n\n`;
    msg += `👤 *Pedido a nombre de:* ${form.customerName.trim() || 'Por confirmar'}\n`;

    if (deliveryType === 'delivery') {
      msg += `📍 *Entrega:* A Domicilio\n`;
      msg += `🏠 *Dirección:* ${form.address.trim() || 'Por confirmar'}\n`;
      if (form.references.trim()) {
        msg += `🗺️ *Referencias:* ${form.references.trim()}\n`;
      }
      if (form.phone.trim()) {
        msg += `📞 *Teléfono:* ${form.phone.trim()}\n`;
      }
      msg += `🛵 *Envío:* $${storeInfo.deliveryFee.toFixed(2)} MXN\n`;
    } else {
      msg += `🏪 *Entrega:* Pasar a Recoger en Sucursal (${storeInfo.address} — Sin costo de envío)\n`;
    }

    if (paymentMethod === 'cash') {
      msg += `💵 *Pago:* Efectivo — Pagas con $${parsedCash.toFixed(2)} MXN`;
      if (!cashInsufficient) {
        msg += ` (Cambio: $${changeDue.toFixed(2)} MXN)`;
      }
      msg += '\n';
    } else {
      msg += `🏦 *Pago:* Transferencia BBVA (Envío comprobante por aquí)\n`;
    }

    if (form.notes.trim()) {
      msg += `📝 *Notas:* ${form.notes.trim()}\n`;
    }

    msg += `\n💰 *Total a Pagar:* $${total.toFixed(2)} MXN\n¡Muchas gracias!`;
    return msg;
  }, [
    items,
    deliveryType,
    form,
    storeInfo.deliveryFee,
    storeInfo.address,
    paymentMethod,
    parsedCash,
    cashInsufficient,
    changeDue,
    total,
  ]);

  const whatsappNumber = useMemo(
    () => sanitizeWhatsappNumber(storeInfo.whatsappNumber),
    [storeInfo.whatsappNumber]
  );

  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    whatsappText
  )}`;

  const handleCopyDebitCard = async () => {
    try {
      const digitsOnly = storeInfo.bank.debitCard.replace(/\D/g, '');
      await navigator.clipboard?.writeText(digitsOnly || storeInfo.bank.debitCard);
      setCopiedDebitCard(true);
      setTimeout(() => setCopiedDebitCard(false), 2000);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  const focusField = (el: HTMLInputElement | null) => {
    if (!el) return;
    el.focus();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const validateOrder = (): boolean => {
    if (!form.customerName.trim()) {
      setValidationError(
        'Por favor ingresa el nombre de la persona a quien estará el pedido.'
      );
      focusField(customerNameInputRef.current);
      return false;
    }
    if (deliveryType === 'delivery') {
      if (!form.address.trim()) {
        setValidationError(
          'Por favor ingresa tu dirección completa para la entrega a domicilio.'
        );
        focusField(addressInputRef.current);
        return false;
      }
      if (!form.phone.trim()) {
        setValidationError(
          'Por favor ingresa tu teléfono de contacto para la entrega a domicilio.'
        );
        focusField(phoneInputRef.current);
        return false;
      }
    }
    if (cashInsufficient) {
      setValidationError(
        `El monto en efectivo debe ser de al menos $${total.toFixed(2)} MXN.`
      );
      focusField(cashInputRef.current);
      return false;
    }
    setValidationError(null);
    return true;
  };

  const logOrderToBackend = () => {
    const nombre = form.customerName.trim();
    const direccion =
      deliveryType === 'delivery'
        ? [
            form.address.trim(),
            form.references.trim() ? `Ref: ${form.references.trim()}` : '',
            form.phone.trim() ? `Tel: ${form.phone.trim()}` : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : 'Recoger en sucursal';

    const itemsSummary = items
      .map((it) => `${it.qty}x ${it.name}`)
      .join(', ');
    const paymentLabel =
      paymentMethod === 'cash'
        ? `Efectivo ($${parsedCash.toFixed(0)})`
        : 'Transferencia BBVA';
    const notesPart = form.notes.trim() ? ` · Notas: ${form.notes.trim()}` : '';
    const pedido = `${itemsSummary} [${paymentLabel}${notesPart}]`;

    const signature = `${nombre}|${direccion}|${pedido}|${total.toFixed(2)}`;
    const now = Date.now();
    if (
      lastLoggedOrderRef.current &&
      lastLoggedOrderRef.current.signature === signature &&
      now - lastLoggedOrderRef.current.at < 8000
    ) {
      return;
    }
    lastLoggedOrderRef.current = { signature, at: now };

    void fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        nombre,
        direccion,
        pedido,
        total,
        deliveryType,
      }),
    }).catch(() => {
      // Non-blocking: never interrupt the customer's WhatsApp order flow
    });
  };

  const handleCopyOrderSummary = async () => {
    if (!validateOrder()) return;
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('clipboard_unavailable');
      }
      await navigator.clipboard.writeText(whatsappText);
      setCopiedOrder(true);
      setTimeout(() => setCopiedOrder(false), 2200);
    } catch {
      setCopyError(
        'No se pudo copiar automáticamente. Usa el botón de WhatsApp o selecciona el texto.'
      );
    }
  };

  const handleWhatsAppClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!validateOrder()) {
      e.preventDefault();
      return;
    }
    logOrderToBackend();
    setOrderSubmitted(true);
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 lg:py-20 px-4 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-secondary-fixed text-secondary flex items-center justify-center mb-4 shadow-sm">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="font-headline text-2xl font-extrabold text-charcoal-black">
          Tu pedido está vacío
        </h1>
        <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">
          Agrega nuestros pollos asados al carbón, carne asada, paquetes o complementos para armar tu pedido.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('menu-catalogo')}
          className="mt-6 min-h-[48px] px-6 py-3 bg-flame-red hover:bg-primary text-on-primary rounded-full text-sm font-extrabold flex items-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer"
        >
          <UtensilsCrossed className="w-4 h-4" />
          <span>Explorar el Menú</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full pb-6">
      {/* Friendly Top Banner Card */}
      <div className="w-full bg-warm-creamy-surface rounded-xl p-4 border border-outline-variant/25 shadow-[0_2px_12px_rgba(23,17,16,0.06)] flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-full bg-secondary-fixed flex items-center justify-center flex-shrink-0 text-secondary">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="flex flex-col min-w-0">
            <h1 className="font-headline text-lg sm:text-xl text-charcoal-black font-extrabold leading-tight">
              Resumen de tu Pedido
            </h1>
            <button
              type="button"
              onClick={onClearCart}
              className="text-xs text-outline hover:text-flame-red font-semibold text-left w-fit mt-0.5 cursor-pointer"
            >
              Vaciar pedido
            </button>
          </div>
        </div>
        <span className="bg-primary text-on-primary text-xs px-3 py-1 rounded-full flex-shrink-0 shadow-sm font-bold tabular-nums whitespace-nowrap">
          {totalItems} {totalItems === 1 ? 'producto' : 'productos'}
        </span>
      </div>

      {/* Live Store Open / Closed Notice */}
      <div
        role="status"
        className={`w-full rounded-xl px-4 py-2.5 border flex items-center justify-between gap-3 mb-5 ${
          openStatus.isOpen
            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
            : 'bg-error-container border-error/25 text-on-error-container'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {openStatus.isOpen ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0" />
          ) : (
            <Clock className="w-4 h-4 text-flame-red flex-shrink-0" />
          )}
          <span className="text-xs font-bold leading-snug">
            {openStatus.isOpen
              ? `Abierto ahora · ${openStatus.detail}`
              : `${openStatus.label} · ${openStatus.detail}`}
          </span>
        </div>
      </div>

      {/* Main 2-column responsive layout on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Cart Items List */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="w-full bg-surface-container-lowest rounded-xl p-3 border border-outline-variant/20 shadow-[0_2px_8px_rgba(23,17,16,0.06)] flex gap-3 relative transition-all"
            >
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container relative">
                <ResilientImage
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover"
                  fallbackLabel={item.name}
                />
                {item.badge && (
                  <span className="absolute bottom-1 left-1 bg-charcoal-black/85 text-surface-bright text-[10px] font-bold px-1.5 py-0.5 rounded max-w-[90%] truncate">
                    {item.badge}
                  </span>
                )}
              </div>

              <div className="flex flex-col flex-1 min-w-0 justify-between py-0.5">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <h2 className="font-headline text-[15px] sm:text-base text-charcoal-black font-bold leading-snug truncate">
                      {item.name}
                    </h2>
                    <p className="text-xs text-on-surface-variant line-clamp-1 mt-0.5">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Eliminar ${item.name}`}
                    onClick={() => onRemoveItem(item.id)}
                    className="text-outline hover:text-primary min-w-[40px] min-h-[40px] -mr-1 -mt-1 flex items-center justify-center rounded-full active:scale-95 transition-transform cursor-pointer flex-shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 mt-2">
                  <div className="flex flex-wrap items-baseline gap-1 min-w-0">
                    <span className="font-headline text-flame-red font-bold text-[16px] sm:text-[17px] tabular-nums">
                      ${(item.price * item.qty).toFixed(0)}
                      <span className="text-xs font-normal text-on-surface-variant">
                        .00
                      </span>
                    </span>
                    {item.qty > 1 && (
                      <span className="text-[11px] text-on-surface-variant tabular-nums">
                        (${item.price} c/u)
                      </span>
                    )}
                  </div>

                  {/* Stepper */}
                  <div className="flex items-center bg-surface-container-low rounded-lg p-0.5 shadow-inner flex-shrink-0">
                    <button
                      type="button"
                      aria-label={`Disminuir cantidad de ${item.name}`}
                      onClick={() => onUpdateQty(item.id, -1)}
                      className="w-9 h-9 flex items-center justify-center rounded-md bg-surface-container-lowest text-charcoal-black active:scale-90 transition-transform shadow-xs cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-bold px-2.5 text-charcoal-black text-center min-w-[28px] tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      aria-label={`Aumentar cantidad de ${item.name}`}
                      onClick={() => onUpdateQty(item.id, 1)}
                      className="w-9 h-9 flex items-center justify-center rounded-md bg-secondary-fixed text-on-secondary-fixed active:scale-90 transition-transform shadow-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => onNavigate('menu-catalogo')}
            className="w-full py-2.5 px-4 rounded-xl border border-dashed border-outline-variant text-sm font-bold text-roast-amber hover:bg-warm-creamy-surface transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar más productos del menú</span>
          </button>
        </div>

        {/* Right Column: Delivery, Payment, Summary & WhatsApp CTA */}
        <div className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-20">
          {/* Delivery Type Selector & Form */}
          <div className="w-full bg-warm-creamy-surface rounded-xl p-4 border border-outline-variant/25 shadow-[0_2px_10px_rgba(23,17,16,0.06)] flex flex-col gap-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Truck className="w-5 h-5 text-roast-amber" />
                  <span className="font-headline text-base text-charcoal-black font-bold">
                    Tipo de Entrega
                  </span>
                </div>
                <span className="text-[11px] text-roast-amber font-semibold">
                  Elige cómo recibir
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-surface-container-high p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryType('delivery');
                    setValidationError(null);
                  }}
                  className={`min-h-[42px] py-2 px-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    deliveryType === 'delivery'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Bike className="w-4 h-4" />
                  <span>A Domicilio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryType('pickup');
                    setValidationError(null);
                  }}
                  className={`min-h-[42px] py-2 px-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    deliveryType === 'pickup'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  <span>En Sucursal</span>
                </button>
              </div>
            </div>

            {/* Mandatory customer name for both delivery & pickup */}
            <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs border border-outline-variant/30">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-charcoal-black font-bold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-flame-red flex-shrink-0" />
                  <span>
                    Nombre de quien estará el pedido{' '}
                    <span className="text-flame-red">*</span>
                  </span>
                </span>
                <input
                  ref={customerNameInputRef}
                  type="text"
                  required
                  value={form.customerName}
                  onChange={(e) => {
                    setForm((prev) => ({
                      ...prev,
                      customerName: e.target.value,
                    }));
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Ej. Carlos Hernández (quien recibe o recoge)"
                  className={`w-full px-3 py-2 rounded-lg bg-warm-cream border text-sm text-charcoal-black outline-none focus:border-roast-amber ${
                    validationError && !form.customerName.trim()
                      ? 'border-flame-red ring-1 ring-flame-red/30'
                      : 'border-outline-variant/40'
                  }`}
                />
              </label>
            </div>

            {deliveryType === 'delivery' ? (
              <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs flex flex-col gap-2.5 border border-outline-variant/30">
                <div className="flex items-center justify-between border-b border-surface-container-high pb-2">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-flame-red" />
                    <span className="text-sm text-charcoal-black font-bold">
                      Datos de Entrega a Domicilio
                    </span>
                  </div>
                  <span className="text-xs text-roast-amber font-bold tabular-nums">
                    +${storeInfo.deliveryFee} MXN
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-on-surface-variant font-semibold">
                      Dirección completa (Calle, Núm. exterior e interior) *
                    </span>
                    <input
                      ref={addressInputRef}
                      type="text"
                      value={form.address}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, address: e.target.value }));
                        if (validationError) setValidationError(null);
                      }}
                      placeholder="Ej. Hacienda La Palma 101A, Col. Rincón de la Hacienda, C.P. 67168"
                      className={`w-full px-3 py-2 rounded-lg bg-warm-cream border text-sm text-charcoal-black outline-none focus:border-roast-amber ${
                        validationError && !form.address.trim()
                          ? 'border-flame-red ring-1 ring-flame-red/30'
                          : 'border-outline-variant/40'
                      }`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-on-surface-variant font-semibold">
                      Colonia y referencias (Frente al parque, portón blanco)
                    </span>
                    <input
                      type="text"
                      value={form.references}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, references: e.target.value }))
                      }
                      placeholder="Ej. Portón blanco, entre calle 2 y 3"
                      className="w-full px-3 py-2 rounded-lg bg-warm-cream border border-outline-variant/40 text-sm text-charcoal-black outline-none focus:border-roast-amber"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-on-surface-variant font-semibold">
                      Teléfono de contacto *
                    </span>
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      inputMode="tel"
                      value={form.phone}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, phone: e.target.value }));
                        if (validationError) setValidationError(null);
                      }}
                      placeholder="Ej. 81 1234 5678"
                      className={`w-full px-3 py-2 rounded-lg bg-warm-cream border text-sm text-charcoal-black outline-none focus:border-roast-amber ${
                        validationError && !form.phone.trim()
                          ? 'border-flame-red ring-1 ring-flame-red/30'
                          : 'border-outline-variant/40'
                      }`}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-on-surface-variant font-semibold">
                      Notas adicionales (opcional)
                    </span>
                    <input
                      type="text"
                      value={form.notes}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      placeholder="Ej. Sin cebolla, más salsa verde"
                      className="w-full px-3 py-2 rounded-lg bg-warm-cream border border-outline-variant/40 text-sm text-charcoal-black outline-none focus:border-roast-amber"
                    />
                  </label>
                </div>

                <div className="bg-secondary-fixed-dim/20 p-2 rounded-lg flex items-start gap-1.5">
                  <Bike className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-on-surface-variant leading-tight">
                    Reparto rápido y calientito (Guadalupe, N.L. y áreas cercanas).
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs flex flex-col gap-2.5 border border-outline-variant/30">
                <div className="flex items-center justify-between border-b border-surface-container-high pb-2">
                  <div className="flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-flame-red" />
                    <span className="text-sm text-charcoal-black font-bold">
                      Recoger en Sucursal
                    </span>
                  </div>
                  <span className="text-xs text-secondary font-bold">
                    Sin costo de envío
                  </span>
                </div>

                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-start gap-2 bg-warm-cream p-2.5 rounded-lg">
                    <MapPin className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-charcoal-black text-[13px]">
                        Sucursal Guadalupe - Pollos Tavos
                      </p>
                      <p className="text-on-surface-variant text-xs">
                        {storeInfo.address}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-on-surface-variant flex items-center gap-1">
                      <Clock className="w-4 h-4 text-secondary" />
                      Horario de recolección:
                    </span>
                    <span className="font-bold text-charcoal-black tabular-nums">
                      {storeInfo.hours}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-on-surface-variant flex items-center gap-1">
                      <Timer className="w-4 h-4 text-flame-red" />
                      Tiempo estimado:
                    </span>
                    <span className="font-bold text-flame-red">
                      Listo en aprox. 20-30 min
                    </span>
                  </div>
                </div>

                <label className="flex flex-col gap-1 pt-1">
                  <span className="text-xs text-on-surface-variant font-semibold">
                    Notas adicionales para recoger (opcional)
                  </span>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Ej. Salsa aparte, sin cebolla"
                    className="w-full px-3 py-2 rounded-lg bg-warm-cream border border-outline-variant/40 text-sm text-charcoal-black outline-none focus:border-roast-amber"
                  />
                </label>

                <div className="bg-secondary-fixed-dim/20 p-2 rounded-lg flex items-start gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-on-surface-variant leading-tight">
                    Solo da tu nombre y muestra tu confirmación de pedido al llegar.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Payment Method Selector */}
          <div className="w-full bg-warm-creamy-surface rounded-xl p-4 border border-outline-variant/25 shadow-[0_2px_10px_rgba(23,17,16,0.06)] flex flex-col gap-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Banknote className="w-5 h-5 text-roast-amber" />
                  <span className="font-headline text-base text-charcoal-black font-bold">
                    Método de Pago
                  </span>
                </div>
                <span className="text-[11px] text-roast-amber font-semibold">
                  Elige cómo pagar
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 bg-surface-container-high p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('cash');
                    setValidationError(null);
                  }}
                  className={`min-h-[42px] py-2 px-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    paymentMethod === 'cash'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>Efectivo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('transfer');
                    setValidationError(null);
                  }}
                  className={`min-h-[42px] py-2 px-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    paymentMethod === 'transfer'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  <span>Transferencia</span>
                </button>
              </div>
            </div>

            {paymentMethod === 'cash' ? (
              <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs flex flex-col gap-3 border border-outline-variant/30">
                <div className="flex items-center justify-between border-b border-surface-container-high pb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-secondary-fixed flex items-center justify-center text-secondary">
                      <Banknote className="w-4 h-4" />
                    </div>
                    <span className="text-sm text-charcoal-black font-bold">
                      ¿Con cuánto vas a pagar?
                    </span>
                  </div>
                  <span className="text-[11px] text-on-surface-variant">Pago en mano</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: `$${suggestedLowChip}`, value: suggestedLowChip },
                    {
                      label: `$${suggestedHighChip.toLocaleString('es-MX')}`,
                      value: suggestedHighChip,
                    },
                    { label: `Exacto ($${total})`, value: total },
                  ].map((chip) => {
                    const isSelected = parsedCash === chip.value;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => {
                          setCashAmount(String(chip.value));
                          setValidationError(null);
                        }}
                        className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold text-center active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-secondary-fixed text-on-secondary-fixed border border-secondary'
                            : 'bg-surface-container-low text-charcoal-black hover:bg-secondary-fixed/40'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                <div className="relative flex items-center">
                  <span className="absolute left-3 text-roast-amber font-bold text-base">
                    $
                  </span>
                  <input
                    ref={cashInputRef}
                    type="text"
                    inputMode="decimal"
                    value={cashAmount}
                    onChange={(e) => {
                      const sanitized = e.target.value.replace(/[^0-9.,]/g, '');
                      setCashAmount(sanitized);
                      setValidationError(null);
                    }}
                    aria-label="Monto en efectivo con el que pagas"
                    className={`w-full pl-8 pr-14 py-2 rounded-lg bg-warm-cream border font-headline text-base text-charcoal-black font-bold outline-none focus:border-roast-amber tabular-nums ${
                      cashInsufficient && validationError
                        ? 'border-flame-red ring-1 ring-flame-red/30'
                        : 'border-outline-variant/40'
                    }`}
                  />
                  <span className="absolute right-3 text-xs text-on-surface-variant font-semibold">
                    MXN
                  </span>
                </div>

                <div className="bg-warm-creamy-surface rounded-lg p-2.5 border border-outline-variant/30 flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-on-surface-variant">Tu pago:</span>
                    <span className="font-bold text-charcoal-black tabular-nums">
                      ${parsedCash.toFixed(2)} MXN
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-on-surface-variant">Total del pedido:</span>
                    <span className="font-semibold text-charcoal-black tabular-nums">
                      ${total.toFixed(2)} MXN
                    </span>
                  </div>
                  <div className="h-[1px] bg-outline-variant/20 my-0.5" />
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-secondary" />
                      <span className="text-[13px] text-charcoal-black font-bold">
                        Tu cambio:
                      </span>
                    </div>
                    {cashInsufficient ? (
                      <span className="text-xs font-bold text-error">
                        Faltan ${(total - parsedCash).toFixed(2)} MXN
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-headline text-sm font-extrabold tabular-nums">
                        ${changeDue.toFixed(2)} MXN
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-secondary-fixed-dim/20 p-2 rounded-lg flex items-start gap-1.5">
                  <PiggyBank className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-on-surface-variant leading-tight">
                    Preparamos tu <strong>cambio exacto</strong> al entregar o cobrar en sucursal.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs flex flex-col gap-2.5 border border-outline-variant/30">
                <div className="flex items-center justify-between border-b border-surface-container-high pb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-secondary-fixed flex items-center justify-center text-secondary">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <span className="text-sm text-charcoal-black font-bold">
                      Datos de Transferencia BBVA
                    </span>
                  </div>
                  <span className="text-[11px] text-roast-amber font-bold">Sin comisión</span>
                </div>

                <div className="flex flex-col gap-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant">Banco:</span>
                    <span className="font-bold text-charcoal-black">
                      {storeInfo.bank.bankName}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant">Beneficiario:</span>
                    <span className="font-semibold text-charcoal-black truncate max-w-[200px]">
                      {storeInfo.bank.beneficiary}
                    </span>
                  </div>
                  <div className="flex justify-between items-center bg-warm-cream p-2 rounded-lg gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] text-on-surface-variant leading-none">
                        Tarjeta de Débito:
                      </span>
                      <span className="font-bold text-charcoal-black tracking-wide text-xs sm:text-[13px] tabular-nums mt-0.5 break-all">
                        {storeInfo.bank.debitCard}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyDebitCard}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-secondary-fixed/50 text-secondary hover:bg-secondary-fixed text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedDebitCard ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-on-surface-variant">Concepto / Referencia:</span>
                    <span className="font-bold text-roast-amber">Tu Nombre o Celular</span>
                  </div>
                </div>

                <div className="bg-secondary-fixed-dim/20 p-2 rounded-lg flex items-start gap-1.5 mt-0.5">
                  <Info className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-on-surface-variant leading-tight">
                    Favor de enviar captura o comprobante por <strong>WhatsApp</strong> al
                    confirmar tu pedido para comenzar a asarlo de inmediato.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-surface-container-lowest/90 p-2.5 rounded-lg border border-outline-variant/30 flex items-start gap-2">
              <CreditCard className="w-4 h-4 text-roast-amber flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-on-surface-variant leading-snug">
                <strong className="text-charcoal-black">Nota:</strong> También contamos con{' '}
                <strong className="text-charcoal-black">pago con tarjeta en sucursal</strong>{' '}
                (crédito y débito) al recoger tu pedido.
              </p>
            </div>
          </div>

          {/* Transparent Bill Summary */}
          <div className="w-full bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/20 shadow-[0_2px_12px_rgba(23,17,16,0.06)] flex flex-col gap-2.5">
            <div className="flex justify-between items-center text-on-surface-variant text-sm">
              <span>Subtotal de productos ({totalItems})</span>
              <span className="font-semibold text-charcoal-black tabular-nums">
                ${subtotal.toFixed(2)} MXN
              </span>
            </div>

            {deliveryType === 'delivery' && (
              <div className="flex justify-between items-center text-on-surface-variant text-sm">
                <span className="flex items-center gap-1.5">
                  <span>Servicio a Domicilio</span>
                  <span className="text-xs text-secondary font-bold">
                    ({storeInfo.deliveryHours})
                  </span>
                </span>
                <span className="font-semibold text-charcoal-black tabular-nums">
                  ${deliveryCost.toFixed(2)} MXN
                </span>
              </div>
            )}

            <div className="h-[1px] w-full bg-surface-container-high my-1" />

            <div className="flex justify-between items-baseline gap-2 pt-0.5">
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-lg text-charcoal-black font-extrabold">
                  Total a Pagar
                </span>
                <span className="text-[11px] text-on-surface-variant font-medium leading-snug">
                  {paymentSubtitle}
                </span>
              </div>
              <span className="font-headline text-2xl text-flame-red font-extrabold tracking-tight tabular-nums whitespace-nowrap">
                ${total.toFixed(2)} MXN
              </span>
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              className="bg-error-container text-on-error-container text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-error/20"
            >
              {validationError}
            </div>
          )}

          {/* Prominent WhatsApp Action Button */}
          <div className="w-full flex flex-col gap-2">
            {openStatus.isOpen ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleWhatsAppClick}
                className="w-full py-4 px-4 rounded-xl text-white flex items-center justify-center gap-3 shadow-[0_6px_20px_rgba(37,211,102,0.35)] hover:brightness-95 active:scale-[0.98] transition-all text-center select-none bg-[#25D366]"
              >
                <svg className="w-6 h-6 fill-current flex-shrink-0" viewBox="0 0 24 24">
                  <path d="M12.031 2C6.496 2 2 6.494 2 12.029c0 1.97.57 3.81 1.554 5.37L2 22l4.75-1.517a9.98 9.98 0 0 0 5.281 1.517c5.535 0 10.031-4.495 10.031-10.029C22.062 6.494 17.566 2 12.031 2zm5.795 14.184c-.244.686-1.42 1.258-1.954 1.334-.51.072-1.157.103-3.66-1.025-2.73-1.229-4.48-4.004-4.618-4.187-.137-.184-1.107-1.474-1.107-2.812 0-1.338.702-1.996.95-2.256.248-.26.542-.325.723-.325.18 0 .363.003.522.011.169.008.396-.064.62.473.227.538.774 1.884.843 2.022.068.138.114.3.023.483-.092.183-.138.298-.275.459-.138.161-.29.359-.414.483-.138.137-.282.287-.121.563.161.276.716 1.18 1.54 1.912 1.06 1.07 1.954 1.4 2.23 1.538.276.138.437.115.6-.069.16-.184.69-1.002.873-1.347.184-.345.368-.288.621-.195.253.092 1.61.76 1.885.898.276.138.46.207.529.322.069.115.069.667-.175 1.353z" />
                </svg>
                <div className="flex flex-col items-center leading-tight">
                  <span className="font-headline text-[17px] font-bold tabular-nums">
                    Pedir por WhatsApp (${total.toFixed(2)})
                  </span>
                  <span className="text-[11px] opacity-95 font-medium">
                    {deliveryType === 'delivery' ? 'A Domicilio' : 'En Sucursal'} ·{' '}
                    {paymentMethod === 'cash' ? 'Pago en Efectivo' : 'Transferencia BBVA'}
                  </span>
                </div>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-4 px-4 rounded-xl bg-surface-container-high text-on-surface-variant flex items-center justify-center gap-3 text-center select-none opacity-75 cursor-not-allowed border border-outline-variant/40"
              >
                <Clock className="w-5 h-5 text-flame-red flex-shrink-0" />
                <div className="flex flex-col items-center leading-tight">
                  <span className="font-headline text-[16px] font-bold text-charcoal-black">
                    Cerrado
                  </span>
                  <span className="text-[11px] font-semibold">
                    Disponible de {storeInfo.hours}
                  </span>
                </div>
              </button>
            )}

            {orderSubmitted && openStatus.isOpen && (
              <div
                role="status"
                className="w-full rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-xs text-emerald-950 flex flex-col gap-2"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 flex-shrink-0 mt-0.5" />
                  <p className="font-semibold leading-snug">
                    ¡Listo! Tu pedido se preparó para WhatsApp. Si no se abrió automáticamente (por ejemplo dentro de Facebook o Instagram), tócalo aquí:
                  </p>
                </div>
                <a
                  href={whatsappUrl}
                  onClick={() => logOrderToBackend()}
                  className="w-full py-2.5 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold text-center transition-colors"
                >
                  Abrir WhatsApp en esta misma pestaña
                </a>
              </div>
            )}

            {copyError && (
              <div
                role="alert"
                className="w-full rounded-lg bg-error-container/70 border border-error/25 px-3 py-2 text-[11px] font-semibold text-on-error-container"
              >
                {copyError}
              </div>
            )}

            <button
              type="button"
              onClick={handleCopyOrderSummary}
              className="w-full py-2.5 px-4 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs font-bold text-charcoal-black hover:bg-warm-creamy-surface flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedOrder ? (
                <>
                  <Check className="w-4 h-4 text-secondary" />
                  <span>¡Resumen de pedido copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-on-surface-variant" />
                  <span>Copiar detalle del pedido</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-center px-2 pt-0.5">
              <Zap className="w-4 h-4 text-roast-amber flex-shrink-0" />
              <p className="text-xs text-on-surface-variant leading-tight">
                Se abrirá tu WhatsApp con el detalle listo para enviar al{' '}
                <strong className="tabular-nums">{storeInfo.phoneDisplay}</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

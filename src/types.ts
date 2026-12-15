export type TabId = 'inicio' | 'menu-catalogo' | 'mi-pedido';

export type CategoryId = 'all' | 'promociones' | 'menu' | 'paquetes' | 'complementos';

export type DeliveryType = 'delivery' | 'pickup';

export type PaymentMethod = 'cash' | 'transfer';

export interface ProductItem {
  id: string;
  name: string;
  shortDesc: string;
  price: number;
  image: string;
  badge?: string;
  category: Exclude<CategoryId, 'all'>;
}

export interface MenuVariant {
  id: string;
  name: string;
  subtitle: string;
  price: number;
}

export interface ExtraSideRow {
  id: string;
  emoji: string;
  name: string;
  subtitle: string;
  price: number;
}

export interface InicioSpecialty {
  id: string;
  name: string;
  badge: string;
  badgeIcon: 'flame' | 'thumbsUp' | 'grill';
  badgeTone: 'amber' | 'red' | 'secondary';
  tag: string;
  tagTone: 'amber' | 'secondary' | 'tertiary';
  price: number;
  servingsNote: string;
  description: string;
  shortDesc: string;
  image: string;
}

export interface StoreInfo {
  name: string;
  since: string;
  location: string;
  address: string;
  phoneDisplay: string;
  phoneHref: string;
  whatsappNumber: string;
  hours: string;
  hoursShort: string;
  statusLabel: string;
  deliveryHours: string;
  deliveryFee: number;
  promoNotice: string;
  logoUrl: string;
  mascotUrl: string;
  grillHeroUrl: string;
  bank: {
    bankName: string;
    beneficiary: string;
    clabeDisplay: string;
    clabeCopy: string;
    debitCard: string;
  };
}

export interface MaintenanceStatus {
  enabled: boolean;
  message: string;
  updatedAt?: string;
}

export interface DynamicCatalogData {
  storeInfo: StoreInfo;
  inicioSpecialties: InicioSpecialty[];
  promoItems: ProductItem[];
  polloVariants: MenuVariant[];
  carneVariants: MenuVariant[];
  paqueteItems: ProductItem[];
  salchichaVariants: MenuVariant[];
  salchichaPrepVariants: MenuVariant[];
  complementoCards: ProductItem[];
  extraSideRows: ExtraSideRow[];
  menuHeroImages: {
    pollos: string;
    carne: string;
    salchichas: string;
    salchichasPreparadas: string;
  };
  maintenance?: MaintenanceStatus;
  source: 'default' | 'sheets';
  spreadsheetId?: string | null;
  spreadsheetUrl?: string | null;
  lastSyncedAt?: string;
}

export interface CartItem {
  id: string;
  name: string;
  description: string;
  price: number;
  qty: number;
  image: string;
  badge?: string;
}

export interface DeliveryFormState {
  customerName: string;
  address: string;
  references: string;
  phone: string;
  notes: string;
}

export interface OrderLogRecord {
  id: string;
  nombre: string;
  direccion: string;
  pedido: string;
  total: number;
  deliveryType: DeliveryType;
  createdAt: string;
  syncedToSheet: boolean;
}

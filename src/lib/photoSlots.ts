import type { DynamicCatalogData } from '../types.ts';

export type PhotoSection =
  | 'inicio'
  | 'promociones'
  | 'menu'
  | 'paquetes'
  | 'complementos';

export interface PhotoSlotDescriptor {
  slotKey: string;
  section: PhotoSection;
  label: string;
  subtitle: string;
  currentUrl: string;
  isCustom: boolean;
}

export function sanitizePhotoSlotKey(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return cleaned || 'photo';
}

export function buildPhotoSlotsFromCatalog(
  catalog: DynamicCatalogData,
  customSlotKeys: Set<string> = new Set()
): PhotoSlotDescriptor[] {
  const slots: PhotoSlotDescriptor[] = [
    {
      slotKey: 'hero_grill',
      section: 'inicio',
      label: 'Portada Principal (Parrilla)',
      subtitle: 'Banner grande en Inicio',
      currentUrl: catalog.storeInfo.grillHeroUrl,
      isCustom: customSlotKeys.has('hero_grill'),
    },
    {
      slotKey: 'mascot',
      section: 'inicio',
      label: 'Mascota Pollos Tavos',
      subtitle: 'Tarjeta ¡Ricos y Sabrosos! en Inicio',
      currentUrl: catalog.storeInfo.mascotUrl,
      isCustom: customSlotKeys.has('mascot'),
    },
    {
      slotKey: 'logo',
      section: 'inicio',
      label: 'Logo del Encabezado',
      subtitle: 'Logo circular en la barra superior',
      currentUrl: catalog.storeInfo.logoUrl,
      isCustom: customSlotKeys.has('logo'),
    },
    ...catalog.promoItems.map((item) => {
      const slotKey = sanitizePhotoSlotKey(item.id);
      return {
        slotKey,
        section: 'promociones' as const,
        label: item.name,
        subtitle: item.badge || 'Promoción especial',
        currentUrl: item.image,
        isCustom: customSlotKeys.has(slotKey),
      };
    }),
    {
      slotKey: 'menu_pollos',
      section: 'menu',
      label: 'Pollos Asados',
      subtitle: 'Portada de Pollos Asados en Menú e Inicio',
      currentUrl: catalog.menuHeroImages.pollos,
      isCustom: customSlotKeys.has('menu_pollos'),
    },
    {
      slotKey: 'menu_carne',
      section: 'menu',
      label: 'Carne Asada Tavos',
      subtitle: 'Portada de Carne Asada en Menú e Inicio',
      currentUrl: catalog.menuHeroImages.carne,
      isCustom: customSlotKeys.has('menu_carne'),
    },
    ...catalog.paqueteItems.map((item) => {
      const slotKey = sanitizePhotoSlotKey(item.id);
      return {
        slotKey,
        section: 'paquetes' as const,
        label: item.name,
        subtitle: item.badge || 'Paquete completo',
        currentUrl: item.image,
        isCustom: customSlotKeys.has(slotKey),
      };
    }),
    {
      slotKey: 'menu_salchichas',
      section: 'complementos',
      label: 'Salchichas',
      subtitle: 'Foto de tarjeta Salchichas',
      currentUrl: catalog.menuHeroImages.salchichas,
      isCustom: customSlotKeys.has('menu_salchichas'),
    },
    {
      slotKey: 'menu_salchichas_prep',
      section: 'complementos',
      label: 'Salchichas Preparadas',
      subtitle: 'Foto de tarjeta Salchichas Preparadas',
      currentUrl: catalog.menuHeroImages.salchichasPreparadas,
      isCustom: customSlotKeys.has('menu_salchichas_prep'),
    },
    ...catalog.complementoCards.map((item) => {
      const slotKey = sanitizePhotoSlotKey(item.id);
      return {
        slotKey,
        section: 'complementos' as const,
        label: item.name,
        subtitle: item.shortDesc || 'Complemento',
        currentUrl: item.image,
        isCustom: customSlotKeys.has(slotKey),
      };
    }),
  ];

  return slots;
}

export function applyPhotoOverridesToCatalog(
  catalog: DynamicCatalogData,
  photoUrlBySlot: Record<string, string>
): DynamicCatalogData {
  if (!photoUrlBySlot || Object.keys(photoUrlBySlot).length === 0) {
    return catalog;
  }

  const nextMenuHeroImages = {
    ...catalog.menuHeroImages,
    pollos: photoUrlBySlot.menu_pollos || catalog.menuHeroImages.pollos,
    carne: photoUrlBySlot.menu_carne || catalog.menuHeroImages.carne,
    salchichas: photoUrlBySlot.menu_salchichas || catalog.menuHeroImages.salchichas,
    salchichasPreparadas:
      photoUrlBySlot.menu_salchichas_prep ||
      catalog.menuHeroImages.salchichasPreparadas,
  };

  const nextPaqueteItems = catalog.paqueteItems.map((item) => {
    const key = sanitizePhotoSlotKey(item.id);
    return photoUrlBySlot[key] ? { ...item, image: photoUrlBySlot[key] } : item;
  });

  const syncedLlenes = nextPaqueteItems.find((p) => p.id === 'paquete-llenes');

  return {
    ...catalog,
    storeInfo: {
      ...catalog.storeInfo,
      grillHeroUrl: photoUrlBySlot.hero_grill || catalog.storeInfo.grillHeroUrl,
      mascotUrl: photoUrlBySlot.mascot || catalog.storeInfo.mascotUrl,
      logoUrl: photoUrlBySlot.logo || catalog.storeInfo.logoUrl,
    },
    menuHeroImages: nextMenuHeroImages,
    promoItems: catalog.promoItems.map((item) => {
      const key = sanitizePhotoSlotKey(item.id);
      return photoUrlBySlot[key] ? { ...item, image: photoUrlBySlot[key] } : item;
    }),
    paqueteItems: nextPaqueteItems,
    complementoCards: catalog.complementoCards.map((item) => {
      const key = sanitizePhotoSlotKey(item.id);
      return photoUrlBySlot[key] ? { ...item, image: photoUrlBySlot[key] } : item;
    }),
    inicioSpecialties: catalog.inicioSpecialties.map((spec) => {
      if (spec.id === 'paquete-llenes' && syncedLlenes) {
        return { ...spec, image: syncedLlenes.image };
      }
      if (spec.id === 'pollo-1' && nextMenuHeroImages.pollos) {
        return { ...spec, image: nextMenuHeroImages.pollos };
      }
      if (spec.id === 'carne-1kg' && nextMenuHeroImages.carne) {
        return { ...spec, image: nextMenuHeroImages.carne };
      }
      return spec;
    }),
  };
}

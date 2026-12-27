import type {
  CartItem,
  DynamicCatalogData,
  ExtraSideRow,
  InicioSpecialty,
  MenuVariant,
  ProductItem,
  StoreInfo,
} from '../types.ts';

export const BRAND_INFO: StoreInfo = {
  name: 'Pollos Tavos',
  since: 'Desde 2001',
  location: 'Guadalupe, N.L.',
  address:
    'Hacienda La Palma 101A, Col. Rincón de la Hacienda, C.P. 67168, Guadalupe, Nuevo León, México',
  routeOrigin: '',
  phoneDisplay: '81.1273.5442',
  phoneHref: 'tel:8112735442',
  whatsappNumber: '528112735442',
  hours: '11:00 AM - 7:00 PM',
  hoursShort: '11am - 7pm',
  statusLabel: 'Abierto hoy',
  deliveryHours: '12-6pm',
  deliveryFee: 30,
  promoNotice:
    'Cebolla Asada, Tortillas calientes, Salsas (roja y verde), Chiles toreados y Limones frescos.',
  logoUrl:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDSXRfpO6H0VFU-p2ILlo2fFbH6bZj6xTN_WxhEcW3rVVwJD2V-u6_2QzQOr0RbjLKgifiEL-aAMxs1H3ogwmP-bch7yrbwQ44ViXl50_34OKgh1OVqwQAirgoRmUrvXs4aTTo8F6wjzeQSGrfOuNCmCTmoeh7GVsQacmYOwRKgtxKtJQWjRr2l6MLNXA6aH4PtpJcwqrBzCp3MxPCXJNWOvV7GMTID-eqmlTyKFRlsFAIVpc2oGZwi',
  mascotUrl:
    '/assets/aistudio/Gemini_Generated_Image_qp9t5mqp9t5mqp9t_a58b5031.png',
  grillHeroUrl:
    '/assets/aistudio/image_8c586fc5.png',
  bank: {
    bankName: 'BBVA México',
    beneficiary: 'NANCY RODRIGUEZ',
    debitCard: '4152-3137-7636-4239',
  },
};

export const INICIO_SPECIALTIES: InicioSpecialty[] = [
  {
    id: 'paquete-llenes',
    name: 'Paquete Llenes',
    badge: 'Paquete Estrella',
    badgeIcon: 'flame',
    badgeTone: 'amber',
    tag: 'Familiar (4-5 pers.)',
    tagTone: 'amber',
    price: 535,
    servingsNote: 'Listo para compartir',
    description:
      '1 Pollo asado completo, 1kg de carne asada jugosa, 3 salchichas polacas, 2 salchichas preparadas, cebollita asada, chiles toreados, totopos crujientes y nuestras 2 salsas de la casa.',
    shortDesc: 'Pollo al carbón, 1kg carne, salchichas, cebollitas y totopos',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBhJWgrtRtM1IFup3bt3XWARi34353g4j_yUcge9uShIxXsCquzKBzz8NUnsXQyvSMcZeBF04H5rLBPT028IAEkhJwUvoK8yaQYvJTM94luWlhxlYItlc1pbbJZ125Dvy3jtzhMH5w9ItEPnZHxhocsgQWqEbcKx0dCCuwrdPjdFypLmB_eayrQ4oRI82YYkWdiyqj89MXrEN1527_VZtyas7fwAOXq2JIrwJ14fyfxRAdDUmPQt7hk',
  },
  {
    id: 'pollo-1',
    name: 'Pollo Tavos',
    badge: 'El Tradicional',
    badgeIcon: 'thumbsUp',
    badgeTone: 'red',
    tag: 'Receta Clásica',
    tagTone: 'secondary',
    price: 185,
    servingsNote: '2-3 personas',
    description:
      '1 Pollo completo asado al carbón vivo con marinado Tavos, tortillas de maíz recién calientitas y limones con salsas roja y verde.',
    shortDesc: '1 Pollo completo asado al carbón con tortillas y salsas',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAR3z2tv6GVD_o-BsO8pW0IxvZ2FSivWPz3_-0o1L6fTslytCK4CWxOKl1YWz7mN7crzG1ZEKDkcd_6c16moBWmb1pNviDYgbD0RYsb4xX5GJJOXnNFWQrZym4fv3j_y7eRBOfr3Sffuul2Ee-l3B1HlQLHIqaCzkgDxftBdCbS8eVD9HZmTARWFLdZeSzWHaSEQbsmVpksyZcQgiqKN6WEKTyTixIFTuXX4tZg6Vu4Dp13oBPRPhlo',
  },
  {
    id: 'carne-1kg',
    name: 'Carne Asada',
    badge: 'Carne Asada Tavos',
    badgeIcon: 'grill',
    badgeTone: 'secondary',
    tag: 'Al Carbón',
    tagTone: 'tertiary',
    price: 310,
    servingsNote: 'Porción generosa',
    description:
      'Corte jugoso asado a la parrilla, salchicha asada, chiles toreados, tortillas y salsas artesanales preparadas al día.',
    shortDesc: '1 kg de carne asada al carbón con tortillas y salsas',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAARD-VDn7OnF4P_BNfmiiSN2vp1S03rwLGsrhy91pnI6z8N2_GSEWFeTZY1n1XiyMb0Q7niCpbWrVlu_1KGljWhaXfAnORhMSLHbdts1jMtFWVFFUi6y_h93mCBdQkwSllS4oYVQqXmYoulAfgrTKInjXBoaZ7np9zqvfOoCuH6LaflbOrFEQ6O9J5prZUKjwdeZOtTSyTd1TJwMPfNMFmutC-psudGn2-FCfSwpLwFw9L3_KZiTnT',
  },
];

export const PROMO_ITEMS: ProductItem[] = [
  {
    id: 'promo-pollo-y-medio',
    name: '1 Pollo y Medio',
    shortDesc: 'Pollo y medio asado al carbón con todas sus guarniciones completas.',
    price: 230,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuC32xxEhcPKUYOFTcu1akjw8QCs4l-kU1w3ezWClEBTGtrFPk03aPhYrX_rGYRXUqV-FXSCHxWFqJJog3miiLH6EoqBFcAZZq53iidng9jwAddV_TKcVaZ5W7Q1MkvOPLhvFp41fumWBAs9WcRQzdRru6o0zkqv5EbyL9D9EB5YuepyAGRTiX2W2yOh-Wa8cB8vQMUWtfenF4kGB14Pt_e0E8iISr1YkfivLzwxmjs9yzEFwcxdf0m2',
    badge: 'Miércoles de Pollo',
    category: 'promociones',
  },
  {
    id: 'promo-combo-coca',
    name: 'Combo Pollo + Coca-Cola 1.75 L',
    shortDesc: '1 pollo dorado al carbón + refresco Coca-Cola bien frío de 1.75 Lts y guarniciones.',
    price: 225,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAgMmFgxWMG_BTwr1S9UtZlaRIgFkbDAnBejiGE9bjhYRFYOr90JyzouFTuWLhDiGg5tvE9sbbKDN6qpa0a9t2k-Cs_J3qC-XbrZaMSVs5vwc99fmm_J2FqnU1jx2h-0E_jx4y9vl2YbP_O9lShyz-SATQb5zBZGiTdwkQk16HhbNndUW_pZDNjMlvOc1zjmRYmY_nK2E7R0K7dOYnpBdfO367GGtMMdz0ijn1natQjc2cpEij-dldg',
    badge: 'Combo Pollo',
    category: 'promociones',
  },
  {
    id: 'promo-frijoles-charros',
    name: 'Frijoles Charros (1/2 L)',
    shortDesc:
      'Frijoles charros norteños recién preparados con tocino, salchicha y sazón de la casa (Sábados y Domingos).',
    price: 65,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAgndRQrBxPrftB-i_7Dy04YNzznY0SzjJHmVSys20SkdzdfxqkFq_xbonRtceBg4FC0DTzQan_17uVxd16pr0cfamm0qLhZjjDzfJZYkWvAs7uOEfity7_LK8tmlf3Jj-ucKksUVwQT9i4nyHCmA910190Bo8DqezvD73c0z8yfzpChsQdTATWuB1uVcRIjKYZeD41cP6-PpqYcXv2gRCYBQ2GCe0BTH_gI44l-00',
    badge: 'Fin de Semana',
    category: 'promociones',
  },
];

export const POLLO_VARIANTS: MenuVariant[] = [
  {
    id: 'pollo-1',
    name: '1 Pollo Entero',
    subtitle: 'Ideal para 3 a 4 personas',
    price: 185,
  },
  {
    id: 'pollo-medio',
    name: '1/2 Pollo',
    subtitle: 'Porción individual o 2 personas',
    price: 100,
  },
  {
    id: 'pollo-uno-medio',
    name: '1 1/2 Pollos',
    subtitle: 'Familiar para 4 a 6 personas',
    price: 250,
  },
  {
    id: 'pollo-2',
    name: '2 Pollos Enteros',
    subtitle: 'Banquete para 6 a 8 personas',
    price: 340,
  },
];

export const CARNE_VARIANTS: MenuVariant[] = [
  {
    id: 'carne-medio',
    name: '1/2 kg de Carne',
    subtitle: 'Ideal para 1 a 2 personas',
    price: 165,
  },
  {
    id: 'carne-1kg',
    name: '1 kg de Carne',
    subtitle: 'Rinde para 3 a 4 personas',
    price: 310,
  },
];

export const MENU_HERO_IMAGES = {
  pollos:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBJvbsRqRMx0FQD-dmXkHi7H6D1R0SOphrpuupNfFVB878u8TMeGwcgfJMDxWbOAZ8tKXc5IbjTRjfHjsM75goYRnLIgxSxNPscbAEUToIttwaQVrLvVU9Agoo7eKUInDg_to2Pp7FfS9AAkpkRosoTcPC2FpFwx_bC1_WGcVGTw_AvboaP-nwuH6itSG2b43R7LY_MeGq-FLpzCzpxxKr4ZIy8qpb95HegyrILqSim_tqarHfKxUHY',
  carne:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuB_pM97Zz1akf0q-Ytq_yRj9p3Ri4g3ovbAaM2HU4joH0N7p1C7mVVGmbLjmCD2efRgNEAYX1tWzZRXu3Ie_yo46jRUxy9CC2C_kpHMhdy-odEuQQduWbN1Hmj9kLD5bLyRAcOHxd-GGFrmczXV3XyPkYfoWSovwYy_tO8vEkGYXpfMjM7CC8Ir56Jdk6Vh4vGhhvlBmGb04-GkjTuuCSAwC-Sm_oIzKjhXI_gGeFMOLQ7ZRDa1a-UL',
  salchichas:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuAq0FISaHzFPCpnmHbEMt823oOKBXUw3VOEXWvuYi9dEIUj9-zX08-KzC9g-4swFIB5uNugzNMChobBeV8x53tF2ALHOXim-CTxXLn_tmmFlcpU7KF2aKYuCi1f5wsCc5N8hOZYtpiJYTyMfvO-619D5UzcP3yLs91km3LDMqKWNkfnELq2muSazrHwgukJXP-OQPtEnPZoUiOh8LrglntZT89dlQ2FYsqxrSb81fl8K90dCy_LkLxm',
  salchichasPreparadas:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDD-bHjENfyo1egNtLvvRjnybfCmMRK0OdD3btOr4cSVmeZyIcDKqcNKqxPI3AH5QvAKF7R-0ZP0Ak68v-XFER6qg3u4FSzuwOLMoQ1jCqZCMVFKz6cDg7r9d1DOZnN40JFcmY5lJdbLod8tiD-mjMVhbhUxfQNJM1pv8ToXNdkIKwlmxAHRcV3xqFsHlzQnJO4BvDXq0Wc8iNDDbcy80RG43doRbq2BSiLvqmpQU8lT_GxN1HYjb9O',
};

export const PAQUETE_ITEMS: ProductItem[] = [
  {
    id: 'paquete-llenes',
    name: 'Paquete Llenes',
    shortDesc: '1 pollo, 1 kg de carne, 3 salchichas, 2 salchichas preparadas y 1 totopos.',
    price: 535,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAmmArF0SMsi1cJjmre2Nx6-TaD4ZHOJvgT6CzgKRiZLdNfL_PJ0OYkFQlcMgfaY3ThJ_hnufRmtrMLe1nqs2lqM0tMMHr-IR5T4pNdLJBJ3thxaaKjNQBYC0Ju22fRRd-jYq2fBmH1wUNziBH5q0KGuUkAxKrXDPGLofYd9-opws6ZvvGwdJAbC97uIvmq0NYpam806c-pnrAIAKDXks-D6_tqfmC4APMrdU7NPaXbStmwsI1ST9Hy',
    badge: 'El Favorito',
    category: 'paquetes',
  },
  {
    id: 'paquete-individual',
    name: 'Paquete Individual',
    shortDesc: '1/2 pollo y 3 salchichas con complementos.',
    price: 130,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBylgO-1lo_CWw2GGR9bQx2NY8VDMun4_Qo74z8tQzawAelQkXvgShBwjC6Hu8x0IF4gKomnoGmVprxPHVXnwlfPCgMjR6QSfNpg7Iejmo2P47JVfLJBRgtE36ljdYm99-cIwuyFMaYdxVkywuW_N-46SEdboZ9ZB_RjIC4b9n-iL8oU2tXugWQUTSzsX1X_Sf-hJkKA2kki2OIVlpIBoamUtlHvtv54lOhmfAmJV54BC58wA_oybyb',
    badge: 'Paquete',
    category: 'paquetes',
  },
  {
    id: 'paquete-compartas',
    name: 'Paquete Compartas',
    shortDesc: '1 pollo, 1/2 kg de carne y 2 salchichas asadas.',
    price: 340,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCb53-6aeWaJf0vhUhLeNID7J1Ci63E8TdsxMTuVn6xvTjcXjpD4GxrOw8gbsmtgMq4tyJFDAreLDbGqPI3CZ3_lXH7DA2_QbKMmcORz2IYRV_n79kJENrEP3YRN5bdlrThmkRmaUXxluhFd4kN3Sfst7blMYiTbx-V59__s5fCPJScAE2kzQPK9nFSPLML2RYjAoaK7hR55Y2Tg5M03su7XlOQDNSy3qmpoHiFovqkjRlzNLWloN1Q',
    badge: 'Familiar',
    category: 'paquetes',
  },
  {
    id: 'paquete-alcance',
    name: 'Paquete Alcance',
    shortDesc: '1 pollo, 3 salchichas, 1 salchicha preparada y 1 totopos.',
    price: 245,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuB9oxIGy58sRqm7cTvM2TLuVt3JiyHZ3IvaqMfGSFxr7KJcJd49v5lHuUR342uXaVF3vzqMcDXPH8OHGBZFf4U4Bf47BxnmuSOwN8a2_zcqbihXgeAe8u02pOF8g-9BrcE5rXIY61utDLcCbGRAQkxVi1AZM_cEtPTRXP1Ndya2810AS-FbMHolFGS1xWVzYoHyD5uy57h_lzt9c-nuW3l2aZv-FvV7hGGEoW9pMNKIxMtye1SRK5YX',
    badge: 'Económico',
    category: 'paquetes',
  },
];

export const SALCHICHA_VARIANTS: MenuVariant[] = [
  { id: 'salchicha-1', name: '1 salchicha', subtitle: 'Individual', price: 15 },
  { id: 'salchicha-3', name: '3 salchichas', subtitle: 'Orden completa', price: 35 },
];

export const SALCHICHA_PREP_VARIANTS: MenuVariant[] = [
  { id: 'salchicha-prep-1', name: '1 salchicha preparada', subtitle: 'Con tocino y queso', price: 25 },
  { id: 'salchicha-prep-3', name: '3 salchichas preparadas', subtitle: 'Trío con tocino y queso', price: 65 },
];

export const COMPLEMENTO_CARDS: ProductItem[] = [
  {
    id: 'totopos',
    name: 'Totopos',
    shortDesc: 'Bolsa de totopos dorados.',
    price: 25,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCq4D73NelkPwqZQYSUqVrGWDiFyKPSeF1KzJliZZwD9uyO-o_l0D_FGiyKcFih6tIg7_YDmFG4KCeOrKwWJ3A89qUEw1pPmjLXNRUNmHOCzDOVDLJ5S-UyzWgFmTi_9Vrp4arOg6f_QqibLWcBOOGfwNT7YnGYWnGBMHtDCX4KAhcdpCwQNR-FRMwIwLvwTxUSAyJkr8up-DI3G3Y19U-viMkH1UjWrV9OEerbk_XXvWFfbzssdelj',
    category: 'complementos',
  },
  {
    id: 'coca-cola-175',
    name: '1 Coca-Cola 1.75L',
    shortDesc: 'Refresco bien frío.',
    price: 35,
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuA-WAvijBHCTJh1yJq0OazoKwJoiAPkMnC4Yrc33QcMSUolE1wZ1BiiLtenuYtfIpV7V3R6PuuPF81hWBrzHETjcb3drbtF_RItnEnNXnyvqMpn-0hmXx1uRosSxgRzgw_w5JTBCS8ILg-iSSvxJ7eGgMZQgC0Htqc5JTZ0j7XvNxuSUX9-jjPla6iKyVEy70X2924vxA-jC7W7IjJ_ff0WFD-KNBEqqF8UL9GjcpE',
    category: 'complementos',
  },
];

export const EXTRA_SIDE_ROWS: ExtraSideRow[] = [
  {
    id: 'chile-prep-1',
    emoji: '🌶️',
    name: '1 chile preparado',
    subtitle: 'Toreado y sazonado',
    price: 25,
  },
  {
    id: 'chile-prep-3',
    emoji: '🌶️',
    name: '3 chiles preparados',
    subtitle: 'Orden de 3',
    price: 60,
  },
  {
    id: 'cebolla',
    emoji: '🧅',
    name: 'Cebolla',
    subtitle: 'Caramelizada al asador',
    price: 10,
  },
  {
    id: 'chile-toreado',
    emoji: '🌶️',
    name: 'Chile toreado',
    subtitle: 'Pieza individual',
    price: 5,
  },
];

export const DEFAULT_CATALOG_DATA: DynamicCatalogData = {
  storeInfo: BRAND_INFO,
  inicioSpecialties: INICIO_SPECIALTIES,
  promoItems: PROMO_ITEMS,
  polloVariants: POLLO_VARIANTS,
  carneVariants: CARNE_VARIANTS,
  paqueteItems: PAQUETE_ITEMS,
  salchichaVariants: SALCHICHA_VARIANTS,
  salchichaPrepVariants: SALCHICHA_PREP_VARIANTS,
  complementoCards: COMPLEMENTO_CARDS,
  extraSideRows: EXTRA_SIDE_ROWS,
  menuHeroImages: MENU_HERO_IMAGES,
  source: 'default',
  spreadsheetId: null,
  spreadsheetUrl: null,
};

export const INITIAL_CART_ITEMS: CartItem[] = [
  {
    id: 'paquete-llenes',
    name: 'Paquete Que Te Llenes',
    description: 'Pollo al carbón, carne asada, salchichas, cebollitas y totopos',
    price: 535,
    qty: 1,
    badge: 'Familiar',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCzljv-Gu5OJm6tRZDFCL4engeDr0inikq8eboe43DDKocQigvXDJUeqi7zIUqSeyhmhwovZUT5mNWHbPBZFGWc4MLPUToC5F32ZBYmQJr5SCP_r3KSEua9NcJohCHuVudNw2iMGIN6wVkMyGPX4dK9PNqM_4DUyjM8kIG0P90nRkZdYj4MzcNzs2TUYZVR9gcdUrhDmGcSxOS9PV_-lk2yNg9ajNhcRpYc-o62BV_DBARd2S9pW_f-',
  },
  {
    id: 'salchicha-prep-3',
    name: 'Salchichas Preparadas',
    description: 'Envueltas en tocino dorado con cebollitas y queso',
    price: 65,
    qty: 1,
    badge: '3 Pzas',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDFaNLqdhZr17UJV5tac-BlJvsLBZTvdj-km_ragIgE7EXJEQUH2tipqXBWnTmgydfjg4QNbsUT7hNSOwYHT3GKO-qMxfBQ8CIaVuDlWxoWpslwQIP7bsjb7e_Y2UzGIYagIzVY8zVVPVXyGI_fxdZHuI7MzILgmK415h97BszKP0Wa1M3pKddxhQF-EENoi60V5Efz52RCySpYtpLpfrz4cKOQAYgj_WQIAM_XwlZ9Bs9RPmRGf4Ye',
  },
  {
    id: 'totopos',
    name: 'Totopos',
    description: 'Porción crujiente con salsa verde y roja',
    price: 25,
    qty: 1,
    badge: '2 Salsas',
    image:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuD0Quk-cXQ4-YJQ_nzpf_SgWtAdJS34RyED_p17OZw_kEmyhqrbyVypOTptK1S38wzXpGBa0IB38MkkGT_v2m5XtRqLi_G7cTZ743VRbieqCoy6uTRaq_LWKS6c1iCf-OBj9WuJZg3QPfl-xJGrWn45k8O-wEitRFSiZSCw_EcR6DcRyncXhzJtlzi8Nppk4Zf0A999MQTnfDkVIoIc9QAfWf78Fit14hUJ4ksZVz8uDrnbZydTXF-N',
  },
];

// Helpers to build Google Sheet rows & parse Google Sheet rows back into DynamicCatalogData

export function buildSheetSeedData(catalog: DynamicCatalogData) {
  const promocionesRows: (string | number)[][] = [
    ['ID', 'Nombre', 'Etiqueta', 'Descripcion', 'Precio', 'Imagen_URL', 'Disponible'],
    ...catalog.promoItems.map((p) => [
      p.id,
      p.name,
      p.badge || 'Promoción',
      p.shortDesc,
      p.price,
      p.image,
      'SI',
    ]),
  ];

  const paquetesRows: (string | number)[][] = [
    ['ID', 'Nombre', 'Etiqueta', 'Descripcion', 'Precio', 'Imagen_URL', 'Disponible'],
    ...catalog.paqueteItems.map((p) => [
      p.id,
      p.name,
      p.badge || 'Paquete',
      p.shortDesc,
      p.price,
      p.image,
      'SI',
    ]),
  ];

  const menuRows: (string | number)[][] = [
    ['ID', 'Grupo', 'Nombre', 'Subtitulo', 'Precio', 'Imagen_URL', 'Disponible'],
    ...catalog.polloVariants.map((v) => [
      v.id,
      'Pollos Asados',
      v.name,
      v.subtitle,
      v.price,
      catalog.menuHeroImages.pollos,
      'SI',
    ]),
    ...catalog.carneVariants.map((v) => [
      v.id,
      'Carne Asada Tavos',
      v.name,
      v.subtitle,
      v.price,
      catalog.menuHeroImages.carne,
      'SI',
    ]),
  ];

  const complementosRows: (string | number)[][] = [
    ['ID', 'Tipo', 'Nombre', 'Subtitulo', 'Precio', 'Imagen_URL', 'Disponible'],
    ...catalog.salchichaVariants.map((v) => [
      v.id,
      'Salchichas',
      v.name,
      v.subtitle,
      v.price,
      catalog.menuHeroImages.salchichas,
      'SI',
    ]),
    ...catalog.salchichaPrepVariants.map((v) => [
      v.id,
      'Salchichas Preparadas',
      v.name,
      v.subtitle,
      v.price,
      catalog.menuHeroImages.salchichasPreparadas,
      'SI',
    ]),
    ...catalog.complementoCards.map((c) => [
      c.id,
      'Tarjeta',
      c.name,
      c.shortDesc,
      c.price,
      c.image,
      'SI',
    ]),
    ...catalog.extraSideRows.map((r) => [
      r.id,
      'Extra',
      `${r.emoji} ${r.name}`.trim(),
      r.subtitle,
      r.price,
      catalog.menuHeroImages.carne,
      'SI',
    ]),
  ];

  const horarioRows: (string | number)[][] = [
    ['Campo', 'Valor', 'Notas'],
    ['Horario General', catalog.storeInfo.hours, 'Horario de atención y recolección'],
    ['Horario Corto', catalog.storeInfo.hoursShort, 'Texto corto en tarjeta de inicio'],
    ['Estado Actual', catalog.storeInfo.statusLabel, 'Ej. Abierto hoy, Cerrado por hoy'],
    ['Horario Domicilio', catalog.storeInfo.deliveryHours, 'Horario de reparto a domicilio'],
    ['Costo Envio', catalog.storeInfo.deliveryFee, 'Costo de envío a domicilio en MXN'],
    ['Direccion', catalog.storeInfo.address, 'Dirección de la sucursal'],
    [
      'Coordenadas Mapa',
      catalog.storeInfo.routeOrigin || '',
      'Opcional: lat,lng exactos desde Google Maps para el origen de la ruta',
    ],
    ['Telefono', catalog.storeInfo.phoneDisplay, 'Teléfono y WhatsApp de pedidos'],
    ['Aviso Promociones', catalog.storeInfo.promoNotice, 'Guarniciones incluidas en promos'],
  ];

  const pedidosRows: (string | number)[][] = [
    ['Nombre', 'Direccion', 'Pedido', 'Total', 'Fecha', 'Ruta_Mapa'],
  ];

  return {
    Promociones: promocionesRows,
    Paquetes: paquetesRows,
    Menu: menuRows,
    Complementos: complementosRows,
    Horario: horarioRows,
    Pedidos: pedidosRows,
  };
}

function isRowAvailable(val: unknown): boolean {
  const s = String(val ?? 'SI').trim().toLowerCase();
  if (!s) return true;
  return !['no', 'false', '0', 'agotado', 'inactivo'].includes(s);
}

function parsePrice(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const cleaned = String(val ?? '').replace(/[^0-9.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function cleanStr(val: unknown, fallback = ''): string {
  const s = String(val ?? '').trim();
  return s || fallback;
}

function normalizeKey(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export interface RawSheetTables {
  Promociones?: string[][];
  Paquetes?: string[][];
  Menu?: string[][];
  Complementos?: string[][];
  Horario?: string[][];
}

export function parseSheetTablesToCatalog(
  tables: RawSheetTables,
  spreadsheetId?: string | null,
  spreadsheetUrl?: string | null
): DynamicCatalogData {
  const base = structuredClone(DEFAULT_CATALOG_DATA) as DynamicCatalogData;
  base.source = 'sheets';
  base.spreadsheetId = spreadsheetId ?? null;
  base.spreadsheetUrl =
    spreadsheetUrl ??
    (spreadsheetId ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit` : null);
  base.lastSyncedAt = new Date().toISOString();

  // 1. Promociones
  if (tables.Promociones && tables.Promociones.length > 1) {
    const parsed: ProductItem[] = [];
    for (let i = 1; i < tables.Promociones.length; i++) {
      const row = tables.Promociones[i];
      if (!row || !cleanStr(row[1])) continue;
      if (!isRowAvailable(row[6])) continue;
      const id = cleanStr(row[0], `promo-${i}`);
      const defaultMatch = DEFAULT_CATALOG_DATA.promoItems.find((p) => p.id === id);
      parsed.push({
        id,
        name: cleanStr(row[1]),
        badge: cleanStr(row[2]) || undefined,
        shortDesc: cleanStr(row[3]),
        price: parsePrice(row[4], defaultMatch?.price ?? 100),
        image: cleanStr(row[5], defaultMatch?.image || DEFAULT_CATALOG_DATA.promoItems[0].image),
        category: 'promociones',
      });
    }
    base.promoItems = parsed;
  }

  // 2. Paquetes
  if (tables.Paquetes && tables.Paquetes.length > 1) {
    const parsed: ProductItem[] = [];
    for (let i = 1; i < tables.Paquetes.length; i++) {
      const row = tables.Paquetes[i];
      if (!row || !cleanStr(row[1])) continue;
      if (!isRowAvailable(row[6])) continue;
      const id = cleanStr(row[0], `paquete-${i}`);
      const defaultMatch = DEFAULT_CATALOG_DATA.paqueteItems.find((p) => p.id === id);
      parsed.push({
        id,
        name: cleanStr(row[1]),
        badge: cleanStr(row[2]) || undefined,
        shortDesc: cleanStr(row[3]),
        price: parsePrice(row[4], defaultMatch?.price ?? 200),
        image: cleanStr(row[5], defaultMatch?.image || DEFAULT_CATALOG_DATA.paqueteItems[0].image),
        category: 'paquetes',
      });
    }
    base.paqueteItems = parsed;
  }

  // 3. Menu (Pollos Asados & Carne Asada Tavos)
  if (tables.Menu && tables.Menu.length > 1) {
    const pollos: MenuVariant[] = [];
    const carnes: MenuVariant[] = [];
    for (let i = 1; i < tables.Menu.length; i++) {
      const row = tables.Menu[i];
      if (!row || !cleanStr(row[2])) continue;
      if (!isRowAvailable(row[6])) continue;
      const id = cleanStr(row[0], `menu-${i}`);
      const group = normalizeKey(row[1]);
      const name = cleanStr(row[2]);
      const subtitle = cleanStr(row[3]);
      const price = parsePrice(row[4], 150);
      const imageUrl = cleanStr(row[5]);

      if (group.includes('carne')) {
        carnes.push({ id, name, subtitle, price });
        if (imageUrl && carnes.length === 1) base.menuHeroImages.carne = imageUrl;
      } else {
        pollos.push({ id, name, subtitle, price });
        if (imageUrl && pollos.length === 1) base.menuHeroImages.pollos = imageUrl;
      }
    }
    base.polloVariants = pollos;
    base.carneVariants = carnes;
  }

  // 4. Complementos
  if (tables.Complementos && tables.Complementos.length > 1) {
    const salchichas: MenuVariant[] = [];
    const salchichasPrep: MenuVariant[] = [];
    const cards: ProductItem[] = [];
    const extras: ExtraSideRow[] = [];

    for (let i = 1; i < tables.Complementos.length; i++) {
      const row = tables.Complementos[i];
      if (!row || !cleanStr(row[2])) continue;
      if (!isRowAvailable(row[6])) continue;

      const id = cleanStr(row[0], `comp-${i}`);
      const tipo = normalizeKey(row[1]);
      const rawName = cleanStr(row[2]);
      const subtitle = cleanStr(row[3]);
      const price = parsePrice(row[4], 25);
      const imageUrl = cleanStr(row[5]);

      if (tipo.includes('preparada')) {
        salchichasPrep.push({ id, name: rawName, subtitle, price });
        if (imageUrl && salchichasPrep.length === 1) {
          base.menuHeroImages.salchichasPreparadas = imageUrl;
        }
      } else if (tipo.includes('salchicha')) {
        salchichas.push({ id, name: rawName, subtitle, price });
        if (imageUrl && salchichas.length === 1) {
          base.menuHeroImages.salchichas = imageUrl;
        }
      } else if (tipo.includes('tarjeta') || tipo.includes('card')) {
        const defaultCard = DEFAULT_CATALOG_DATA.complementoCards.find((c) => c.id === id);
        cards.push({
          id,
          name: rawName,
          shortDesc: subtitle,
          price,
          image: imageUrl || defaultCard?.image || DEFAULT_CATALOG_DATA.complementoCards[0].image,
          category: 'complementos',
        });
      } else {
        // Extra row (extract optional leading emoji if present)
        const emojiMatch = rawName.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})\s+(.*)$/u);
        extras.push({
          id,
          emoji: emojiMatch ? emojiMatch[1] : '🌶️',
          name: emojiMatch ? emojiMatch[2] : rawName,
          subtitle,
          price,
        });
      }
    }

    base.salchichaVariants = salchichas;
    base.salchichaPrepVariants = salchichasPrep;
    base.complementoCards = cards;
    base.extraSideRows = extras;
  }

  // 5. Horario & Datos de sucursal
  if (tables.Horario && tables.Horario.length > 1) {
    for (let i = 1; i < tables.Horario.length; i++) {
      const row = tables.Horario[i];
      if (!row) continue;
      const key = normalizeKey(row[0]);
      const val = cleanStr(row[1]);
      if (!val) continue;

      if (key.includes('horario general')) base.storeInfo.hours = val;
      else if (key.includes('horario corto')) base.storeInfo.hoursShort = val;
      else if (key.includes('estado')) base.storeInfo.statusLabel = val;
      else if (key.includes('domicilio')) base.storeInfo.deliveryHours = val;
      else if (key.includes('costo envio') || key.includes('envio')) {
        const fee = Number(val.replace(/[^0-9.]/g, ''));
        if (Number.isFinite(fee) && fee >= 0) base.storeInfo.deliveryFee = fee;
      } else if (key.includes('direccion')) base.storeInfo.address = val;
      else if (key.includes('coordenada') || key.includes('origen')) {
        base.storeInfo.routeOrigin = val;
      } else if (key.includes('telefono')) {
        base.storeInfo.phoneDisplay = val;
        const digits = val.replace(/\D/g, '');
        if (digits.length >= 10) {
          base.storeInfo.phoneHref = `tel:${digits}`;
          base.storeInfo.whatsappNumber = digits.startsWith('52') ? digits : `52${digits}`;
        }
      } else if (key.includes('aviso')) base.storeInfo.promoNotice = val;
    }
  }

  // Keep Inicio featured cards synced with updated prices/descriptions from Sheets!
  const syncedLlenes = base.paqueteItems.find((p) => p.id === 'paquete-llenes') || base.paqueteItems[0];
  const syncedPollo = base.polloVariants.find((p) => p.id === 'pollo-1') || base.polloVariants[0];
  const syncedCarne = base.carneVariants.find((p) => p.id === 'carne-1kg') || base.carneVariants[0];

  base.inicioSpecialties = base.inicioSpecialties.map((spec) => {
    if (spec.id === 'paquete-llenes' && syncedLlenes) {
      return {
        ...spec,
        name: syncedLlenes.name,
        price: syncedLlenes.price,
        shortDesc: syncedLlenes.shortDesc,
        image: syncedLlenes.image || spec.image,
      };
    }
    if (spec.id === 'pollo-1' && syncedPollo) {
      return {
        ...spec,
        price: syncedPollo.price,
        image: base.menuHeroImages.pollos || spec.image,
      };
    }
    if (spec.id === 'carne-1kg' && syncedCarne) {
      return {
        ...spec,
        price: syncedCarne.price,
        image: base.menuHeroImages.carne || spec.image,
      };
    }
    return spec;
  });

  return base;
}

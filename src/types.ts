import type { Timestamp } from 'firebase/firestore';

export type AppView =
  | 'home'
  | 'map'
  | 'gallery'
  | 'marketplace'
  | 'phygital'
  | 'social'
  | 'videomem'
  | 'legal'
  | 'client'
  | 'admin'
  | 'atlas'
  | 'about'
  | 'support';

export type CommentPolicy = 'wszyscy' | 'tylko_znajomi' | 'wylaczone';

export type CommunityGender = 'mezczyzna' | 'kobieta';

export type CommunityVisibilityStatus = 'online' | 'busy' | 'hidden';

export interface PublicUserProfile {
  uid: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  commentPolicy: CommentPolicy;
  country?: string;
  region?: string;
  city?: string;
  age?: number;
  birthDateVerified?: boolean;
  gender?: CommunityGender;
  visibilityStatus?: CommunityVisibilityStatus;
  mapPinEnabled?: boolean;
  approxLat?: number;
  approxLng?: number;
  locationBlurKm?: number;
  locationDelayedAt?: string;
  favoriteSpecies?: string;
  facebookUrl?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface UserPhoto {
  id: string;
  ownerUid: string;
  ownerName: string;
  ownerAvatarUrl: string;
  imageDataUrl: string;
  caption: string;
  allowComments: boolean;
  speciesTag?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PhotoComment {
  id: string;
  photoId: string;
  photoOwnerUid: string;
  authorUid: string;
  authorName: string;
  authorAvatarUrl: string;
  text: string;
  createdAt?: Timestamp | string;
}

export type FriendshipStatus = 'pending' | 'accepted';

export interface FriendshipRecord {
  id: string;
  userA: string;
  userB: string;
  requesterId: string;
  recipientId: string;
  requesterName: string;
  recipientName: string;
  requesterRealName?: string;
  recipientRealName?: string;
  status: FriendshipStatus;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  recipientName: string;
  text: string;
  read: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type UserRole = 'admin' | 'client';

export type SpeciesGroup = 'krokodyle' | 'kajmany' | 'aligatory' | 'gawiale';

export type HabitatType = 'ex-situ' | 'in-situ';

export type CitesStatus = 'CITES I' | 'CITES II' | 'IUCN CR' | 'IUCN VU' | 'IUCN LC';

export type ProductCategory =
  | 'koszulki'
  | 'bluzy'
  | 'kurtki'
  | 'spodnie'
  | 'czapki'
  | 'streetwear'
  | 'maskotki'
  | 'figurki_3d'
  | 'militaria'
  | 'farby_spraye'
  | 'akcesoria'
  | 'akcesoria_palacze'
  | 'upominki'
  | 'phygital';

export type GenderAgeGroup = 'men' | 'women' | 'kids' | 'unisex';

export type FulfillmentProviderId =
  | 'api_sewing_pod'
  | 'api_militaria_survival'
  | 'api_streetwear_core'
  | 'api_paints_sprays'
  | 'api_streetwear_accessories'
  | 'api_smoker_accessories'
  | 'api_3d_toys_nfc';

export type ImageCropQuadrant = 'none' | 'tl' | 'tr' | 'bl' | 'br';

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'card' | 'blik' | 'p24' | 'apple_pay';

export type PaymentMode = 'test_gateway' | 'stripe_checkout';

export type ConnectorStatus = 'disconnected' | 'sandbox' | 'connected' | 'error';

export type ConnectorAuthMode = 'none' | 'bearer_header' | 'api_key_header';

export type PhygitalEdition =
  | 'Standard'
  | 'Limitowana'
  | 'Kolekcjonerska'
  | 'Założycielska';

export type PhygitalStatus = 'unclaimed' | 'active' | 'revoked';

export type NotificationType =
  | 'order_status'
  | 'payment'
  | 'phygital'
  | 'api_alert'
  | 'guardian_care'
  | 'friend_photo';

export type PrintDecorationMethod =
  | 'sitodruk'
  | 'haft'
  | 'sublimacja'
  | 'tloczenie_3d'
  | 'grawer_laser';

export type CraftFactoryType =
  | 'szwalnia'
  | 'odlewnia'
  | 'grawernia'
  | 'tlocznia'
  | 'pod'
  | 'dystrybutor';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  photoURL?: string;
  role: UserRole;
  pushEnabled: boolean;
  phone?: string;
  shippingAddress?: string;
  facebookUrl?: string;
  country?: string;
  region?: string;
  city?: string;
  birthDate?: string;
  birthDateVerified?: boolean;
  gender?: CommunityGender;
  communityRulesAccepted?: boolean;
  communityRulesAcceptedAt?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type CommunityReportReason =
  | 'nudes_erotic'
  | 'offensive'
  | 'copyright_privacy'
  | 'other';

export type CommunityReportStatus = 'pending' | 'approved_removed' | 'dismissed';

export interface CommunityReport {
  id: string;
  reporterUid: string;
  reporterNick: string;
  profileIdOrLink: string;
  targetUid?: string;
  reason: CommunityReportReason;
  details?: string;
  status: CommunityReportStatus;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type AiPlanTier = 'free' | 'plus' | 'pro';

export interface AiPlanConfig {
  tier: AiPlanTier;
  name: string;
  pricePln: number;
  dailyLimit: number;
  limitLabel: string;
  perks: string[];
}

export const AI_PLANS: AiPlanConfig[] = [
  {
    tier: 'free',
    name: 'Standard',
    pricePln: 0,
    dailyLimit: 3,
    limitLabel: '3 generacje / dzień',
    perks: [
      'Generator memów i grafik JPG z opisu',
      'Edycja wgranych zdjęć i napisy memowe',
      'Publikacja w własnej galerii dla znajomych',
      'Eksport JPG i udostępnianie w social media',
    ],
  },
  {
    tier: 'plus',
    name: 'Dillo Plus',
    pricePln: 19,
    dailyLimit: 25,
    limitLabel: '25 generacji / dzień',
    perks: [
      'Wszystko z planu Standard',
      'Aż 25 generacji AI dziennie',
      'Priorytetowa jakość obrazów JPG/PNG',
      'Szybka aktywacja przez administratora DCD',
    ],
  },
  {
    tier: 'pro',
    name: 'Dillo Pro Bez Limitu',
    pricePln: 49,
    dailyLimit: 9999,
    limitLabel: 'Bez limitu dziennego',
    perks: [
      'Wszystko z planu Dillo Plus',
      'Nielimitowane generowanie grafik i memów',
      'Pełny dostęp do formatów 1:1, 4:3 i 3:4',
      'Opieka priorytetowa społeczności DCD',
    ],
  },
];

export interface AiDailyUsageRecord {
  id: string;
  userId: string;
  dateKey: string;
  count: number;
  updatedAt?: Timestamp | string;
}

export type UserSubscriptionStatus = 'active' | 'pending_upgrade' | 'cancelled';

export interface UserSubscription {
  uid: string;
  planTier: AiPlanTier;
  status: UserSubscriptionStatus;
  requestedTier?: AiPlanTier;
  pricePln: number;
  dailyLimit: number;
  note?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface MapSettings {
  isPublic: boolean;
  blurEnabled: boolean;
  blurRadiusKm: number;
  inSituDelayHours: number;
  maskExactCoordsForClients: boolean;
  sandboxApiEnabled: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | string;
}

export interface Reptile {
  id: string;
  code: string;
  name: string;
  speciesPl: string;
  speciesLatin: string;
  speciesGroup: SpeciesGroup;
  habitatType: HabitatType;
  institutionName: string;
  connectorId: string;
  country: string;
  regionLabel: string;
  lat: number;
  lng: number;
  isSensitive: boolean;
  citesStatus: CitesStatus;
  microchipId: string;
  delayHours: number;
  shortSummary: string;
  isPublic: boolean;
  sandboxLengthCm?: number;
  sandboxWeightKg?: number;
  sandboxSex?: string;
  sandboxAgeYears?: number;
  sandboxWaterTempC?: number;
  sandboxHealthStatus?: string;
  sandboxFieldNote?: string;
  sandboxImageUrl?: string;
  sandboxCameraLabel?: string;
  // Vitality & Digital Guardian metrics + Ex-situ support counter
  vitalityScore?: number;
  powerScore?: number;
  agilityScore?: number;
  speedScore?: number;
  guardianProfitSharePct?: number;
  supportCounterPln?: number;
  streamUrl?: string;
  lastFeedingNote?: string;
  expeditionEligible?: boolean;
  lineage?: string;
  historyBio?: string;
  relativesOrOffspring?: string[];
  galleryImages?: string[];
  popularZooSpecies?: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ApiConnector {
  id: string;
  name: string;
  institutionType: 'zoo' | 'wildlife';
  endpointUrl: string;
  authMode: ConnectorAuthMode;
  status: ConnectorStatus;
  syncIntervalMin: number;
  lastLatencyMs?: number;
  lastMessage: string;
  lastTestedAt?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  subCategory?: string;
  genderAge?: GenderAgeGroup;
  collection?: string;
  dropName: string;
  pricePln: number;
  price30cm?: number;
  price40cm?: number;
  price200cm?: number;
  stock: number;
  variants: string[];
  imageUrl: string;
  imageCrop?: ImageCropQuadrant;
  gallery?: string[];
  description: string;
  presentationCopy?: string;
  materials: string;
  labelMeta?: string;
  seamSpec?: string;
  ecoCertification?: string;
  blockchainCertHash?: string;
  memcoinTicker?: string;
  memcoinBonusAmount?: number;
  patronageSharePct?: number;
  techPack3dSpec?: string;
  supplierApiKey?: string;
  fulfillmentProvider?: FulfillmentProviderId;
  paintColor?: string;
  paintUsage?: string;
  includesPhygitalNfc: boolean;
  linkedReptileCode?: string;
  featured: boolean;
  isActive: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  variant: string;
  pricePln: number;
  quantity: number;
  imageUrl: string;
  imageCrop?: ImageCropQuadrant;
  includesPhygitalNfc: boolean;
  linkedReptileCode?: string;
  patronageSharePct?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  paymentMode: PaymentMode;
  paymentRef: string;
  status: OrderStatus;
  totalPln: number;
  patronageAmountPln?: number;
  itemsSummary: string[];
  trackingCode: string;
  issuedNfcCodes: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PhygitalCard {
  id: string;
  nfcUid: string;
  serialNumber: string;
  title: string;
  edition: PhygitalEdition;
  dropName: string;
  productName: string;
  productSku: string;
  linkedReptileCode: string;
  linkedReptileName: string;
  dppHash: string;
  blockchainTwinHash?: string;
  hempEcoCertCode?: string;
  memcoinAllocation?: number;
  materialSpec: string;
  originBatch: string;
  imageUrl: string;
  status: PhygitalStatus;
  ownerId: string;
  ownerName: string;
  claimedAt: string;
  transferCount: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface BrandProductionSpec {
  id: string;
  brandCode: string;
  logoUrl: string;
  printMethod: PrintDecorationMethod;
  materialBase: string;
  ecoCertification: string;
  stitchSpacingMm: number;
  logoOffsetFromSeamMm: number;
  dimensionTemplate: string;
  primaryColorHex: string;
  secondaryColorHex: string;
  accentColorHex: string;
  pantoneNotes: string;
  updatedBy: string;
  updatedAt?: Timestamp | string;
}

export interface FulfillmentConnector {
  id: string;
  providerKey: FulfillmentProviderId;
  name: string;
  partnerFactory: string;
  craftType: CraftFactoryType;
  ecoCertified: boolean;
  certCode: string;
  blockchainAuditHash?: string;
  endpointUrl: string;
  authMode: ConnectorAuthMode;
  status: ConnectorStatus;
  lastMessage: string;
  lastBatchRef?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface NfcTagDesign {
  id: string;
  designCode: string;
  title: string;
  chipModel: 'NTAG 424 DNA' | 'NTAG 216' | 'MIFARE Ultralight';
  craftTechnique: 'grawer_laserowy' | 'tloczenie_3d' | 'odlew_mosiezny' | 'tkana_metka_konopna';
  partnerFactory: string;
  fulfillmentProvider: FulfillmentProviderId;
  ecoMaterialCert: string;
  blockchainCertHash?: string;
  seamOffsetMm: number;
  lockedBrandColors: string;
  status: 'draft' | 'sent_to_foundry' | 'approved';
  lastOrderRef?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ZooScoutDiscovery {
  id: string;
  institutionName: string;
  country: string;
  habitatType: 'zoo' | 'wildlife';
  targetSpecies: string;
  apiReadinessNote: string;
  suggestedEndpoint: string;
  contactChannel: string;
  status: 'discovered' | 'contacted' | 'api_linked' | 'archived';
  discoveredAt: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface GuardianPassport {
  id: string;
  passportCode: string;
  guardianUserId: string;
  guardianName: string;
  reptileCode: string;
  reptileName: string;
  speciesPl: string;
  donationPln: number;
  dropSupportPct: number;
  dppHash: string;
  lastFeedingUpdate: string;
  lastHealthUpdate: string;
  expeditionStatus: 'kwalifikacja' | 'zaproszony' | 'ambasador_vip';
  tier: 'Opiekun Brązowy' | 'Opiekun Srebrny' | 'Opiekun Globalny';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface MediaLicenseRecord {
  id: string;
  title: string;
  sourceProvider: 'ZOO_Partner' | 'iNaturalist' | 'Wikimedia' | 'GBIF' | 'Studio_DCD';
  licenseType: string;
  attributionAuthor: string;
  consentDocRef: string;
  validUntil: string;
  attributionRequired: boolean;
  linkedReptileCode?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface DaoProposal {
  id: string;
  title: string;
  institutionName: string;
  quarterLabel: string;
  budgetPln: number;
  votesCount: number;
  status: 'active' | 'closed';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: Timestamp | string;
}

export interface Web3SessionState {
  connected: boolean;
  mode: 'none' | 'eip1193' | 'walletconnect_v2' | 'passkey_aa';
  providerLabel: string;
  address: string;
  dcdMemcoinBalance: number;
  hasTokenGatePass: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  orderNumber: string;
  type: NotificationType;
  read: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export type ApparelStreamId =
  | 'tshirt_haft'
  | 'tshirt_print'
  | 'bluzy'
  | 'czapki'
  | 'maskotki'
  | 'akcesoria';

export interface ApprovalQueueItem {
  id: string;
  itemType: 'social_post' | 'product_draft' | 'factory_order' | 'document_letter';
  channel:
    | 'Facebook Profil'
    | 'Grupy FB'
    | 'TikTok'
    | 'Instagram'
    | 'X (Twitter)'
    | 'Marketplace DCD'
    | 'Szwalnia POD'
    | 'Dokumentacja';
  title: string;
  content: string;
  linkedSku?: string;
  imageUrl?: string;
  marginPct?: number;
  zeroOverproduction?: boolean;
  status: 'pending_admin' | 'approved' | 'rejected';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PersonalCreatorTask {
  id: string;
  category: 'urzad' | 'klient' | 'partner_zoo_szwalnia' | 'osobiste';
  title: string;
  counterpart: string;
  contactInfo: string;
  summary: string;
  dueDate: string;
  requiresPhysicalContact: boolean;
  status: 'do_zalatwienia' | 'w_toku' | 'zakonczone';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PhygitalMaterialOption {
  id: string;
  label: string;
  materialGroup:
    | 'cyfrowa_ekopapier'
    | 'eko_tworzywo'
    | 'metal_karbon_imitacja'
    | 'metale_szlachetne_vip';
  basePricePln: number;
  priceRangeLabel: string;
  description: string;
  ecoTag: string;
}

export type WorldRegion =
  | 'Polska'
  | 'Europa'
  | 'Ameryka Północna'
  | 'Ameryka Południowa'
  | 'Azja'
  | 'Afryka'
  | 'Australia i Oceania';

export type ZooCameraStatus = 'online' | 'external_portal' | 'maintenance' | 'planned';

export interface ZooInstitution {
  id: string;
  name: string;
  city: string;
  country: string;
  worldRegion: WorldRegion;
  isPolish: boolean;
  lat: number;
  lng: number;
  keptSpecies: string[];
  cameraUrl: string;
  cameraLabel: string;
  cameraStatus: ZooCameraStatus;
  websiteUrl: string;
  description: string;
}

export interface ZooPartnerEntry {
  id: string;
  zooId: string;
  zooName: string;
  city: string;
  country: string;
  worldRegion: WorldRegion;
  cameraStatus: ZooCameraStatus;
  cameraUrl: string;
  cameraLabel: string;
  assignedSpecies: string[];
  partnerNote: string;
  requestStatus: 'nowy' | 'w_analizie' | 'zatwierdzony' | 'archiwalny';
  updatedBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ZooBookingType = 'ticket' | 'tour_plan';
export type ZooTourType = 'rodzinna' | 'szkolna' | 'fotograficzna' | 'vip_backstage';
export type ZooReservationStatus = 'confirmed' | 'planned' | 'cancelled';

export interface ZooReservation {
  id: string;
  reservationCode: string;
  userId: string;
  zooId: string;
  zooName: string;
  city: string;
  country: string;
  bookingType: ZooBookingType;
  visitDate: string;
  timeSlot: string;
  visitorsCount: number;
  totalPln: number;
  ticketSummary?: string;
  tourType?: ZooTourType;
  tourStops?: string[];
  phygitalDiscountApplied?: boolean;
  visitorName?: string;
  visitorEmail?: string;
  notes?: string;
  status: ZooReservationStatus;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface SiteInterfaceConfig {
  id: string;
  isPublic: boolean;
  heroTitle: string;
  heroImageUrl: string;
  heroPrimaryCtaLabel: string;
  heroSecondaryCtaLabel: string;
  marketplaceTitle: string;
  phygitalHeading: string;
  phygitalSubtitle: string;
  aboutHeadline: string;
  aboutLead: string;
  promoBannerText: string;
  showPromoBanner: boolean;
  accentColorHex: string;
  cardRadiusPx: number;
  heroHeightMode: 'compact' | 'standard' | 'tall';
  updatedBy: string;
  updatedAt?: Timestamp | string;
}

export type OutreachRecordType =
  | 'zoo_consent'
  | 'api_key_request'
  | 'research_foundation'
  | 'sponsor_partner'
  | 'legal_accounting'
  | 'ad_campaign';

export type OutreachLanguage = 'pl' | 'en' | 'pl_en';

export type OutreachStatus = 'draft' | 'sent' | 'replied' | 'approved' | 'active';

export interface OutreachRecord {
  id: string;
  recordType: OutreachRecordType;
  organizationName: string;
  countryScope: string;
  contactTarget: string;
  subject: string;
  bodyContent: string;
  language: OutreachLanguage;
  status: OutreachStatus;
  apiKeyStatus?: string;
  notes?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export const APPAREL_STREAM_LABELS: Record<ApparelStreamId, string> = {
  tshirt_haft: 'T-shirty w pełni haftowane (3D)',
  tshirt_print: 'T-shirty z sitodrukiem / nadrukiem',
  bluzy: 'Bluzy Heavyweight',
  czapki: 'Czapki & Nakrycia',
  maskotki: 'Maskotki Corduroy & Art Toy',
  akcesoria: 'Akcesoria Streetwear & Paski',
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  koszulki: 'T-shirty Street & Tactical',
  bluzy: 'Bluzy Heavyweight',
  kurtki: 'Kurtki i Okrycia',
  spodnie: 'Spodnie Cargo & Street',
  czapki: 'Czapki i Nakrycia Głowy',
  streetwear: 'Zestawy Streetwear (Archiwum)',
  maskotki: 'Maskotki i Pluszaki',
  figurki_3d: 'Figurki 3D i Kolekcjonerskie',
  militaria: 'Militaria i Survival',
  farby_spraye: 'Farby i Spraye',
  akcesoria: 'Akcesoria Streetwearowe',
  akcesoria_palacze: 'Akcesoria dla Palaczy (18+)',
  upominki: 'Upominki i Gadżety',
  phygital: 'Karty Phygital NFC / DPP',
};

export const ACTIVE_MARKETPLACE_CATEGORIES: ProductCategory[] = [
  'koszulki',
  'bluzy',
  'kurtki',
  'spodnie',
  'czapki',
  'maskotki',
  'figurki_3d',
  'militaria',
  'farby_spraye',
  'akcesoria',
  'akcesoria_palacze',
  'upominki',
  'phygital',
];

export const GENDER_AGE_LABELS: Record<GenderAgeGroup, string> = {
  men: 'Męskie [MEN]',
  women: 'Damskie [WOMEN]',
  kids: 'Dziecięce [KIDS]',
  unisex: 'Unisex / Gear',
};

export const FULFILLMENT_LABELS: Record<FulfillmentProviderId, string> = {
  api_sewing_pod: 'Szwalnia POD / Konopie EU',
  api_militaria_survival: 'Militaria & Tactical Depot',
  api_streetwear_core: 'DCD Streetwear Core Atelier',
  api_paints_sprays: 'Street Art Pigments & Sprays',
  api_streetwear_accessories: 'Tactical Trim & Labels Foundry',
  api_smoker_accessories: 'Collector Metal & Glass 18+',
  api_3d_toys_nfc: 'Odlewnia 3D & NFC Tag Lab',
};

export const SPECIES_GROUP_LABELS: Record<SpeciesGroup, string> = {
  krokodyle: 'Krokodyle',
  kajmany: 'Kajmany',
  aligatory: 'Aligatory',
  gawiale: 'Gawiale',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Oczekuje na płatność',
  paid: 'Opłacone',
  packed: 'Pakowanie w magazynie',
  shipped: 'Wysłane kurierem',
  delivered: 'Dostarczone',
  cancelled: 'Anulowane',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  blik: 'BLIK',
  card: 'Karta płatnicza',
  p24: 'Przelewy24',
  apple_pay: 'Apple Pay',
};

export const CONNECTOR_STATUS_LABELS: Record<ConnectorStatus, string> = {
  disconnected: 'Oczekuje na API',
  sandbox: 'Tryb testowy (Sandbox)',
  connected: 'Połączone (HTTPS)',
  error: 'Błąd połączenia',
};

export const PHYGITAL_STATUS_LABELS: Record<PhygitalStatus, string> = {
  unclaimed: 'Gotowa do aktywacji NFC',
  active: 'Aktywny paszport DPP',
  revoked: 'Unieważniona',
};

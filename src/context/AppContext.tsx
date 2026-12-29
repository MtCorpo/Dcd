import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  appleProvider,
  facebookProvider,
  googleProvider,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
} from '../lib/firebase';
import {
  ASSETS,
  DEFAULT_BRAND_SPEC,
  DEFAULT_MAP_SETTINGS,
  DEFAULT_SITE_CONFIG,
  INITIAL_APPROVAL_QUEUE,
  INITIAL_CONNECTORS,
  INITIAL_DAO_PROPOSALS,
  INITIAL_FULFILLMENT_CONNECTORS,
  INITIAL_MEDIA_LICENSES,
  INITIAL_NFC_TAG_DESIGNS,
  INITIAL_PERSONAL_TASKS,
  INITIAL_PHYGITAL_CARDS,
  INITIAL_PRODUCTS,
  INITIAL_REPTILES,
  INITIAL_ZOO_DISCOVERIES,
} from '../data/seedData';
import { INITIAL_ZOO_PARTNER_ENTRIES } from '../data/zooDirectory';
import { computeDppHash, normalizeNfcUid } from '../lib/cryptoDpp';
import {
  generateCrocPseudonymForSeed,
  isLikelyRealPersonName,
  pickCrocMemeAvatarForSeed,
  resolveCommunityAvatar,
  resolveCommunityNickname,
  rollFreshRandomPseudonym,
  rollRandomCrocMemeAvatar,
} from '../lib/communityIdentity';
import { CREATOR_FACEBOOK_URL, sanitizeExternalUrl } from '../lib/socialLinks';
import { VIRTUAL_GUARDIAN_ENABLED, VIRTUAL_GUARDIAN_UNAVAILABLE_NOTE } from '../lib/featureFlags';
import {
  getBrowserPushPermission,
  requestBrowserPushPermission,
  sendBrowserPushNotification,
  type PushPermissionState,
} from '../lib/notifications';
import type {
  AiPlanTier,
  ApiConnector,
  AppNotification,
  AppView,
  ApprovalQueueItem,
  AuditLogEntry,
  BrandProductionSpec,
  CartItem,
  CommentPolicy,
  CommunityGender,
  CommunityReport,
  CommunityReportReason,
  CommunityVisibilityStatus,
  DaoProposal,
  DirectMessage,
  FriendshipRecord,
  FulfillmentConnector,
  GuardianPassport,
  MapSettings,
  MediaLicenseRecord,
  NfcTagDesign,
  Order,
  OrderStatus,
  OutreachRecord,
  PaymentMethod,
  PersonalCreatorTask,
  PhotoComment,
  PhygitalCard,
  PhygitalStatus,
  Product,
  PublicUserProfile,
  Reptile,
  SiteInterfaceConfig,
  ToastMessage,
  UserPhoto,
  UserProfile,
  UserRole,
  UserSubscription,
  Web3SessionState,
  ZooBookingType,
  ZooPartnerEntry,
  ZooReservation,
  ZooScoutDiscovery,
  ZooTourType,
} from '../types';
import { AI_PLANS, ORDER_STATUS_LABELS } from '../types';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function getAiPlanConfig(tier: AiPlanTier) {
  return AI_PLANS.find((p) => p.tier === tier) || AI_PLANS[0];
}

const CART_STORAGE_KEY = 'dillocrocodillo_cart_v1';
const WEB3_STORAGE_KEY = 'dillocrocodillo_web3_session_v1';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('quota exceeded') || msg.includes('resource-exhausted');
}

export function resolveProductVariantPrice(product: Product, variant: string): number {
  const lower = variant.toLowerCase();
  if (lower.includes('200 cm') && typeof product.price200cm === 'number') {
    return product.price200cm;
  }
  if (lower.includes('40 cm') && typeof product.price40cm === 'number') {
    return product.price40cm;
  }
  if (lower.includes('30 cm') && typeof product.price30cm === 'number') {
    return product.price30cm;
  }
  return product.pricePln;
}

function parseVerifyTokenFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/verify\/([a-zA-Z0-9_-]+)/i);
  return match?.[1] ? match[1].toUpperCase() : null;
}

function parseReptileFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('reptile');
    return code ? code.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export interface CheckoutInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
}

export interface AppContextValue {
  view: AppView;
  setView: (next: AppView) => void;
  focusReptileCode: string | null;
  jumpToReptileOnMap: (code: string) => void;
  clearFocusReptile: () => void;
  verifyTokenId: string | null;
  clearVerifyToken: () => void;
  startGateOpen: boolean;
  setStartGateOpen: (open: boolean) => void;

  // Auth & profile
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signInWithFacebook: () => Promise<boolean>;
  signInWithApple: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateOwnProfile: (patch: {
    displayName?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    shippingAddress?: string;
    facebookUrl?: string;
    country?: string;
    region?: string;
    city?: string;
    birthDate?: string;
    birthDateVerified?: boolean;
    gender?: CommunityGender;
  }) => Promise<void>;

  // Firestore status & seeding
  dbSeeded: boolean;
  loadingCatalog: boolean;
  quotaExceeded: boolean;
  seedDatabase: () => Promise<void>;
  refreshPublicCatalog: () => Promise<void>;
  refreshAdminData: () => Promise<void>;

  // Data
  mapSettings: MapSettings;
  localSandboxPreview: boolean;
  setLocalSandboxPreview: (v: boolean) => void;
  effectiveSandboxActive: boolean;
  reptiles: Reptile[];
  products: Product[];
  connectors: ApiConnector[];
  orders: Order[];
  allUsers: UserProfile[];
  phygitalCards: PhygitalCard[];
  myPhygitalCards: PhygitalCard[];
  unclaimedPhygitalCards: PhygitalCard[];
  notifications: AppNotification[];
  unreadCount: number;

  // Extended DCD Manufaktura, Guardians & Conservation OS state
  brandSpec: BrandProductionSpec;
  fulfillmentConnectors: FulfillmentConnector[];
  nfcTagDesigns: NfcTagDesign[];
  scoutDiscoveries: ZooScoutDiscovery[];
  guardianPassports: GuardianPassport[];
  myGuardianPassports: GuardianPassport[];
  mediaLicenses: MediaLicenseRecord[];
  daoProposals: DaoProposal[];
  auditLogs: AuditLogEntry[];
  web3Session: Web3SessionState;

  // Cart & checkout
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  cartCount: number;
  cartSubtotal: number;
  cartPatronagePln: number;
  addToCart: (product: Product, variant: string, qty?: number) => void;
  updateCartQty: (productId: string, variant: string, delta: number) => void;
  removeFromCart: (productId: string, variant: string) => void;
  clearCart: () => void;
  placeOrder: (input: CheckoutInput) => Promise<Order>;
  cancelOwnPendingOrder: (orderId: string) => Promise<void>;

  // Phygital NFC
  claimPhygitalCard: (rawNfcUid: string) => Promise<PhygitalCard>;

  // Notifications / Push
  pushPermission: PushPermissionState;
  enablePushNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Admin CRUD
  saveMapSettings: (patch: Partial<MapSettings>) => Promise<void>;
  saveReptile: (reptile: Omit<Reptile, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  deleteReptile: (id: string) => Promise<void>;
  saveProduct: (product: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  clearAllProducts: () => Promise<void>;
  updateOrderStatus: (order: Order, status: OrderStatus, trackingCode: string) => Promise<void>;
  saveConnector: (conn: Omit<ApiConnector, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  testConnectorApi: (conn: ApiConnector, authToken?: string) => Promise<{ ok: boolean; message: string; latencyMs?: number }>;
  mintPhygitalCard: (input: {
    nfcUid: string;
    serialNumber: string;
    title: string;
    edition: PhygitalCard['edition'];
    dropName: string;
    productName: string;
    productSku: string;
    linkedReptileCode: string;
    linkedReptileName: string;
    materialSpec: string;
    originBatch: string;
    imageUrl: string;
    blockchainTwinHash?: string;
    hempEcoCertCode?: string;
    memcoinAllocation?: number;
  }) => Promise<PhygitalCard>;
  updatePhygitalStatus: (card: PhygitalCard, status: PhygitalStatus) => Promise<void>;
  setUserRole: (target: UserProfile, role: UserRole) => Promise<void>;

  // Extended Add-On Methods
  saveBrandSpec: (spec: Omit<BrandProductionSpec, 'updatedAt' | 'updatedBy'>) => Promise<void>;
  saveFulfillmentConnector: (conn: Omit<FulfillmentConnector, 'createdAt' | 'updatedAt'>) => Promise<void>;
  dispatchFulfillmentOrder: (
    conn: FulfillmentConnector,
    payloadSummary: string,
    authToken?: string
  ) => Promise<{ ok: boolean; batchRef?: string; blockchainHash?: string; message: string }>;
  saveNfcTagDesign: (design: Omit<NfcTagDesign, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<NfcTagDesign>;
  runReptileScoutAgent: (regionFocus: string) => Promise<ZooScoutDiscovery[]>;
  updateScoutDiscoveryStatus: (id: string, status: ZooScoutDiscovery['status']) => Promise<void>;
  adoptDigitalGuardian: (input: {
    reptile: Reptile;
    donationPln: number;
    dropSupportPct: number;
  }) => Promise<GuardianPassport>;
  updateGuardianPassportAdmin: (
    passport: GuardianPassport,
    patch: Partial<Pick<GuardianPassport, 'lastFeedingUpdate' | 'lastHealthUpdate' | 'expeditionStatus' | 'tier'>>
  ) => Promise<void>;
  submitPartnerZooRecord: (input: {
    reptile: Omit<Reptile, 'createdAt' | 'updatedAt'>;
    mediaLicense?: Omit<MediaLicenseRecord, 'id' | 'createdAt' | 'updatedAt'>;
  }) => Promise<void>;
  saveMediaLicense: (license: Omit<MediaLicenseRecord, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  voteDaoProposal: (proposal: DaoProposal) => Promise<void>;
  saveDaoProposal: (proposal: Omit<DaoProposal, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  logAuditEvent: (action: string, targetType: string, targetId: string, summary: string) => Promise<void>;
  connectEip1193Wallet: (preferredLabel?: string) => Promise<void>;
  connectWalletConnectOrPasskey: (mode: 'walletconnect_v2' | 'passkey_aa', identifier?: string) => Promise<void>;
  disconnectWeb3Wallet: () => void;

  // Apparel, Publishing Approval Gate & Creator Physical Tasks (Admin-only)
  approvalQueue: ApprovalQueueItem[];
  personalTasks: PersonalCreatorTask[];
  runDailySupervisorAgent: (focusCollection?: string) => Promise<{ draftsAdded: number; tasksAdded: number }>;
  decideApprovalItem: (item: ApprovalQueueItem, decision: 'approved' | 'rejected') => Promise<void>;
  addApprovalQueueItem: (draft: Omit<ApprovalQueueItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<ApprovalQueueItem>;
  updatePersonalTaskStatus: (task: PersonalCreatorTask, status: PersonalCreatorTask['status']) => Promise<void>;
  addPersonalTask: (task: Omit<PersonalCreatorTask, 'id' | 'createdAt' | 'updatedAt'>) => Promise<PersonalCreatorTask>;
  zooPartnerEntries: ZooPartnerEntry[];
  saveZooPartnerEntry: (
    entry: Omit<ZooPartnerEntry, 'createdAt' | 'updatedAt' | 'updatedBy'>,
    isNew?: boolean
  ) => Promise<ZooPartnerEntry>;
  deleteZooPartnerEntry: (id: string) => Promise<void>;

  // Live Site Content, Hero Graphics & Interface Config + Partnership Outreach Archive
  siteConfig: SiteInterfaceConfig;
  outreachRecords: OutreachRecord[];
  saveSiteConfig: (
    patch: Partial<Omit<SiteInterfaceConfig, 'id' | 'updatedAt' | 'updatedBy'>>
  ) => Promise<SiteInterfaceConfig>;
  resetSiteConfig: () => Promise<void>;
  saveOutreachRecord: (
    record: Omit<OutreachRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    isNew?: boolean
  ) => Promise<OutreachRecord>;
  updateOutreachStatus: (
    record: OutreachRecord,
    status: OutreachRecord['status'],
    apiKeyStatus?: string
  ) => Promise<void>;
  deleteOutreachRecord: (id: string) => Promise<void>;

  // Social Community, User Photo Gallery, Comments, Friends & Direct Messages
  publicProfiles: PublicUserProfile[];
  myPublicProfile: PublicUserProfile | null;
  userPhotos: UserPhoto[];
  photoCommentsByPhoto: Record<string, PhotoComment[]>;
  friendships: FriendshipRecord[];
  directMessages: DirectMessage[];
  unreadMessagesCount: number;
  pendingFriendRequestsCount: number;
  refreshSocialData: () => Promise<void>;
  loadCommentsForPhoto: (photoId: string) => Promise<PhotoComment[]>;
  updateSocialProfile: (patch: {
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
  }) => Promise<void>;
  uploadUserPhoto: (input: {
    imageDataUrl: string;
    caption: string;
    allowComments: boolean;
    speciesTag?: string;
  }) => Promise<UserPhoto>;
  togglePhotoComments: (photo: UserPhoto, allowComments: boolean) => Promise<void>;
  deleteUserPhoto: (photoId: string) => Promise<void>;
  addPhotoComment: (photo: UserPhoto, text: string) => Promise<void>;
  deletePhotoComment: (comment: PhotoComment) => Promise<void>;
  sendFriendRequest: (target: PublicUserProfile) => Promise<void>;
  acceptFriendRequest: (friendship: FriendshipRecord) => Promise<void>;
  removeFriendship: (friendshipId: string) => Promise<void>;
  deletePublicProfileAdmin: (targetUid: string) => Promise<void>;
  communityReports: CommunityReport[];
  acceptCommunityRules: () => Promise<void>;
  submitCommunityReport: (input: {
    profileIdOrLink: string;
    targetUid?: string;
    reason: CommunityReportReason;
    details?: string;
  }) => Promise<CommunityReport>;
  moderateCommunityReport: (
    report: CommunityReport,
    decision: 'approved_removed' | 'dismissed'
  ) => Promise<void>;
  sendDirectMessage: (recipient: PublicUserProfile, text: string) => Promise<void>;
  markDirectMessagesReadWith: (senderUid: string) => Promise<void>;
  deleteDirectMessage: (messageId: string) => Promise<void>;
  clearDirectConversation: (partnerUid: string) => Promise<void>;

  // Digital Zoo Reservations & Trip Plans
  zooReservations: ZooReservation[];
  createZooReservation: (input: {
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
  }) => Promise<ZooReservation>;
  cancelZooReservation: (reservationId: string) => Promise<void>;

  // DilloMem AI Daily Quota & Premium Subscriptions
  myAiDailyCount: number;
  myAiDailyLimit: number;
  mySubscription: UserSubscription | null;
  allSubscriptions: UserSubscription[];
  consumeAiDailyQuota: () => Promise<{ count: number; limit: number }>;
  requestPremiumPlanUpgrade: (planTier: AiPlanTier) => Promise<void>;
  updateUserSubscriptionAdmin: (
    targetUid: string,
    planTier: AiPlanTier,
    status?: UserSubscription['status']
  ) => Promise<void>;

  // Toasts
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialVerify = useMemo(() => parseVerifyTokenFromLocation(), []);
  const initialReptileCode = useMemo(() => parseReptileFromLocation(), []);
  const [view, setView] = useState<AppView>(() =>
    initialVerify ? 'phygital' : initialReptileCode ? 'map' : 'home'
  );
  const [verifyTokenId, setVerifyTokenId] = useState<string | null>(initialVerify);
  const [startGateOpen, setStartGateOpen] = useState<boolean>(() => !initialVerify && !initialReptileCode);
  const [focusReptileCode, setFocusReptileCode] = useState<string | null>(initialReptileCode);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const [dbSeeded, setDbSeeded] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [mapSettings, setMapSettings] = useState<MapSettings>(DEFAULT_MAP_SETTINGS);
  const [localSandboxPreview, setLocalSandboxPreview] = useState(false);
  const [reptiles, setReptiles] = useState<Reptile[]>(INITIAL_REPTILES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [connectors, setConnectors] = useState<ApiConnector[]>(INITIAL_CONNECTORS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [phygitalCards, setPhygitalCards] = useState<PhygitalCard[]>(INITIAL_PHYGITAL_CARDS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Extended state
  const [brandSpec, setBrandSpec] = useState<BrandProductionSpec>(DEFAULT_BRAND_SPEC);
  const [fulfillmentConnectors, setFulfillmentConnectors] = useState<FulfillmentConnector[]>(
    INITIAL_FULFILLMENT_CONNECTORS
  );
  const [nfcTagDesigns, setNfcTagDesigns] = useState<NfcTagDesign[]>(INITIAL_NFC_TAG_DESIGNS);
  const [scoutDiscoveries, setScoutDiscoveries] = useState<ZooScoutDiscovery[]>(INITIAL_ZOO_DISCOVERIES);
  const [guardianPassports, setGuardianPassports] = useState<GuardianPassport[]>([]);
  const [mediaLicenses, setMediaLicenses] = useState<MediaLicenseRecord[]>(INITIAL_MEDIA_LICENSES);
  const [daoProposals, setDaoProposals] = useState<DaoProposal[]>(INITIAL_DAO_PROPOSALS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [votedProposals, setVotedProposals] = useState<Record<string, true>>({});
  const [approvalQueue, setApprovalQueue] = useState<ApprovalQueueItem[]>(INITIAL_APPROVAL_QUEUE);
  const [personalTasks, setPersonalTasks] = useState<PersonalCreatorTask[]>(INITIAL_PERSONAL_TASKS);
  const [zooPartnerEntries, setZooPartnerEntries] = useState<ZooPartnerEntry[]>(INITIAL_ZOO_PARTNER_ENTRIES);
  const [zooReservations, setZooReservations] = useState<ZooReservation[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteInterfaceConfig>(DEFAULT_SITE_CONFIG);
  const [outreachRecords, setOutreachRecords] = useState<OutreachRecord[]>([]);

  // Social community state
  const [publicProfiles, setPublicProfiles] = useState<PublicUserProfile[]>([]);
  const [myPublicProfile, setMyPublicProfile] = useState<PublicUserProfile | null>(null);
  const [userPhotos, setUserPhotos] = useState<UserPhoto[]>([]);
  const [photoCommentsByPhoto, setPhotoCommentsByPhoto] = useState<Record<string, PhotoComment[]>>({});
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);
  const [communityReports, setCommunityReports] = useState<CommunityReport[]>([]);

  // DilloMem AI Daily Quota & Premium Subscriptions
  const [myAiDailyCount, setMyAiDailyCount] = useState<number>(0);
  const [mySubscription, setMySubscription] = useState<UserSubscription | null>(null);
  const [allSubscriptions, setAllSubscriptions] = useState<UserSubscription[]>([]);

  const [web3Session, setWeb3Session] = useState<Web3SessionState>(() => {
    try {
      const raw = localStorage.getItem(WEB3_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Web3SessionState;
        if (parsed && typeof parsed.dcdMemcoinBalance === 'number') {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return {
      connected: false,
      mode: 'none',
      providerLabel: 'Niepołączony',
      address: '',
      dcdMemcoinBalance: 0,
      hasTokenGatePass: false,
    };
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          // Koszyk zawsze w cenach katalogu (seed): stare zapisy z inną ceną
          // są przeliczane, pozycje spoza katalogu znikają.
          return parsed.flatMap((item) => {
            const prod = INITIAL_PRODUCTS.find((p) => p.id === item.productId);
            if (!prod || !prod.isActive) return [];
            return [
              {
                ...item,
                name: prod.name,
                sku: prod.sku,
                pricePln: resolveProductVariantPrice(prod, item.variant),
                imageUrl: prod.imageUrl,
                patronageSharePct: 0,
              },
            ];
          });
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return [];
  });

  const [pushPermission, setPushPermission] = useState<PushPermissionState>(() => getBrowserPushPermission());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const seenNotifIdsRef = useRef<Record<string, true>>({});
  const notifBootstrappedRef = useRef(false);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 5200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WEB3_STORAGE_KEY, JSON.stringify(web3Session));
    } catch {
      // Ignore quota
    }
  }, [web3Session]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (/^#[0-9A-Fa-f]{6}$/.test(siteConfig.accentColorHex)) {
      document.documentElement.style.setProperty('--color-accent', siteConfig.accentColorHex);
    }
  }, [siteConfig.accentColorHex]);

  // Listen to browser navigation for /verify/:token_id
  useEffect(() => {
    const onPop = () => {
      const parsed = parseVerifyTokenFromLocation();
      if (parsed) {
        setVerifyTokenId(parsed);
        setView('phygital');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const clearVerifyToken = useCallback(() => {
    setVerifyTokenId(null);
    if (window.location.pathname.startsWith('/verify/')) {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  const isBootstrappedAdmin = Boolean(
    user?.emailVerified && isBootstrappedAdminEmail(user?.email)
  );

  const isAdmin = isBootstrappedAdmin || isAdminDoc || profile?.role === 'admin';

  // Jump helper from Marketplace / DPP passport to a specific reptile pin on Live Map
  const jumpToReptileOnMap = useCallback((code: string) => {
    setFocusReptileCode(code);
    setView('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearFocusReptile = useCallback(() => setFocusReptileCode(null), []);

  // Load public catalog once (mapSettings, reptiles, products, daoProposals, mediaLicenses)
  const refreshPublicCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [settingsSnap, siteCfgSnap, reptilesSnap, productsSnap, daoSnap, licSnap] = await Promise.all([
        getDoc(doc(db, 'mapSettings', 'global')).catch(() => null),
        getDoc(doc(db, 'siteConfig', 'global')).catch(() => null),
        getDocs(query(collection(db, 'reptiles'), where('isPublic', '==', true), limit(60))).catch(() => null),
        getDocs(query(collection(db, 'products'), where('isActive', '==', true), limit(80))).catch(() => null),
        getDocs(query(collection(db, 'daoProposals'), where('status', '==', 'active'), limit(20))).catch(() => null),
        getDocs(query(collection(db, 'mediaLicenses'), where('attributionRequired', '==', true), limit(30))).catch(
          () => null
        ),
      ]);

      if (settingsSnap && settingsSnap.exists()) {
        setMapSettings(settingsSnap.data() as MapSettings);
      }
      if (siteCfgSnap && siteCfgSnap.exists()) {
        setSiteConfig({
          ...DEFAULT_SITE_CONFIG,
          ...(siteCfgSnap.data() as Omit<SiteInterfaceConfig, 'id'>),
          id: 'global',
        });
      }

      if (reptilesSnap && !reptilesSnap.empty) {
        setReptiles(
          reptilesSnap.docs.map((d) => ({
            ...(d.data() as Omit<Reptile, 'id'>),
            id: d.id,
          }))
        );
        setDbSeeded(true);
      } else {
        setReptiles(INITIAL_REPTILES);
      }

      if (productsSnap && !productsSnap.empty) {
        // Katalog kolekcji DCD (seed) zawsze widoczny w marketplace demo;
        // produkty z Firestore dokładamy/aktualizujemy po id, nigdy nie
        // zastępują całego katalogu (inaczej pusta/stara baza = 0 produktów).
        const remote = productsSnap.docs.map((d) => ({
          ...(d.data() as Omit<Product, 'id'>),
          id: d.id,
        }));
        // Jedno źródło prawdy dla katalogu kolekcji: seed wygrywa dla znanych id
        // (cena, grafika, opis, aktywność). Firestore dokłada tylko nowe produkty,
        // inaczej stara baza nadpisywała ceny i grafiki (np. 200 zł w karuzeli
        // i 450 zł w szczegółach tego samego modelu).
        const byId = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
        for (const p of remote) {
          if (p && p.name && p.category && !byId.has(p.id)) {
            byId.set(p.id, { ...p, patronageSharePct: 0 } as Product);
          }
        }
        setProducts(Array.from(byId.values()));
        setDbSeeded(true);
      } else {
        setProducts(INITIAL_PRODUCTS);
      }

      if (daoSnap && !daoSnap.empty) {
        setDaoProposals(
          daoSnap.docs.map((d) => ({
            ...(d.data() as Omit<DaoProposal, 'id'>),
            id: d.id,
          }))
        );
      } else {
        setDaoProposals(INITIAL_DAO_PROPOSALS);
      }

      if (licSnap && !licSnap.empty) {
        setMediaLicenses(
          licSnap.docs.map((d) => ({
            ...(d.data() as Omit<MediaLicenseRecord, 'id'>),
            id: d.id,
          }))
        );
      } else {
        setMediaLicenses(INITIAL_MEDIA_LICENSES);
      }
    } catch (err) {
      if (isQuotaError(err)) setQuotaExceeded(true);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadScopedUserPhotos = useCallback(
    async (viewerUid: string | null, adminFlag: boolean, acceptedFriendUids: string[]) => {
      if (!viewerUid) {
        setUserPhotos([]);
        return;
      }
      try {
        const merged: Record<string, UserPhoto> = {};
        if (adminFlag) {
          const allSnap = await getDocs(query(collection(db, 'userPhotos'), limit(80))).catch(() => null);
          if (allSnap) {
            for (const d of allSnap.docs) {
              const raw = d.data() as Omit<UserPhoto, 'id'>;
              merged[d.id] = {
                ...raw,
                id: d.id,
                ownerName: resolveCommunityNickname(raw.ownerName, raw.ownerUid),
                ownerAvatarUrl: resolveCommunityAvatar(raw.ownerAvatarUrl, raw.ownerUid),
              };
            }
          }
        } else {
          const uniqueFriends = Array.from(
            new Set(acceptedFriendUids.filter((fid) => fid && fid !== viewerUid))
          );
          const chunks: string[][] = [];
          for (let i = 0; i < uniqueFriends.length; i += 10) {
            chunks.push(uniqueFriends.slice(i, i + 10));
          }
          const snaps = await Promise.all([
            getDocs(query(collection(db, 'userPhotos'), where('ownerUid', '==', viewerUid), limit(40))).catch(
              () => null
            ),
            ...chunks.map((chunk) =>
              getDocs(query(collection(db, 'userPhotos'), where('ownerUid', 'in', chunk), limit(40))).catch(
                () => null
              )
            ),
          ]);
          for (const snap of snaps) {
            if (!snap) continue;
            for (const d of snap.docs) {
              const raw = d.data() as Omit<UserPhoto, 'id'>;
              merged[d.id] = {
                ...raw,
                id: d.id,
                ownerName: resolveCommunityNickname(raw.ownerName, raw.ownerUid),
                ownerAvatarUrl: resolveCommunityAvatar(raw.ownerAvatarUrl, raw.ownerUid),
              };
            }
          }
        }
        const sorted = Object.values(merged).sort((a, b) => {
          const ta =
            typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt
              ? a.createdAt.seconds
              : 0;
          const tb =
            typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt
              ? b.createdAt.seconds
              : 0;
          return tb - ta;
        });
        setUserPhotos(sorted);
      } catch (err) {
        if (isQuotaError(err)) setQuotaExceeded(true);
      }
    },
    []
  );

  const acceptedFriendKey = useMemo(() => {
    if (!user?.uid) return '';
    return Array.from(
      new Set(
        friendships
          .filter((f) => f.status === 'accepted')
          .map((f) => (f.userA === user.uid ? f.userB : f.userA))
          .filter((fid) => Boolean(fid) && fid !== user.uid)
      )
    )
      .sort()
      .join(',');
  }, [friendships, user?.uid]);

  const refreshSocialData = useCallback(async () => {
    try {
      const profilesSnap = await getDocs(
        query(
          collection(db, 'publicProfiles'),
          where('commentPolicy', 'in', ['wszyscy', 'tylko_znajomi', 'wylaczone']),
          limit(80)
        )
      ).catch(() => null);

      if (profilesSnap) {
        const list = profilesSnap.docs.map((d) => {
          const raw = d.data() as Omit<PublicUserProfile, 'uid'>;
          return {
            ...raw,
            uid: d.id,
            displayName: resolveCommunityNickname(raw.displayName, d.id),
            avatarUrl: resolveCommunityAvatar(raw.avatarUrl, d.id),
          };
        });
        setPublicProfiles(list);
      }

      const friendIds = acceptedFriendKey ? acceptedFriendKey.split(',').filter(Boolean) : [];
      await loadScopedUserPhotos(user?.uid || null, isAdmin, friendIds);
    } catch (err) {
      if (isQuotaError(err)) setQuotaExceeded(true);
    }
  }, [acceptedFriendKey, isAdmin, loadScopedUserPhotos, user?.uid]);

  useEffect(() => {
    void refreshPublicCatalog();
  }, [refreshPublicCatalog]);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      notifBootstrappedRef.current = false;
      seenNotifIdsRef.current = {};

      if (!firebaseUser) {
        setProfile(null);
        setMyPublicProfile(null);
        setUserPhotos([]);
        setPhotoCommentsByPhoto({});
        setCommunityReports([]);
        setMyAiDailyCount(0);
        setMySubscription(null);
        setAllSubscriptions([]);
        setIsAdminDoc(false);
        setOrders([]);
        setAllUsers([]);
        setNotifications([]);
        setGuardianPassports([]);
        setZooReservations([]);
        setFriendships([]);
        setDirectMessages([]);
        setAuditLogs([]);
        setOutreachRecords([]);
        setPhygitalCards(INITIAL_PHYGITAL_CARDS);
        setConnectors(INITIAL_CONNECTORS);
        setAuthReady(true);
        return;
      }

      const uid = firebaseUser.uid;
      const isBootstrap =
        Boolean(firebaseUser.emailVerified) && isBootstrappedAdminEmail(firebaseUser.email);

      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid)).catch(() => null);
        let hasAdminDoc = Boolean(adminSnap?.exists());
        if (isBootstrap && !hasAdminDoc && firebaseUser.email) {
          await setDoc(doc(db, 'admins', uid), {
            uid,
            email: firebaseUser.email.slice(0, 160),
            grantedBy: uid,
            createdAt: serverTimestamp(),
          }).catch(() => {});
          hasAdminDoc = true;
        }
        setIsAdminDoc(hasAdminDoc);

        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);

        let resolvedDisplayName = (
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Użytkownik'
        ).slice(0, 120);

        if (userSnap.exists()) {
          const loaded = userSnap.data() as UserProfile;
          resolvedDisplayName = loaded.displayName || resolvedDisplayName;
          const userPatch: Record<string, unknown> = {};
          let nextProfile: UserProfile = loaded;
          if (isBootstrap && loaded.role !== 'admin') {
            userPatch.role = 'admin';
            nextProfile = { ...nextProfile, role: 'admin' };
          }
          if (isBootstrap && !loaded.facebookUrl) {
            userPatch.facebookUrl = CREATOR_FACEBOOK_URL;
            nextProfile = { ...nextProfile, facebookUrl: CREATOR_FACEBOOK_URL };
          }
          if (Object.keys(userPatch).length > 0) {
            await updateDoc(userRef, { ...userPatch, updatedAt: serverTimestamp() }).catch(() => {});
          }
          setProfile(nextProfile);
        } else if (firebaseUser.emailVerified && firebaseUser.email) {
          const initialRole: UserRole = isBootstrap || hasAdminDoc ? 'admin' : 'client';
          const initialFb = isBootstrap ? CREATOR_FACEBOOK_URL : '';
          const newProfile = {
            uid,
            email: firebaseUser.email.slice(0, 160),
            displayName: resolvedDisplayName,
            ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL.slice(0, 500) } : {}),
            role: initialRole,
            pushEnabled: getBrowserPushPermission() === 'granted',
            phone: '',
            shippingAddress: '',
            ...(initialFb ? { facebookUrl: initialFb } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          setProfile({
            uid,
            email: newProfile.email,
            displayName: newProfile.displayName,
            photoURL: firebaseUser.photoURL || undefined,
            role: initialRole,
            pushEnabled: newProfile.pushEnabled,
            phone: '',
            shippingAddress: '',
            ...(initialFb ? { facebookUrl: initialFb } : {}),
          });
        }

        // Hydrate or bootstrap non-PII public social profile (strictly pseudonym + crocodile meme avatar)
        const pubRef = doc(db, 'publicProfiles', uid);
        const pubSnap = await getDoc(pubRef).catch(() => null);
        if (pubSnap && pubSnap.exists()) {
          let loadedPub = { ...(pubSnap.data() as Omit<PublicUserProfile, 'uid'>), uid };
          const pubPatch: Record<string, unknown> = {};
          const knownPrivate = firebaseUser.displayName || resolvedDisplayName || firebaseUser.email || '';

          if (isLikelyRealPersonName(loadedPub.displayName, knownPrivate)) {
            const safeNick = generateCrocPseudonymForSeed(uid);
            loadedPub = { ...loadedPub, displayName: safeNick };
            pubPatch.displayName = safeNick;
          }
          if (!loadedPub.avatarUrl || loadedPub.avatarUrl.includes('googleusercontent.com') || loadedPub.avatarUrl.includes('ggpht.com')) {
            const memeAvatar = pickCrocMemeAvatarForSeed(uid);
            loadedPub = { ...loadedPub, avatarUrl: memeAvatar };
            pubPatch.avatarUrl = memeAvatar;
          }
          if (isBootstrap && !loadedPub.facebookUrl) {
            loadedPub = { ...loadedPub, facebookUrl: CREATOR_FACEBOOK_URL };
            pubPatch.facebookUrl = CREATOR_FACEBOOK_URL;
          }
          if (Object.keys(pubPatch).length > 0) {
            await updateDoc(pubRef, {
              ...pubPatch,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
          }
          setMyPublicProfile(loadedPub);
          setPublicProfiles((prev) => {
            const existsIdx = prev.findIndex((p) => p.uid === uid);
            if (existsIdx >= 0) {
              const next = [...prev];
              next[existsIdx] = loadedPub;
              return next;
            }
            return [loadedPub, ...prev];
          });
        } else if (firebaseUser.emailVerified) {
          const initialPub: PublicUserProfile = {
            uid,
            displayName: generateCrocPseudonymForSeed(uid),
            avatarUrl: pickCrocMemeAvatarForSeed(uid),
            bio: 'Członek społeczności DCD · DilloCrocodillo.',
            commentPolicy: 'wszyscy',
            city: '',
            favoriteSpecies: 'Crocodylus niloticus',
            ...(isBootstrap ? { facebookUrl: CREATOR_FACEBOOK_URL } : {}),
          };
          await setDoc(pubRef, {
            ...initialPub,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setMyPublicProfile(initialPub);
          setPublicProfiles((prev) => (prev.some((p) => p.uid === uid) ? prev : [initialPub, ...prev]));
        }
      } catch (err) {
        if (isQuotaError(err)) {
          setQuotaExceeded(true);
        } else {
          console.error('Błąd ładowania profilu:', err);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // Load user-scoped orders, phygital cards, guardian passports & admin collections
  const loadScopedCollections = useCallback(async (uid: string, adminFlag: boolean) => {
    try {
      // Phygital cards
      if (adminFlag) {
        const allCardsSnap = await getDocs(query(collection(db, 'phygitalCards'), limit(100)));
        if (!allCardsSnap.empty) {
          setPhygitalCards(
            allCardsSnap.docs.map((d) => ({ ...(d.data() as Omit<PhygitalCard, 'id'>), id: d.id }))
          );
          setDbSeeded(true);
        } else {
          setPhygitalCards(INITIAL_PHYGITAL_CARDS);
        }
      } else {
        const [ownedSnap, unclaimedSnap] = await Promise.all([
          getDocs(query(collection(db, 'phygitalCards'), where('ownerId', '==', uid), limit(50))),
          getDocs(query(collection(db, 'phygitalCards'), where('status', '==', 'unclaimed'), limit(25))),
        ]);
        const merged: Record<string, PhygitalCard> = {};
        for (const d of ownedSnap.docs) {
          merged[d.id] = { ...(d.data() as Omit<PhygitalCard, 'id'>), id: d.id };
        }
        for (const d of unclaimedSnap.docs) {
          merged[d.id] = { ...(d.data() as Omit<PhygitalCard, 'id'>), id: d.id };
        }
        const list = Object.values(merged);
        setPhygitalCards(list.length > 0 ? list : INITIAL_PHYGITAL_CARDS);
      }

      // Orders
      const ordersQuery = adminFlag
        ? query(collection(db, 'orders'), limit(100))
        : query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
      const ordersSnap = await getDocs(ordersQuery);
      const mappedOrders = ordersSnap.docs
        .map((d) => ({ ...(d.data() as Omit<Order, 'id'>), id: d.id }))
        .sort((a, b) => {
          const ta = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
          const tb = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
          return tb - ta;
        });
      setOrders(mappedOrders);

      // Guardian Passports (strictly owner or Admin)
      const guardQuery = adminFlag
        ? query(collection(db, 'guardianPassports'), limit(60))
        : query(collection(db, 'guardianPassports'), where('guardianUserId', '==', uid), limit(40));
      const guardSnap = await getDocs(guardQuery).catch(() => null);
      if (guardSnap) {
        setGuardianPassports(
          guardSnap.docs.map((d) => ({ ...(d.data() as Omit<GuardianPassport, 'id'>), id: d.id }))
        );
      }

      // Digital Zoo Reservations & Trip Plans (owner or Admin)
      const zooResQuery = adminFlag
        ? query(collection(db, 'zooReservations'), limit(80))
        : query(collection(db, 'zooReservations'), where('userId', '==', uid), limit(50));
      const zooResSnap = await getDocs(zooResQuery).catch(() => null);
      if (zooResSnap) {
        const mappedRes = zooResSnap.docs
          .map((d) => ({ ...(d.data() as Omit<ZooReservation, 'id'>), id: d.id }))
          .sort((a, b) => {
            const ta =
              typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt
                ? a.createdAt.seconds
                : 0;
            const tb =
              typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt
                ? b.createdAt.seconds
                : 0;
            return tb - ta;
          });
        setZooReservations(mappedRes);
      }

      // Friendships & Direct Messages for current user
      const [frASnap, frBSnap, dmSentSnap, dmRecvSnap] = await Promise.all([
        getDocs(query(collection(db, 'friendships'), where('userA', '==', uid), limit(80))).catch(() => null),
        getDocs(query(collection(db, 'friendships'), where('userB', '==', uid), limit(80))).catch(() => null),
        getDocs(query(collection(db, 'directMessages'), where('senderId', '==', uid), limit(120))).catch(() => null),
        getDocs(query(collection(db, 'directMessages'), where('recipientId', '==', uid), limit(120))).catch(() => null),
      ]);

      const mergedFr: Record<string, FriendshipRecord> = {};
      for (const snap of [frASnap, frBSnap]) {
        if (!snap) continue;
        for (const d of snap.docs) {
          mergedFr[d.id] = { ...(d.data() as Omit<FriendshipRecord, 'id'>), id: d.id };
        }
      }
      setFriendships(Object.values(mergedFr));

      const mergedDm: Record<string, DirectMessage> = {};
      for (const snap of [dmSentSnap, dmRecvSnap]) {
        if (!snap) continue;
        for (const d of snap.docs) {
          mergedDm[d.id] = { ...(d.data() as Omit<DirectMessage, 'id'>), id: d.id };
        }
      }
      setDirectMessages(
        Object.values(mergedDm).sort((a, b) => {
          const ta =
            typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
          const tb =
            typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
          return ta - tb;
        })
      );

      // DilloMem AI daily usage & subscription state for current user
      const dateKey = getTodayDateKey();
      const [usageSnap, subSnap] = await Promise.all([
        getDoc(doc(db, 'aiDailyUsage', `${uid}__${dateKey}`)).catch(() => null),
        getDoc(doc(db, 'userSubscriptions', uid)).catch(() => null),
      ]);
      if (usageSnap?.exists()) {
        const uData = usageSnap.data() as { count?: number };
        setMyAiDailyCount(typeof uData.count === 'number' ? uData.count : 0);
      } else {
        setMyAiDailyCount(0);
      }
      if (subSnap?.exists()) {
        setMySubscription({ ...(subSnap.data() as Omit<UserSubscription, 'uid'>), uid: subSnap.id });
      } else {
        setMySubscription(null);
      }

      // Admin-only collections
      if (adminFlag) {
        const [
          connSnap,
          usersSnap,
          allReptilesSnap,
          allProductsSnap,
          seedSnap,
          brandSnap,
          fulfillSnap,
          nfcDesSnap,
          scoutSnap,
          allDaoSnap,
          allLicSnap,
          auditSnap,
          approvalSnap,
          personalSnap,
          zooPartnerSnap,
          outreachSnap,
          communityReportsSnap,
          allSubsSnap,
          catalogClearedSnap,
        ] = await Promise.all([
          getDocs(query(collection(db, 'apiConnectors'), limit(30))),
          getDocs(query(collection(db, 'users'), limit(100))),
          getDocs(query(collection(db, 'reptiles'), limit(100))),
          getDocs(query(collection(db, 'products'), limit(200))),
          getDoc(doc(db, 'meta', 'seed_v1')).catch(() => null),
          getDoc(doc(db, 'brandSpecs', 'global')).catch(() => null),
          getDocs(query(collection(db, 'fulfillmentConnectors'), limit(20))).catch(() => null),
          getDocs(query(collection(db, 'nfcTagDesigns'), limit(30))).catch(() => null),
          getDocs(query(collection(db, 'scoutDiscoveries'), limit(30))).catch(() => null),
          getDocs(query(collection(db, 'daoProposals'), limit(25))).catch(() => null),
          getDocs(query(collection(db, 'mediaLicenses'), limit(40))).catch(() => null),
          getDocs(query(collection(db, 'auditLogs'), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'approvalQueue'), limit(60))).catch(() => null),
          getDocs(query(collection(db, 'personalTasks'), limit(60))).catch(() => null),
          getDocs(query(collection(db, 'zooPartnerEntries'), limit(60))).catch(() => null),
          getDocs(query(collection(db, 'outreachRecords'), limit(80))).catch(() => null),
          getDocs(query(collection(db, 'communityReports'), limit(80))).catch(() => null),
          getDocs(query(collection(db, 'userSubscriptions'), limit(100))).catch(() => null),
          getDoc(doc(db, 'meta', 'catalog_cleared_v1')).catch(() => null),
        ]);

        if (!connSnap.empty) {
          setConnectors(connSnap.docs.map((d) => ({ ...(d.data() as Omit<ApiConnector, 'id'>), id: d.id })));
        } else {
          setConnectors(INITIAL_CONNECTORS);
        }
        setAllUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
        if (!allReptilesSnap.empty) {
          setReptiles(allReptilesSnap.docs.map((d) => ({ ...(d.data() as Omit<Reptile, 'id'>), id: d.id })));
        }
        if (catalogClearedSnap && !catalogClearedSnap.exists()) {
          if (!allProductsSnap.empty) {
            const clearBatch = writeBatch(db);
            allProductsSnap.docs.forEach((d) => clearBatch.delete(d.ref));
            clearBatch.set(doc(db, 'meta', 'catalog_cleared_v1'), {
              seeded: true,
              version: 'clear-v1',
              createdAt: serverTimestamp(),
            });
            await clearBatch.commit().catch(() => {});
          } else {
            await setDoc(doc(db, 'meta', 'catalog_cleared_v1'), {
              seeded: true,
              version: 'clear-v1',
              createdAt: serverTimestamp(),
            }).catch(() => {});
          }
          setProducts([]);
        } else if (!allProductsSnap.empty) {
          const byId = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
          for (const d of allProductsSnap.docs) {
            if (!byId.has(d.id)) byId.set(d.id, { ...(d.data() as Omit<Product, 'id'>), id: d.id, patronageSharePct: 0 });
          }
          setProducts(Array.from(byId.values()));
        } else {
          setProducts([]);
        }
        if (seedSnap?.exists()) {
          setDbSeeded(true);
        }
        if (brandSnap?.exists()) {
          setBrandSpec({ ...(brandSnap.data() as Omit<BrandProductionSpec, 'id'>), id: brandSnap.id });
        }
        if (fulfillSnap && !fulfillSnap.empty) {
          setFulfillmentConnectors(
            fulfillSnap.docs.map((d) => ({ ...(d.data() as Omit<FulfillmentConnector, 'id'>), id: d.id }))
          );
        }
        if (nfcDesSnap && !nfcDesSnap.empty) {
          setNfcTagDesigns(
            nfcDesSnap.docs.map((d) => ({ ...(d.data() as Omit<NfcTagDesign, 'id'>), id: d.id }))
          );
        }
        if (scoutSnap && !scoutSnap.empty) {
          setScoutDiscoveries(
            scoutSnap.docs.map((d) => ({ ...(d.data() as Omit<ZooScoutDiscovery, 'id'>), id: d.id }))
          );
        }
        if (allDaoSnap && !allDaoSnap.empty) {
          setDaoProposals(allDaoSnap.docs.map((d) => ({ ...(d.data() as Omit<DaoProposal, 'id'>), id: d.id })));
        }
        if (allLicSnap && !allLicSnap.empty) {
          setMediaLicenses(
            allLicSnap.docs.map((d) => ({ ...(d.data() as Omit<MediaLicenseRecord, 'id'>), id: d.id }))
          );
        }
        if (auditSnap && !auditSnap.empty) {
          setAuditLogs(
            auditSnap.docs
              .map((d) => ({ ...(d.data() as Omit<AuditLogEntry, 'id'>), id: d.id }))
              .sort((a, b) => {
                const ta = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
                const tb = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
                return tb - ta;
              })
          );
        }
        if (approvalSnap && !approvalSnap.empty) {
          setApprovalQueue(
            approvalSnap.docs.map((d) => ({ ...(d.data() as Omit<ApprovalQueueItem, 'id'>), id: d.id }))
          );
        }
        if (personalSnap && !personalSnap.empty) {
          setPersonalTasks(
            personalSnap.docs.map((d) => ({ ...(d.data() as Omit<PersonalCreatorTask, 'id'>), id: d.id }))
          );
        }
        if (zooPartnerSnap && !zooPartnerSnap.empty) {
          setZooPartnerEntries(
            zooPartnerSnap.docs.map((d) => ({ ...(d.data() as Omit<ZooPartnerEntry, 'id'>), id: d.id }))
          );
        }
        if (outreachSnap && !outreachSnap.empty) {
          setOutreachRecords(
            outreachSnap.docs
              .map((d) => ({ ...(d.data() as Omit<OutreachRecord, 'id'>), id: d.id }))
              .sort((a, b) => {
                const ta = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
                const tb = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
                return tb - ta;
              })
          );
        }
        if (communityReportsSnap) {
          setCommunityReports(
            communityReportsSnap.docs
              .map((d) => ({ ...(d.data() as Omit<CommunityReport, 'id'>), id: d.id }))
              .sort((a, b) => {
                const ta = typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
                const tb = typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
                return tb - ta;
              })
          );
        }
        if (allSubsSnap) {
          setAllSubscriptions(
            allSubsSnap.docs.map((d) => ({
              ...(d.data() as Omit<UserSubscription, 'uid'>),
              uid: d.id,
            }))
          );
        }
      }
    } catch (err) {
      if (isQuotaError(err)) {
        setQuotaExceeded(true);
      } else {
        handleFirestoreError(err, OperationType.LIST, 'scoped_collections');
      }
    }
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady) return;
    void refreshSocialData();
    if (!uid) return;
    void loadScopedCollections(uid, isAdmin).catch((e) => console.error(e));
  }, [authReady, uid, isAdmin, loadScopedCollections, refreshSocialData]);

  // Live real-time listener ONLY for the authenticated user's notifications (order status push!)
  useEffect(() => {
    if (!authReady || !uid) return;
    const notifQuery = query(collection(db, 'notifications'), where('userId', '==', uid), limit(30));
    const unsub = onSnapshot(
      notifQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Omit<AppNotification, 'id'>), id: d.id }))
          .sort((a, b) => {
            const ta =
              typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt
                ? a.createdAt.seconds
                : Date.now() / 1000;
            const tb =
              typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt
                ? b.createdAt.seconds
                : Date.now() / 1000;
            return tb - ta;
          });

        if (notifBootstrappedRef.current) {
          for (const item of list) {
            if (!seenNotifIdsRef.current[item.id] && !item.read) {
              pushToast(item.title, item.body, 'info');
              sendBrowserPushNotification(item.title, item.body);
            }
          }
        }
        for (const item of list) {
          seenNotifIdsRef.current[item.id] = true;
        }
        notifBootstrappedRef.current = true;
        setNotifications(list);
      },
      (error) => {
        if (isQuotaError(error)) {
          setQuotaExceeded(true);
        } else {
          console.error('Błąd subskrypcji powiadomień:', error);
        }
      }
    );
    return unsub;
  }, [authReady, uid, pushToast]);

  // Live listener for incoming Direct Messages
  useEffect(() => {
    if (!authReady || !uid) return;
    const dmIncomingQuery = query(collection(db, 'directMessages'), where('recipientId', '==', uid), limit(100));
    const unsub = onSnapshot(
      dmIncomingQuery,
      (snap) => {
        const incomingList = snap.docs.map((d) => ({
          ...(d.data() as Omit<DirectMessage, 'id'>),
          id: d.id,
        }));
        setDirectMessages((prev) => {
          const map = new Map<string, DirectMessage>();
          for (const m of prev) map.set(m.id, m);
          for (const m of incomingList) map.set(m.id, m);
          return Array.from(map.values()).sort((a, b) => {
            const ta =
              typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt
                ? a.createdAt.seconds
                : typeof a.createdAt === 'string'
                ? new Date(a.createdAt).getTime() / 1000
                : Date.now() / 1000;
            const tb =
              typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt
                ? b.createdAt.seconds
                : typeof b.createdAt === 'string'
                ? new Date(b.createdAt).getTime() / 1000
                : Date.now() / 1000;
            return ta - tb;
          });
        });
      },
      () => {}
    );
    return unsub;
  }, [authReady, uid]);

  // Live listener for incoming Friend Requests
  useEffect(() => {
    if (!authReady || !uid) return;
    const frIncomingQuery = query(collection(db, 'friendships'), where('recipientId', '==', uid), limit(80));
    const unsub = onSnapshot(
      frIncomingQuery,
      (snap) => {
        const incomingList = snap.docs.map((d) => ({
          ...(d.data() as Omit<FriendshipRecord, 'id'>),
          id: d.id,
        }));
        setFriendships((prev) => {
          const map = new Map<string, FriendshipRecord>();
          for (const f of prev) map.set(f.id, f);
          for (const f of incomingList) map.set(f.id, f);
          return Array.from(map.values());
        });
      },
      () => {}
    );
    return unsub;
  }, [authReady, uid]);

  const refreshAdminData = useCallback(async () => {
    if (!user?.uid) return;
    await loadScopedCollections(user.uid, isAdmin);
  }, [user?.uid, isAdmin, loadScopedCollections]);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Zalogowano pomyślnie', 'Witaj w ekosystemie DCD · DilloCrocodillo.', 'success');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nie udało się zalogować przez Google.';
      if (!msg.includes('popup-closed-by-user')) {
        pushToast('Błąd logowania', msg, 'error');
      }
      return false;
    }
  }, [pushToast]);

  const signInWithSocial = useCallback(
    async (provider: typeof googleProvider | typeof facebookProvider | typeof appleProvider, label: string): Promise<boolean> => {
      try {
        await signInWithPopup(auth, provider);
        pushToast('Zalogowano pomyślnie', 'Witaj w ekosystemie DCD · DilloCrocodillo.', 'success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Nie udało się zalogować przez ${label}.`;
        if (!msg.includes('popup-closed-by-user')) {
          pushToast('Błąd logowania', msg, 'error');
        }
        return false;
      }
    },
    [pushToast]
  );
  const signInWithFacebook = useCallback(
    () => signInWithSocial(facebookProvider, 'Facebook'),
    [signInWithSocial]
  );
  const signInWithApple = useCallback(
    () => signInWithSocial(appleProvider, 'Apple'),
    [signInWithSocial]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setView('home');
    setStartGateOpen(true);
    pushToast('Wylogowano', 'Sesja została zakończona.', 'info');
  }, [pushToast]);

  const updateOwnProfile = useCallback(
    async (patch: {
      displayName?: string;
      firstName?: string;
      lastName?: string;
      phone?: string;
      shippingAddress?: string;
      facebookUrl?: string;
      country?: string;
      region?: string;
      city?: string;
      birthDate?: string;
      birthDateVerified?: boolean;
      gender?: CommunityGender;
    }) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      const path = `users/${user.uid}`;
      try {
        const cleanFirst =
          patch.firstName !== undefined ? patch.firstName.trim().slice(0, 80) : profile?.firstName || '';
        const cleanLast =
          patch.lastName !== undefined ? patch.lastName.trim().slice(0, 80) : profile?.lastName || '';
        const combinedNames = `${cleanFirst} ${cleanLast}`.trim();
        const resolvedDisplay =
          patch.displayName !== undefined
            ? patch.displayName.trim().slice(0, 120) || combinedNames || profile?.displayName || 'Klient'
            : combinedNames || profile?.displayName || 'Klient';
        const cleanPhone =
          patch.phone !== undefined ? patch.phone.trim().slice(0, 40) : profile?.phone || '';
        const cleanShipping =
          patch.shippingAddress !== undefined
            ? patch.shippingAddress.trim().slice(0, 300)
            : profile?.shippingAddress || '';
        const cleanFb =
          patch.facebookUrl !== undefined
            ? sanitizeExternalUrl(patch.facebookUrl)
            : profile?.facebookUrl || '';
        const cleanCountry =
          patch.country !== undefined ? patch.country.trim().slice(0, 80) : profile?.country;
        const cleanRegion =
          patch.region !== undefined ? patch.region.trim().slice(0, 80) : profile?.region;
        const cleanCity =
          patch.city !== undefined ? patch.city.trim().slice(0, 80) : profile?.city;
        const cleanBirthDate =
          patch.birthDate !== undefined ? patch.birthDate.trim().slice(0, 20) : profile?.birthDate;
        const cleanBirthDateVerified =
          patch.birthDateVerified !== undefined
            ? Boolean(patch.birthDateVerified)
            : profile?.birthDateVerified;
        const cleanGender =
          patch.gender === 'mezczyzna' || patch.gender === 'kobieta'
            ? patch.gender
            : profile?.gender;

        const clean = stripUndefined({
          displayName: resolvedDisplay,
          firstName: cleanFirst,
          lastName: cleanLast,
          phone: cleanPhone,
          shippingAddress: cleanShipping,
          facebookUrl: cleanFb,
          country: cleanCountry,
          region: cleanRegion,
          city: cleanCity,
          birthDate: cleanBirthDate,
          birthDateVerified: cleanBirthDateVerified,
          gender: cleanGender,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.uid), clean);
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                displayName: resolvedDisplay,
                firstName: cleanFirst,
                lastName: cleanLast,
                phone: cleanPhone,
                shippingAddress: cleanShipping,
                facebookUrl: cleanFb,
                ...(cleanCountry !== undefined ? { country: cleanCountry } : {}),
                ...(cleanRegion !== undefined ? { region: cleanRegion } : {}),
                ...(cleanCity !== undefined ? { city: cleanCity } : {}),
                ...(cleanBirthDate !== undefined ? { birthDate: cleanBirthDate } : {}),
                ...(cleanBirthDateVerified !== undefined
                  ? { birthDateVerified: cleanBirthDateVerified }
                  : {}),
                ...(cleanGender !== undefined ? { gender: cleanGender } : {}),
              }
            : prev
        );
        pushToast('Zapisano profil', 'Dane osobowe, kontaktowe i weryfikacja profilu zostały zaktualizowane.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user?.uid, profile, pushToast]
  );

  const logAuditEvent = useCallback(
    async (action: string, targetType: string, targetId: string, summary: string) => {
      if (!user?.email || !isAdmin) return;
      const logId = makeDocId('aud');
      const payload = {
        actorEmail: user.email.slice(0, 160),
        action: action.slice(0, 80),
        targetType: targetType.slice(0, 64),
        targetId: targetId.slice(0, 80),
        summary: summary.slice(0, 320),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'auditLogs', logId), payload).catch(() => {});
      setAuditLogs((prev) => [
        { ...payload, id: logId, createdAt: new Date().toISOString() },
        ...prev.slice(0, 49),
      ]);
    },
    [user?.email, isAdmin]
  );

  // Explicit one-click Admin seeding (never automatic on mount; safe & idempotent on re-run)
  const seedDatabase = useCallback(async () => {
    if (!user?.uid || !isAdmin) {
      pushToast('Brak uprawnień', 'Inicjalizację bazy może wykonać wyłącznie Administrator.', 'error');
      return;
    }
    try {
      const [
        mapSnap,
        brandSnap,
        reptilesSnap,
        productsSnap,
        connectorsSnap,
        fulfillSnap,
        cardsSnap,
        nfcDesSnap,
        scoutSnap,
        licensesSnap,
        daoSnap,
        zooPartnerSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'mapSettings', 'global')).catch(() => null),
        getDoc(doc(db, 'brandSpecs', 'global')).catch(() => null),
        getDocs(query(collection(db, 'reptiles'), limit(200))),
        getDocs(query(collection(db, 'products'), limit(200))),
        getDocs(query(collection(db, 'apiConnectors'), limit(100))),
        getDocs(query(collection(db, 'fulfillmentConnectors'), limit(100))),
        getDocs(query(collection(db, 'phygitalCards'), limit(200))),
        getDocs(query(collection(db, 'nfcTagDesigns'), limit(100))),
        getDocs(query(collection(db, 'scoutDiscoveries'), limit(100))),
        getDocs(query(collection(db, 'mediaLicenses'), limit(100))),
        getDocs(query(collection(db, 'daoProposals'), limit(100))),
        getDocs(query(collection(db, 'zooPartnerEntries'), limit(100))),
      ]);

      const existingReptilesMap = new Map(reptilesSnap.docs.map((d) => [d.id, d.data() as Record<string, unknown>]));
      const existingProductIds = new Set(productsSnap.docs.map((d) => d.id));
      const existingConnectorIds = new Set(connectorsSnap.docs.map((d) => d.id));
      const existingFulfillIds = new Set(fulfillSnap.docs.map((d) => d.id));
      const existingCardIds = new Set(cardsSnap.docs.map((d) => d.id));
      const existingNfcDesIds = new Set(nfcDesSnap.docs.map((d) => d.id));
      const existingScoutIds = new Set(scoutSnap.docs.map((d) => d.id));
      const existingLicenseIds = new Set(licensesSnap.docs.map((d) => d.id));
      const existingDaoIds = new Set(daoSnap.docs.map((d) => d.id));
      const existingZooPartnerIds = new Set(zooPartnerSnap.docs.map((d) => d.id));

      const batch = writeBatch(db);
      let createdCount = 0;

      if (!mapSnap?.exists()) {
        batch.set(doc(db, 'mapSettings', 'global'), {
          ...DEFAULT_MAP_SETTINGS,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        createdCount += 1;
      }

      if (!brandSnap?.exists()) {
        const { id: _specId, ...specRest } = DEFAULT_BRAND_SPEC;
        batch.set(
          doc(db, 'brandSpecs', 'global'),
          stripUndefined({
            ...specRest,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      const reptileEnrichUpdates: Array<{ id: string; patch: Record<string, unknown> }> = [];
      for (const rep of INITIAL_REPTILES) {
        const { id, ...rest } = rep;
        const existingData = existingReptilesMap.get(id);
        if (!existingData) {
          batch.set(
            doc(db, 'reptiles', id),
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          createdCount += 1;
        } else {
          const patch: Record<string, unknown> = {};
          if (!existingData.lineage && rep.lineage) patch.lineage = rep.lineage;
          if (!existingData.historyBio && rep.historyBio) patch.historyBio = rep.historyBio;
          if (!existingData.relativesOrOffspring && rep.relativesOrOffspring) {
            patch.relativesOrOffspring = rep.relativesOrOffspring;
          }
          if (!existingData.galleryImages && rep.galleryImages) patch.galleryImages = rep.galleryImages;
          if (!existingData.popularZooSpecies && rep.popularZooSpecies) {
            patch.popularZooSpecies = rep.popularZooSpecies;
          }
          if (!existingData.streamUrl && rep.streamUrl) patch.streamUrl = rep.streamUrl;
          if (Object.keys(patch).length > 0) {
            reptileEnrichUpdates.push({ id, patch });
          }
        }
      }

      for (const prod of INITIAL_PRODUCTS) {
        if (existingProductIds.has(prod.id)) continue;
        const { id, ...rest } = prod;
        batch.set(
          doc(db, 'products', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const conn of INITIAL_CONNECTORS) {
        if (existingConnectorIds.has(conn.id)) continue;
        const { id, ...rest } = conn;
        batch.set(
          doc(db, 'apiConnectors', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const fc of INITIAL_FULFILLMENT_CONNECTORS) {
        if (existingFulfillIds.has(fc.id)) continue;
        const { id, ...rest } = fc;
        batch.set(
          doc(db, 'fulfillmentConnectors', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const card of INITIAL_PHYGITAL_CARDS) {
        if (existingCardIds.has(card.id)) continue;
        const { id, ...rest } = card;
        const signedHash = await computeDppHash({
          nfcUid: card.nfcUid,
          serialNumber: card.serialNumber,
          productSku: card.productSku,
          dropName: card.dropName,
        });
        batch.set(
          doc(db, 'phygitalCards', id),
          stripUndefined({
            ...rest,
            dppHash: signedHash,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const des of INITIAL_NFC_TAG_DESIGNS) {
        if (existingNfcDesIds.has(des.id)) continue;
        const { id, ...rest } = des;
        batch.set(
          doc(db, 'nfcTagDesigns', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const sc of INITIAL_ZOO_DISCOVERIES) {
        if (existingScoutIds.has(sc.id)) continue;
        const { id, ...rest } = sc;
        batch.set(
          doc(db, 'scoutDiscoveries', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const lic of INITIAL_MEDIA_LICENSES) {
        if (existingLicenseIds.has(lic.id)) continue;
        const { id, ...rest } = lic;
        batch.set(
          doc(db, 'mediaLicenses', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const prop of INITIAL_DAO_PROPOSALS) {
        if (existingDaoIds.has(prop.id)) continue;
        const { id, ...rest } = prop;
        batch.set(
          doc(db, 'daoProposals', id),
          stripUndefined({
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      for (const zpe of INITIAL_ZOO_PARTNER_ENTRIES) {
        if (existingZooPartnerIds.has(zpe.id)) continue;
        const { id, ...rest } = zpe;
        batch.set(
          doc(db, 'zooPartnerEntries', id),
          stripUndefined({
            ...rest,
            updatedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        createdCount += 1;
      }

      batch.set(doc(db, 'meta', 'seed_v1'), {
        seeded: true,
        version: 'v2-os',
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      if (reptileEnrichUpdates.length > 0) {
        await Promise.all(
          reptileEnrichUpdates.map(({ id, patch }) =>
            updateDoc(doc(db, 'reptiles', id), {
              ...patch,
              updatedAt: serverTimestamp(),
            }).catch(() => {})
          )
        );
      }

      setDbSeeded(true);
      await logAuditEvent(
        'SEED_DATABASE',
        'system',
        'seed_v1',
        `Zsynchronizowano bazę Firestore: dodano ${createdCount} brakujących rekordów i uzupełniono ${reptileEnrichUpdates.length} kart gadów.`
      );
      await refreshPublicCatalog();
      await loadScopedCollections(user.uid, true);
      pushToast(
        'Baza Firestore zaktualizowana',
        createdCount > 0
          ? `Dodano ${createdCount} brakujących rekordów bez naruszania istniejących danych.`
          : 'Wszystkie rekordy startowe znajdują się już w bazie Firestore.',
        'success'
      );
    } catch (err) {
      if (isQuotaError(err)) {
        setQuotaExceeded(true);
      } else {
        handleFirestoreError(err, OperationType.WRITE, 'seed_v1');
      }
    }
  }, [user?.uid, isAdmin, pushToast, refreshPublicCatalog, loadScopedCollections, logAuditEvent]);

  // Cart helpers with dynamic 30/40/200cm pricing
  const addToCart = useCallback(
    (product: Product, variant: string, qty = 1) => {
      const madeToOrder =
        product.dropName.includes('Limited Edition') || product.description.includes('na zamówienie');
      if (product.stock <= 0 && !madeToOrder) {
        pushToast('Brak w magazynie', `${product.name} jest obecnie wyprzedany.`, 'warning');
        return;
      }
      const maxQty = madeToOrder ? 10 : product.stock;
      const resolvedPrice = resolveProductVariantPrice(product, variant);
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id && i.variant === variant);
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(10, Math.min(maxQty, updated[idx].quantity + qty));
          updated[idx] = { ...updated[idx], pricePln: resolvedPrice, quantity: nextQty };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            sku: product.sku,
            name: product.name,
            variant,
            pricePln: resolvedPrice,
            quantity: Math.min(qty, maxQty),
            imageUrl: product.imageUrl,
            imageCrop: product.imageCrop,
            includesPhygitalNfc: product.includesPhygitalNfc,
            linkedReptileCode: product.linkedReptileCode,
            patronageSharePct: 0,
          },
        ];
      });
      pushToast('Dodano do koszyka', `${product.name} (${variant} · ${resolvedPrice} PLN)`, 'success');
    },
    [pushToast]
  );

  const updateCartQty = useCallback((productId: string, variant: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.variant === variant
            ? { ...item, quantity: Math.min(10, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((productId: string, variant: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.variant === variant)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((acc, item) => acc + item.pricePln * item.quantity, 0), [cart]);
  // Brak programu przekazywania środków na gady — zawsze 0.
  const cartPatronagePln = 0;

  // Place order with backend payment session + Firestore write + optional NFC tag issuance + $DCD bonus
  const placeOrder = useCallback(
    async (input: CheckoutInput): Promise<Order> => {
      if (!user?.uid) {
        throw new Error('Zaloguj się przez Google, aby złożyć zamówienie i śledzić jego status.');
      }
      if (cart.length === 0) {
        throw new Error('Koszyk jest pusty.');
      }

      const shippingCost = cartSubtotal >= 400 ? 0 : 19;
      const totalPln = cartSubtotal + shippingCost;
      const patronageAmountPln = 0;
      const orderNumber = `DC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const orderId = makeDocId('ord');

      const payRes = await fetch('/api/payments/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber,
          totalPln,
          paymentMethod: input.paymentMethod,
          customerEmail: input.customerEmail,
        }),
      });
      const payData = (await payRes.json()) as {
        ok: boolean;
        mode?: 'test_gateway' | 'stripe_checkout';
        paymentRef?: string;
        checkoutUrl?: string | null;
        message?: string;
      };
      if (!payRes.ok || !payData.ok || !payData.paymentRef) {
        throw new Error(payData.message || 'Bramka płatności odrzuciła inicjalizację sesji.');
      }

      const issuedNfcCodes: string[] = [];
      const availableUnclaimed = phygitalCards.filter((c) => c.status === 'unclaimed');
      for (const item of cart) {
        if (item.includesPhygitalNfc && availableUnclaimed.length > 0 && issuedNfcCodes.length < 10) {
          const matchIdx = availableUnclaimed.findIndex((c) => c.productSku === item.sku);
          const pick = matchIdx >= 0 ? availableUnclaimed.splice(matchIdx, 1)[0] : availableUnclaimed.shift();
          if (pick) issuedNfcCodes.push(pick.nfcUid);
        }
      }

      const itemsSummary = [
        ...cart
          .slice(0, 20)
          .map((i) => `${i.name} · ${i.variant} ×${i.quantity} (${i.pricePln * i.quantity} PLN)`.slice(0, 240)),
        'Specyfikacja zamówienia do szwalni: metki i logo brandu DilloCrocodillo są częścią zamówienia; standardowy tag NFC, sztuka idzie prosto do klienta.',
      ];

      const status: OrderStatus = payData.mode === 'test_gateway' ? 'paid' : 'pending';
      const orderPayload = {
        orderNumber,
        userId: user.uid,
        customerName: input.customerName.trim().slice(0, 120),
        customerEmail: input.customerEmail.trim().slice(0, 160),
        customerPhone: input.customerPhone.trim().slice(0, 40),
        shippingAddress: input.shippingAddress.trim().slice(0, 300),
        paymentMethod: input.paymentMethod,
        paymentMode: payData.mode || 'test_gateway',
        paymentRef: payData.paymentRef.slice(0, 120),
        status,
        totalPln,
        patronageAmountPln,
        itemsSummary,
        trackingCode: '',
        issuedNfcCodes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // Bonus $DCD (bez przekazywania środków na gady)
      const reptileShares: Record<string, number> = {};
      let memcoinBonusEarned = 0;
      for (const item of cart) {
        const prod = products.find((p) => p.id === item.productId);
        if (prod?.memcoinBonusAmount) {
          memcoinBonusEarned += prod.memcoinBonusAmount * item.quantity;
        }
        void item.linkedReptileCode; // brak przekazywania środków na gady
      }

      try {
        await setDoc(doc(db, 'orders', orderId), orderPayload);

        if (dbSeeded) {
          for (const item of cart) {
            const prod = products.find((p) => p.id === item.productId);
            if (prod && prod.stock >= item.quantity) {
              await updateDoc(doc(db, 'products', prod.id), {
                stock: Math.max(0, prod.stock - item.quantity),
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }
          }
          // Increment supportCounterPln on linked reptiles cleanly
          for (const [repCode, sharePln] of Object.entries(reptileShares)) {
            const targetRep = reptiles.find((r) => r.code === repCode);
            if (targetRep && typeof targetRep.supportCounterPln === 'number' && sharePln > 0) {
              await updateDoc(doc(db, 'reptiles', targetRep.id), {
                supportCounterPln: increment(sharePln),
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }
          }
        }

        const notifId = makeDocId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          userId: user.uid,
          title: `Zamówienie ${orderNumber} przyjęte`,
          body:
            issuedNfcCodes.length > 0
              ? `Płatność (${payData.paymentRef}) potwierdzona. Kod NFC: ${issuedNfcCodes.join(', ')}.`
              : `Kwota ${totalPln} PLN (${ORDER_STATUS_LABELS[status]}).`,
          orderNumber,
          type: 'payment',
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const createdOrder: Order = {
          id: orderId,
          ...orderPayload,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        setOrders((prev) => [createdOrder, ...prev]);
        setProducts((prev) =>
          prev.map((p) => {
            const bought = cart.filter((c) => c.productId === p.id).reduce((acc, c) => acc + c.quantity, 0);
            return bought > 0 ? { ...p, stock: Math.max(0, p.stock - bought) } : p;
          })
        );
        if (Object.keys(reptileShares).length > 0) {
          setReptiles((prev) =>
            prev.map((r) =>
              reptileShares[r.code]
                ? { ...r, supportCounterPln: (r.supportCounterPln ?? 0) + reptileShares[r.code] }
                : r
            )
          );
        }
        if (memcoinBonusEarned > 0) {
          setWeb3Session((prev) => ({
            ...prev,
            dcdMemcoinBalance: prev.dcdMemcoinBalance + memcoinBonusEarned,
            hasTokenGatePass: prev.hasTokenGatePass || issuedNfcCodes.length > 0,
          }));
        }
        clearCart();

        if (payData.checkoutUrl) {
          window.location.assign(payData.checkoutUrl);
        }

        return createdOrder;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }
    },
    [user?.uid, cart, cartSubtotal, cartPatronagePln, phygitalCards, dbSeeded, products, reptiles, clearCart]
  );

  const cancelOwnPendingOrder = useCallback(
    async (orderId: string) => {
      if (!user?.uid) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o)));
        pushToast('Zamówienie anulowane', 'Status został zmieniony na anulowane.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [user?.uid, pushToast]
  );

  // Phygital NFC tag scan & DPP activation (supports both NFC UID and serialNumber e.g. DPP-001/100)
  const claimPhygitalCard = useCallback(
    async (rawNfcUid: string): Promise<PhygitalCard> => {
      const uidInput = normalizeNfcUid(rawNfcUid);
      if (!uidInput || uidInput.length < 4) {
        throw new Error('Nieprawidłowy format kodu UID tagu NFC.');
      }
      if (!user?.uid) {
        throw new Error('Zaloguj się przez Google, aby aktywować paszport DPP na swoim koncie.');
      }

      // Allow lookup by serialNumber (from /verify/:token_id) -> map to actual nfcUid
      const matchedBySerial = phygitalCards.find(
        (c) =>
          c.serialNumber.toUpperCase() === uidInput ||
          c.serialNumber.replace('/', '-').toUpperCase() === uidInput ||
          c.nfcUid === uidInput
      );
      const uidNorm = matchedBySerial ? matchedBySerial.nfcUid : uidInput;

      const ownerName = (profile?.displayName || user.displayName || user.email || 'Kolekcjoner').slice(0, 120);
      const claimedAt = new Date().toISOString();

      const cardRef = doc(db, 'phygitalCards', uidNorm);
      let snap = null;
      try {
        snap = await getDoc(cardRef);
      } catch {
        throw new Error('Ten tag NFC jest już przypisany do innego konta lub nie istnieje w rejestrze.');
      }

      if (snap && snap.exists()) {
        const data = snap.data() as Omit<PhygitalCard, 'id'>;
        if (data.status === 'revoked') {
          throw new Error('Ten tag NFC został unieważniony przez administratora MTC Grupa.');
        }
        if (data.status === 'active') {
          if (data.ownerId === user.uid) {
            return { ...data, id: snap.id };
          }
          throw new Error('Ten tag NFC został już wcześniej aktywowany przez innego kolekcjonera.');
        }

        try {
          await updateDoc(cardRef, {
            status: 'active',
            ownerId: user.uid,
            ownerName,
            claimedAt,
            transferCount: (data.transferCount || 0) + 1,
            updatedAt: serverTimestamp(),
          });

          const activated: PhygitalCard = {
            ...data,
            id: snap.id,
            status: 'active',
            ownerId: user.uid,
            ownerName,
            claimedAt,
            transferCount: (data.transferCount || 0) + 1,
          };

          setPhygitalCards((prev) => {
            const exists = prev.some((c) => c.nfcUid === activated.nfcUid);
            return exists
              ? prev.map((c) => (c.nfcUid === activated.nfcUid ? activated : c))
              : [activated, ...prev];
          });

          if (activated.memcoinAllocation) {
            setWeb3Session((prev) => ({
              ...prev,
              dcdMemcoinBalance: prev.dcdMemcoinBalance + (activated.memcoinAllocation || 0),
              hasTokenGatePass: true,
            }));
          }

          await setDoc(doc(db, 'notifications', makeDocId('ntf')), {
            userId: user.uid,
            title: `Aktywowano paszport DPP · ${activated.serialNumber}`,
            body: `Tag ${activated.nfcUid} (${activated.title}) został potwierdzony i przypisany do Twojego konta.`,
            orderNumber: activated.serialNumber,
            type: 'phygital',
            read: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          return activated;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `phygitalCards/${uidNorm}`);
        }
      }

      const localCard = phygitalCards.find((c) => c.nfcUid === uidNorm);
      if (!localCard) {
        throw new Error(`Nie znaleziono tagu "${uidInput}" w rejestrze Phygital MTC Grupa.`);
      }

      if (isAdmin) {
        const dppHash = await computeDppHash({
          nfcUid: localCard.nfcUid,
          serialNumber: localCard.serialNumber,
          productSku: localCard.productSku,
          dropName: localCard.dropName,
        });
        const payload = stripUndefined({
          nfcUid: localCard.nfcUid,
          serialNumber: localCard.serialNumber,
          title: localCard.title,
          edition: localCard.edition,
          dropName: localCard.dropName,
          productName: localCard.productName,
          productSku: localCard.productSku,
          linkedReptileCode: localCard.linkedReptileCode,
          linkedReptileName: localCard.linkedReptileName,
          dppHash,
          blockchainTwinHash: localCard.blockchainTwinHash,
          hempEcoCertCode: localCard.hempEcoCertCode,
          memcoinAllocation: localCard.memcoinAllocation,
          materialSpec: localCard.materialSpec,
          originBatch: localCard.originBatch,
          imageUrl: localCard.imageUrl,
          status: 'active' as const,
          ownerId: user.uid,
          ownerName,
          claimedAt,
          transferCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(cardRef, payload);
        const nowIso = new Date().toISOString();
        const activated: PhygitalCard = {
          ...localCard,
          dppHash,
          status: 'active',
          ownerId: user.uid,
          ownerName,
          claimedAt,
          transferCount: 1,
          id: uidNorm,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setPhygitalCards((prev) => prev.map((c) => (c.nfcUid === uidNorm ? activated : c)));
        if (activated.memcoinAllocation) {
          setWeb3Session((prev) => ({
            ...prev,
            dcdMemcoinBalance: prev.dcdMemcoinBalance + (activated.memcoinAllocation || 0),
            hasTokenGatePass: true,
          }));
        }
        return activated;
      }

      throw new Error(
        'Rejestr kart Phygital wymaga jednorazowej inicjalizacji bazy przez Administratora (Panel Administratora → Zainicjuj bazę Firestore).'
      );
    },
    [user, profile, phygitalCards, isAdmin]
  );

  // Notifications
  const enablePushNotifications = useCallback(async () => {
    const result = await requestBrowserPushPermission();
    setPushPermission(result);
    if (result === 'granted') {
      if (user?.uid) {
        await updateDoc(doc(db, 'users', user.uid), {
          pushEnabled: true,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        setProfile((prev) => (prev ? { ...prev, pushEnabled: true } : prev));
      }
      sendBrowserPushNotification(
        'DilloCrocodillo · Powiadomienia aktywne',
        'Otrzymasz powiadomienie przy każdej zmianie statusu zamówienia oraz raportów opiekuna.'
      );
      pushToast('Powiadomienia push włączone', 'Przeglądarka dostarczy alerty o statusach zamówień.', 'success');
    } else if (result === 'denied') {
      pushToast('Powiadomienia zablokowane', 'Odblokuj uprawnienia powiadomień w ustawieniach przeglądarki.', 'warning');
    } else {
      pushToast('Brak wsparcia Web Notifications', 'Powiadomienia nadal będą pojawiać się w Panelu Klienta.', 'info');
    }
  }, [user?.uid, pushToast]);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'notifications', n.id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      pushToast('Oznaczono jako przeczytane', `Zaktualizowano ${unread.length} powiadomień.`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  }, [notifications, pushToast]);

  // Admin actions
  const saveMapSettings = useCallback(
    async (patch: Partial<MapSettings>) => {
      if (!user?.uid || !isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const next: MapSettings = {
        ...mapSettings,
        ...patch,
        isPublic: true,
        blurRadiusKm: Math.max(1, Math.min(150, Number(patch.blurRadiusKm ?? mapSettings.blurRadiusKm))),
        inSituDelayHours: Math.max(0, Math.min(720, Number(patch.inSituDelayHours ?? mapSettings.inSituDelayHours))),
        updatedBy: user.uid,
      };
      try {
        await setDoc(doc(db, 'mapSettings', 'global'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        setMapSettings(next);
        await logAuditEvent(
          'UPDATE_MAP_SETTINGS',
          'mapSettings',
          'global',
          `Blur=${next.blurEnabled} ±${next.blurRadiusKm}km, Delay=${next.inSituDelayHours}h`
        );
        pushToast('Zapisano ustawienia mapy', 'Parametry warstwy abstrakcji (blurring) są aktywne.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'mapSettings/global');
      }
    },
    [user?.uid, isAdmin, mapSettings, pushToast, logAuditEvent]
  );

  const saveReptile = useCallback(
    async (reptile: Omit<Reptile, 'createdAt' | 'updatedAt'>, isNew: boolean) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = reptile;
      const docId = (id || makeDocId('rep')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'reptiles', docId);
      try {
        const existingSnap = isNew ? null : await getDoc(ref);
        if (isNew || !existingSnap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        setReptiles((prev) => {
          const updated: Reptile = { ...rest, id: docId };
          return prev.some((r) => r.id === docId)
            ? prev.map((r) => (r.id === docId ? updated : r))
            : [updated, ...prev];
        });
        await logAuditEvent(
          isNew ? 'CREATE_REPTILE' : 'UPDATE_REPTILE',
          'reptile',
          docId,
          `${rest.name} (${rest.code})`
        );
        pushToast(isNew ? 'Dodano osobnika' : 'Zaktualizowano osobnika', `${rest.name} (${rest.code})`, 'success');
      } catch (err) {
        handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `reptiles/${docId}`);
      }
    },
    [isAdmin, pushToast, logAuditEvent]
  );

  const deleteReptile = useCallback(
    async (id: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      try {
        await deleteDoc(doc(db, 'reptiles', id));
        setReptiles((prev) => prev.filter((r) => r.id !== id));
        await logAuditEvent('DELETE_REPTILE', 'reptile', id, `Usunięto rekord gada ${id}`);
        pushToast('Usunięto pinezkę osobnika', 'Rekord został usunięty z mapy live.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `reptiles/${id}`);
      }
    },
    [isAdmin, pushToast, logAuditEvent]
  );

  const saveProduct = useCallback(
    async (product: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = product;
      const docId = (id || makeDocId('prod')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'products', docId);
      try {
        const existingSnap = isNew ? null : await getDoc(ref);
        if (isNew || !existingSnap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        setProducts((prev) => {
          const updated: Product = { ...rest, id: docId };
          return prev.some((p) => p.id === docId)
            ? prev.map((p) => (p.id === docId ? updated : p))
            : [updated, ...prev];
        });
        await logAuditEvent(
          isNew ? 'CREATE_PRODUCT' : 'UPDATE_PRODUCT',
          'product',
          docId,
          `${rest.sku} · ${rest.name}`
        );
        pushToast(isNew ? 'Dodano produkt' : 'Zapisano produkt', rest.name, 'success');
      } catch (err) {
        handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${docId}`);
      }
    },
    [isAdmin, pushToast, logAuditEvent]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      try {
        await deleteDoc(doc(db, 'products', id));
        setProducts((prev) => prev.filter((p) => p.id !== id));
        await logAuditEvent('DELETE_PRODUCT', 'product', id, `Usunięto produkt ${id}`);
        pushToast('Usunięto produkt', 'Produkt został usunięty z Marketplace.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
      }
    },
    [isAdmin, pushToast, logAuditEvent]
  );

  const clearAllProducts = useCallback(async () => {
    if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
    try {
      const snap = await getDocs(query(collection(db, 'products'), limit(200)));
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        batch.set(doc(db, 'meta', 'catalog_cleared_v1'), {
          seeded: true,
          version: 'clear-v1',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      }
      setProducts([]);
      clearCart();
      await logAuditEvent(
        'CLEAR_PRODUCTS',
        'products',
        'all',
        'Wyczyszczono wszystkie artykuły z Marketplace (pozostawiono kategorie katalogowe).'
      );
      pushToast(
        'Wyczyszczono artykuły Marketplace',
        'Usunięto wszystkie produkty — w katalogu pozostały same kategorie.',
        'success'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'products');
    }
  }, [isAdmin, clearCart, logAuditEvent, pushToast]);

  const updateOrderStatus = useCallback(
    async (order: Order, status: OrderStatus, trackingCode: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      try {
        const cleanTrack = trackingCode.trim().slice(0, 80);
        await updateDoc(doc(db, 'orders', order.id), {
          status,
          trackingCode: cleanTrack,
          updatedAt: serverTimestamp(),
        });

        const notifId = makeDocId('ntf');
        await setDoc(doc(db, 'notifications', notifId), {
          userId: order.userId,
          title: `Zamówienie ${order.orderNumber}: ${ORDER_STATUS_LABELS[status]}`,
          body: cleanTrack
            ? `Status realizacji został zmieniony na „${ORDER_STATUS_LABELS[status]}”. Numer przesyłki: ${cleanTrack}.`
            : `Status Twojego zamówienia został zaktualizowany na „${ORDER_STATUS_LABELS[status]}”.`,
          orderNumber: order.orderNumber,
          type: 'order_status',
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, status, trackingCode: cleanTrack } : o))
        );
        pushToast(
          'Zaktualizowano zamówienie',
          `Wysłano powiadomienie push do klienta (${ORDER_STATUS_LABELS[status]}).`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
    },
    [isAdmin, pushToast]
  );

  const saveConnector = useCallback(
    async (conn: Omit<ApiConnector, 'createdAt' | 'updatedAt'>, isNew: boolean) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = conn;
      const docId = (id || makeDocId('conn')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'apiConnectors', docId);
      try {
        const existingSnap = isNew ? null : await getDoc(ref);
        if (isNew || !existingSnap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        setConnectors((prev) => {
          const updated: ApiConnector = { ...rest, id: docId };
          return prev.some((c) => c.id === docId)
            ? prev.map((c) => (c.id === docId ? updated : c))
            : [updated, ...prev];
        });
        pushToast('Zapisano konektor API', rest.name, 'success');
      } catch (err) {
        handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `apiConnectors/${docId}`);
      }
    },
    [isAdmin, pushToast]
  );

  const testConnectorApi = useCallback(
    async (conn: ApiConnector, authToken?: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      if (!conn.endpointUrl.trim()) {
        const msg = 'Podaj adres URL endpointu HTTPS, aby przetestować zewnętrzne API.';
        pushToast('Brak adresu endpointu', msg, 'warning');
        return { ok: false, message: msg };
      }
      const res = await fetch('/api/institution-proxy/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpointUrl: conn.endpointUrl.trim(),
          authMode: conn.authMode,
          authToken: authToken || '',
        }),
      });
      const result = (await res.json()) as {
        ok: boolean;
        message: string;
        latencyMs?: number;
      };
      const updated: Omit<ApiConnector, 'createdAt' | 'updatedAt'> = {
        ...conn,
        status: result.ok ? 'connected' : 'error',
        lastLatencyMs: result.latencyMs ?? 0,
        lastMessage: result.message.slice(0, 300),
        lastTestedAt: new Date().toISOString(),
      };
      await saveConnector(updated, false);
      pushToast(
        result.ok ? 'Połączenie API udane' : 'Test API nieudany',
        result.message,
        result.ok ? 'success' : 'error'
      );
      return result;
    },
    [isAdmin, saveConnector, pushToast]
  );

  const mintPhygitalCard = useCallback(
    async (input: {
      nfcUid: string;
      serialNumber: string;
      title: string;
      edition: PhygitalCard['edition'];
      dropName: string;
      productName: string;
      productSku: string;
      linkedReptileCode: string;
      linkedReptileName: string;
      materialSpec: string;
      originBatch: string;
      imageUrl: string;
      blockchainTwinHash?: string;
      hempEcoCertCode?: string;
      memcoinAllocation?: number;
    }): Promise<PhygitalCard> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const nfcUid = normalizeNfcUid(input.nfcUid);
      if (nfcUid.length < 4) throw new Error('UID tagu NFC musi mieć minimum 4 znaki (A-Z, 0-9, -).');

      const dppHash = await computeDppHash({
        nfcUid,
        serialNumber: input.serialNumber,
        productSku: input.productSku,
        dropName: input.dropName,
      });

      const payload = stripUndefined({
        nfcUid,
        serialNumber: input.serialNumber.trim().slice(0, 40),
        title: input.title.trim().slice(0, 140),
        edition: input.edition,
        dropName: input.dropName.trim().slice(0, 80),
        productName: input.productName.trim().slice(0, 140),
        productSku: input.productSku.trim().slice(0, 40),
        linkedReptileCode: input.linkedReptileCode.trim().slice(0, 40),
        linkedReptileName: input.linkedReptileName.trim().slice(0, 100),
        dppHash,
        blockchainTwinHash: input.blockchainTwinHash?.trim().slice(0, 140),
        hempEcoCertCode: input.hempEcoCertCode?.trim().slice(0, 120),
        memcoinAllocation: typeof input.memcoinAllocation === 'number' ? input.memcoinAllocation : 250,
        materialSpec: input.materialSpec.trim().slice(0, 200),
        originBatch: input.originBatch.trim().slice(0, 100),
        imageUrl: input.imageUrl.trim().slice(0, 300),
        status: 'unclaimed' as const,
        ownerId: '',
        ownerName: '',
        claimedAt: '',
        transferCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await setDoc(doc(db, 'phygitalCards', nfcUid), payload);
        const nowIso = new Date().toISOString();
        const created: PhygitalCard = {
          nfcUid,
          serialNumber: String(payload.serialNumber),
          title: String(payload.title),
          edition: input.edition,
          dropName: String(payload.dropName),
          productName: String(payload.productName),
          productSku: String(payload.productSku),
          linkedReptileCode: String(payload.linkedReptileCode),
          linkedReptileName: String(payload.linkedReptileName),
          dppHash,
          blockchainTwinHash: input.blockchainTwinHash,
          hempEcoCertCode: input.hempEcoCertCode,
          memcoinAllocation: Number(payload.memcoinAllocation ?? 250),
          materialSpec: String(payload.materialSpec),
          originBatch: String(payload.originBatch),
          imageUrl: String(payload.imageUrl),
          status: 'unclaimed',
          ownerId: '',
          ownerName: '',
          claimedAt: '',
          transferCount: 0,
          id: nfcUid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setPhygitalCards((prev) => [created, ...prev.filter((c) => c.nfcUid !== nfcUid)]);
        await logAuditEvent('MINT_PHYGITAL', 'phygitalCard', nfcUid, `${payload.serialNumber} · ${payload.title}`);
        pushToast('Wyemitowano kartę Phygital NFC', `${nfcUid} · ${payload.serialNumber}`, 'success');
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `phygitalCards/${nfcUid}`);
      }
    },
    [isAdmin, pushToast, logAuditEvent]
  );

  const updatePhygitalStatus = useCallback(
    async (card: PhygitalCard, status: PhygitalStatus) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const ref = doc(db, 'phygitalCards', card.nfcUid);
      try {
        const patch =
          status === 'unclaimed'
            ? { status, ownerId: '', ownerName: '', claimedAt: '', updatedAt: serverTimestamp() }
            : { status, updatedAt: serverTimestamp() };
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, patch);
        } else {
          const { id: _ignore, ...rest } = card;
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              ...patch,
              createdAt: serverTimestamp(),
            })
          );
        }
        setPhygitalCards((prev) =>
          prev.map((c) =>
            c.nfcUid === card.nfcUid
              ? status === 'unclaimed'
                ? { ...c, status, ownerId: '', ownerName: '', claimedAt: '' }
                : { ...c, status }
              : c
          )
        );
        pushToast('Zmieniono status karty NFC', `${card.nfcUid} → ${status}`, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `phygitalCards/${card.nfcUid}`);
      }
    },
    [isAdmin, pushToast]
  );

  const setUserRole = useCallback(
    async (target: UserProfile, role: UserRole) => {
      if (!user?.uid || !isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      if (target.uid === user.uid && role === 'client') {
        pushToast('Operacja zablokowana', 'Nie możesz odebrać sobie uprawnień administratora.', 'warning');
        return;
      }
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', target.uid), {
          role,
          updatedAt: serverTimestamp(),
        });
        const adminRef = doc(db, 'admins', target.uid);
        if (role === 'admin') {
          batch.set(adminRef, {
            uid: target.uid,
            email: target.email,
            grantedBy: user.uid,
            createdAt: serverTimestamp(),
          });
        } else {
          batch.delete(adminRef);
        }
        await batch.commit();
        setAllUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role } : u)));
        await logAuditEvent('SET_USER_ROLE', 'user', target.uid, `${target.email} → ${role}`);
        pushToast(
          'Zaktualizowano uprawnienia',
          `${target.displayName} → ${role === 'admin' ? 'Administrator' : 'Klient'}`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${target.uid}`);
      }
    },
    [user?.uid, isAdmin, pushToast, logAuditEvent]
  );

  // Extended Add-On Methods
  const saveBrandSpec = useCallback(
    async (spec: Omit<BrandProductionSpec, 'updatedAt' | 'updatedBy'>) => {
      if (!user?.uid || !isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id: _ignore, ...rest } = spec;
      const cleanSpec: BrandProductionSpec = {
        ...rest,
        id: 'global',
        stitchSpacingMm: Math.max(0.5, Math.min(20, Number(rest.stitchSpacingMm))),
        logoOffsetFromSeamMm: Math.max(1, Math.min(200, Number(rest.logoOffsetFromSeamMm))),
        updatedBy: user.uid,
      };
      try {
        const { id: _stripId, ...firestoreData } = cleanSpec;
        await setDoc(doc(db, 'brandSpecs', 'global'), {
          ...firestoreData,
          updatedAt: serverTimestamp(),
        });
        setBrandSpec(cleanSpec);
        await logAuditEvent(
          'UPDATE_BRAND_SPEC',
          'brandSpecs',
          'global',
          `${cleanSpec.printMethod} · szew ${cleanSpec.stitchSpacingMm}mm · offset ${cleanSpec.logoOffsetFromSeamMm}mm`
        );
        pushToast(
          'Zapisano stałe parametry marki',
          'Logo, paleta kolorów, szwy i certyfikaty są zablokowane dla generatora AI i szwalni.',
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'brandSpecs/global');
      }
    },
    [user?.uid, isAdmin, pushToast, logAuditEvent]
  );

  const saveFulfillmentConnector = useCallback(
    async (conn: Omit<FulfillmentConnector, 'createdAt' | 'updatedAt'>) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = conn;
      const docId = (id || makeDocId('fc')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'fulfillmentConnectors', docId);
      try {
        const existingSnap = await getDoc(ref).catch(() => null);
        if (!existingSnap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        setFulfillmentConnectors((prev) =>
          prev.some((c) => c.id === docId)
            ? prev.map((c) => (c.id === docId ? { ...rest, id: docId } : c))
            : [{ ...rest, id: docId }, ...prev]
        );
        pushToast('Zapisano konektor produkcji', rest.name, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `fulfillmentConnectors/${docId}`);
      }
    },
    [isAdmin, pushToast]
  );

  const dispatchFulfillmentOrder = useCallback(
    async (conn: FulfillmentConnector, payloadSummary: string, authToken?: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const res = await fetch('/api/fulfillment/test-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerKey: conn.providerKey,
          partnerFactory: conn.partnerFactory,
          endpointUrl: conn.endpointUrl.trim(),
          authMode: conn.authMode,
          authToken: authToken || '',
          payloadSummary,
        }),
      });
      const result = (await res.json()) as {
        ok: boolean;
        batchRef?: string;
        blockchainHash?: string;
        mode?: string;
        message: string;
      };
      await saveFulfillmentConnector({
        ...conn,
        status: result.ok ? (result.mode === 'live_api' ? 'connected' : 'sandbox') : 'error',
        blockchainAuditHash: result.blockchainHash || conn.blockchainAuditHash,
        lastBatchRef: result.batchRef || conn.lastBatchRef,
        lastMessage: result.message.slice(0, 300),
      });
      await logAuditEvent(
        'DISPATCH_MANUFAKTURA',
        'fulfillmentConnector',
        conn.id,
        `${result.batchRef || 'BRAK'} · ${result.message}`
      );
      pushToast(
        result.ok ? 'Zlecenie wysłane do manufaktury' : 'Błąd wysyłki zlecenia',
        result.message,
        result.ok ? 'success' : 'error'
      );
      return result;
    },
    [isAdmin, saveFulfillmentConnector, logAuditEvent, pushToast]
  );

  const saveNfcTagDesign = useCallback(
    async (design: Omit<NfcTagDesign, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<NfcTagDesign> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = design;
      const docId = (id || makeDocId('nfcdes')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'nfcTagDesigns', docId);
      try {
        const existingSnap = isNew ? null : await getDoc(ref).catch(() => null);
        if (isNew || !existingSnap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        const saved: NfcTagDesign = { ...rest, id: docId };
        setNfcTagDesigns((prev) =>
          prev.some((d) => d.id === docId) ? prev.map((d) => (d.id === docId ? saved : d)) : [saved, ...prev]
        );
        pushToast('Zapisano projekt metki NFC', `${saved.designCode} · ${saved.title}`, 'success');
        return saved;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `nfcTagDesigns/${docId}`);
      }
    },
    [isAdmin, pushToast]
  );

  const runReptileScoutAgent = useCallback(
    async (regionFocus: string): Promise<ZooScoutDiscovery[]> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const res = await fetch('/api/agents/reptile-scout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regionFocus }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        discoveries?: Array<Record<string, string>>;
        message?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.discoveries)) {
        throw new Error(data.message || 'Agent badawczy nie zwrócił wyników.');
      }

      const today = new Date().toISOString().slice(0, 10);
      const batch = writeBatch(db);
      const created: ZooScoutDiscovery[] = [];
      for (const raw of data.discoveries.slice(0, 6)) {
        const id = makeDocId('scout');
        const item: Omit<ZooScoutDiscovery, 'id' | 'createdAt' | 'updatedAt'> = {
          institutionName: String(raw.institutionName || 'Instytucja Herpetologiczna').slice(0, 160),
          country: String(raw.country || 'Świat').slice(0, 80),
          habitatType: raw.habitatType === 'wildlife' ? 'wildlife' : 'zoo',
          targetSpecies: String(raw.targetSpecies || 'Crocodylia').slice(0, 160),
          apiReadinessNote: String(raw.apiReadinessNote || 'Kandydat do integracji API').slice(0, 360),
          suggestedEndpoint: String(raw.suggestedEndpoint || '').slice(0, 300),
          contactChannel: String(raw.contactChannel || 'research@institution.org').slice(0, 180),
          status: 'discovered',
          discoveredAt: today,
        };
        batch.set(doc(db, 'scoutDiscoveries', id), {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        created.push({ ...item, id });
      }
      await batch.commit();
      setScoutDiscoveries((prev) => [...created, ...prev]);
      await logAuditEvent(
        'RUN_ZOO_SCOUT_AGENT',
        'scoutDiscoveries',
        regionFocus || 'Global',
        `Odkryto ${created.length} nowych instytucji i rezerwatów Crocodilia.`
      );
      pushToast('Agent badawczy zakończył skan', `Dodano ${created.length} kandydatów ZOO / rezerwatów.`, 'success');
      return created;
    },
    [isAdmin, logAuditEvent, pushToast]
  );

  const updateScoutDiscoveryStatus = useCallback(
    async (id: string, status: ZooScoutDiscovery['status']) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const ref = doc(db, 'scoutDiscoveries', id);
      const fallback =
        scoutDiscoveries.find((s) => s.id === id) ||
        INITIAL_ZOO_DISCOVERIES.find((s) => s.id === id);

      const buildFullPayload = () => ({
        institutionName: String(fallback?.institutionName || 'Instytucja ZOO').trim().slice(0, 160),
        country: String(fallback?.country || 'Świat').trim().slice(0, 80),
        habitatType: (fallback?.habitatType === 'wildlife' ? 'wildlife' : 'zoo') as 'zoo' | 'wildlife',
        targetSpecies: String(fallback?.targetSpecies || 'Crocodylia').trim().slice(0, 160),
        apiReadinessNote: String(fallback?.apiReadinessNote || 'Kandydat do integracji API').trim().slice(0, 360),
        suggestedEndpoint: String(fallback?.suggestedEndpoint || '').trim().slice(0, 300),
        contactChannel: String(fallback?.contactChannel || 'research@institution.org').trim().slice(0, 180),
        status,
        discoveredAt: String(fallback?.discoveredAt || new Date().toISOString().slice(0, 10)).trim().slice(0, 40),
      });

      try {
        const existingSnap = await getDoc(ref);
        if (!existingSnap.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...buildFullPayload(),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          const existingData = existingSnap.data() as Record<string, unknown>;
          const patch: Record<string, unknown> = {
            status,
            updatedAt: serverTimestamp(),
          };
          if (typeof existingData.institutionName !== 'string' || existingData.institutionName.length < 2) {
            patch.institutionName = buildFullPayload().institutionName;
          }
          if (typeof existingData.country !== 'string' || existingData.country.length < 2) {
            patch.country = buildFullPayload().country;
          }
          if (existingData.habitatType !== 'zoo' && existingData.habitatType !== 'wildlife') {
            patch.habitatType = buildFullPayload().habitatType;
          }
          if (typeof existingData.targetSpecies !== 'string' || existingData.targetSpecies.length < 2) {
            patch.targetSpecies = buildFullPayload().targetSpecies;
          }
          if (typeof existingData.apiReadinessNote !== 'string' || existingData.apiReadinessNote.length < 2) {
            patch.apiReadinessNote = buildFullPayload().apiReadinessNote;
          }
          if (typeof existingData.suggestedEndpoint !== 'string') {
            patch.suggestedEndpoint = buildFullPayload().suggestedEndpoint;
          }
          if (typeof existingData.contactChannel !== 'string' || existingData.contactChannel.length < 2) {
            patch.contactChannel = buildFullPayload().contactChannel;
          }
          if (typeof existingData.discoveredAt !== 'string' || existingData.discoveredAt.length < 4) {
            patch.discoveredAt = buildFullPayload().discoveredAt;
          }
          await updateDoc(ref, patch);
        }
        setScoutDiscoveries((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
        pushToast('Zaktualizowano status instytucji', `Nowy status: ${status}`, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `scoutDiscoveries/${id}`);
      }
    },
    [isAdmin, scoutDiscoveries, pushToast]
  );

  const adoptDigitalGuardian = useCallback(
    async (input: { reptile: Reptile; donationPln: number; dropSupportPct: number }): Promise<GuardianPassport> => {
      if (!VIRTUAL_GUARDIAN_ENABLED) {
        throw new Error(VIRTUAL_GUARDIAN_UNAVAILABLE_NOTE);
      }
      if (!user?.uid) {
        throw new Error('Zaloguj się przez Google, aby zostać Opiekunem Cyfrowym i odebrać prywatną kartę.');
      }
      const cleanDonation = Math.max(5, Math.min(100000, Math.round(input.donationPln)));
      const cleanPct = Math.max(10, Math.min(15, Math.round(input.dropSupportPct)));
      const passportId = makeDocId('grd');
      const passportCode = `DCD-GRD-${Math.floor(1000 + Math.random() * 9000)}`;
      const guardianName = (profile?.displayName || user.displayName || user.email || 'Opiekun DCD').slice(0, 120);
      const tier: GuardianPassport['tier'] =
        cleanDonation >= 75 ? 'Opiekun Globalny' : cleanDonation >= 35 ? 'Opiekun Srebrny' : 'Opiekun Brązowy';
      const dppHash = await computeDppHash({
        nfcUid: passportCode,
        serialNumber: user.uid,
        productSku: input.reptile.code,
        dropName: `GUARDIAN-${cleanDonation}PLN`,
      });

      const payload = {
        passportCode,
        guardianUserId: user.uid,
        guardianName,
        reptileCode: input.reptile.code,
        reptileName: input.reptile.name,
        speciesPl: input.reptile.speciesPl,
        donationPln: cleanDonation,
        dropSupportPct: cleanPct,
        dppHash,
        lastFeedingUpdate:
          input.reptile.lastFeedingNote || 'Harmonogram karmienia i dieta zweryfikowane przez opiekuna ośrodka.',
        lastHealthUpdate:
          input.reptile.sandboxHealthStatus || 'Kondycja stabilna · witalność monitorowana przez DCD.',
        expeditionStatus: (cleanDonation >= 75 ? 'zaproszony' : 'kwalifikacja') as GuardianPassport['expeditionStatus'],
        tier,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'guardianPassports', passportId), payload);

        if (dbSeeded && typeof input.reptile.supportCounterPln === 'number') {
          await updateDoc(doc(db, 'reptiles', input.reptile.id), {
            supportCounterPln: increment(cleanDonation),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        setReptiles((prev) =>
          prev.map((r) =>
            r.id === input.reptile.id
              ? { ...r, supportCounterPln: (r.supportCounterPln ?? 0) + cleanDonation }
              : r
          )
        );

        await setDoc(doc(db, 'notifications', makeDocId('ntf')), {
          userId: user.uid,
          title: `Aktywowano Kartę Opiekuna · ${input.reptile.name}`,
          body: `Twoja prywatna karta cyfrowo-fizyczna ${passportCode} została przypisana.`,
          orderNumber: passportCode,
          type: 'guardian_care',
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const memcoinBonus = cleanDonation * 4;
        setWeb3Session((prev) => ({
          ...prev,
          dcdMemcoinBalance: prev.dcdMemcoinBalance + memcoinBonus,
          hasTokenGatePass: true,
        }));

        const created: GuardianPassport = {
          ...payload,
          id: passportId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setGuardianPassports((prev) => [created, ...prev]);
        pushToast(
          'Zostałeś Opiekunem Cyfrowym!',
          `Prywatna karta ${passportCode} (${input.reptile.name}) + ${memcoinBonus} $DCD w Panelu Klienta.`,
          'success'
        );
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `guardianPassports/${passportId}`);
      }
    },
    [user, profile, dbSeeded, pushToast]
  );

  const updateGuardianPassportAdmin = useCallback(
    async (
      passport: GuardianPassport,
      patch: Partial<Pick<GuardianPassport, 'lastFeedingUpdate' | 'lastHealthUpdate' | 'expeditionStatus' | 'tier'>>
    ) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      try {
        await updateDoc(doc(db, 'guardianPassports', passport.id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        setGuardianPassports((prev) => prev.map((g) => (g.id === passport.id ? { ...g, ...patch } : g)));
        await setDoc(doc(db, 'notifications', makeDocId('ntf')), {
          userId: passport.guardianUserId,
          title: `Raport Opiekuna · ${passport.reptileName}`,
          body: patch.lastFeedingUpdate || patch.lastHealthUpdate || 'Zaktualizowano kartę podopiecznego gada.',
          orderNumber: passport.passportCode,
          type: 'guardian_care',
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        pushToast('Zaktualizowano kartę Opiekuna', `${passport.passportCode} (${passport.guardianName})`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `guardianPassports/${passport.id}`);
      }
    },
    [isAdmin, pushToast]
  );

  const saveMediaLicense = useCallback(
    async (license: Omit<MediaLicenseRecord, 'createdAt' | 'updatedAt'>, isNew: boolean) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = license;
      const docId = (id || makeDocId('lic')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'mediaLicenses', docId);
      try {
        const snap = isNew ? null : await getDoc(ref).catch(() => null);
        if (isNew || !snap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        setMediaLicenses((prev) =>
          prev.some((l) => l.id === docId)
            ? prev.map((l) => (l.id === docId ? { ...rest, id: docId } : l))
            : [{ ...rest, id: docId }, ...prev]
        );
        pushToast('Zapisano rekord licencji mediów', rest.title, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `mediaLicenses/${docId}`);
      }
    },
    [isAdmin, pushToast]
  );

  const submitPartnerZooRecord = useCallback(
    async (input: {
      reptile: Omit<Reptile, 'createdAt' | 'updatedAt'>;
      mediaLicense?: Omit<MediaLicenseRecord, 'id' | 'createdAt' | 'updatedAt'>;
    }) => {
      if (!isAdmin) {
        throw new Error('Panel Partnera ZOO jest dostępny wyłącznie dla Administratora.');
      }
      await saveReptile(input.reptile, !input.reptile.id);
      if (input.mediaLicense) {
        await saveMediaLicense({ ...input.mediaLicense, id: '' }, true);
      }
    },
    [isAdmin, saveReptile, saveMediaLicense]
  );

  const saveZooPartnerEntry = useCallback(
    async (
      entry: Omit<ZooPartnerEntry, 'createdAt' | 'updatedAt' | 'updatedBy'>,
      isNew = false
    ): Promise<ZooPartnerEntry> => {
      if (!isAdmin || !user?.uid) {
        throw new Error('Wymagane uprawnienia administratora do zapisu wpisu Partnera ZOO.');
      }
      const { id, ...rest } = entry;
      const docId = (id || makeDocId('zpe')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'zooPartnerEntries', docId);
      const cleanPayload = stripUndefined({
        zooId: rest.zooId.slice(0, 80),
        zooName: rest.zooName.slice(0, 160),
        city: rest.city.slice(0, 80),
        country: rest.country.slice(0, 80),
        worldRegion: rest.worldRegion,
        cameraStatus: rest.cameraStatus,
        cameraUrl: rest.cameraUrl.slice(0, 300),
        cameraLabel: rest.cameraLabel.slice(0, 120),
        assignedSpecies: rest.assignedSpecies.slice(0, 25),
        partnerNote: rest.partnerNote.slice(0, 800),
        requestStatus: rest.requestStatus,
        updatedBy: user.uid.slice(0, 128),
      });
      try {
        const snap = isNew ? null : await getDoc(ref).catch(() => null);
        if (isNew || !snap?.exists()) {
          await setDoc(ref, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            ...cleanPayload,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `zooPartnerEntries/${docId}`);
      }
      const saved: ZooPartnerEntry = {
        ...entry,
        id: docId,
        updatedBy: user.uid,
        updatedAt: new Date().toISOString(),
      };
      setZooPartnerEntries((prev) =>
        prev.some((e) => e.id === docId) ? prev.map((e) => (e.id === docId ? saved : e)) : [saved, ...prev]
      );
      await logAuditEvent(
        'SAVE_ZOO_PARTNER',
        'zooPartnerEntries',
        docId,
        `${saved.zooName} (${saved.cameraStatus} · ${saved.requestStatus})`
      );
      pushToast('Zapisano dane Partnera ZOO', `${saved.zooName} · ${saved.requestStatus}`, 'success');
      return saved;
    },
    [isAdmin, user?.uid, logAuditEvent, pushToast]
  );

  const deleteZooPartnerEntry = useCallback(
    async (id: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      await deleteDoc(doc(db, 'zooPartnerEntries', id)).catch(() => {});
      setZooPartnerEntries((prev) => prev.filter((e) => e.id !== id));
      pushToast('Usunięto notatkę Partnera ZOO', id, 'info');
    },
    [isAdmin, pushToast]
  );

  const voteDaoProposal = useCallback(
    async (proposal: DaoProposal) => {
      if (votedProposals[proposal.id]) {
        pushToast('Głos już oddany', `Oddałeś już głos w tej sesji na „${proposal.title}”.`, 'warning');
        return;
      }
      setVotedProposals((prev) => ({ ...prev, [proposal.id]: true }));
      setDaoProposals((prev) =>
        prev.map((p) => (p.id === proposal.id ? { ...p, votesCount: p.votesCount + 1 } : p))
      );
      if (user?.uid && dbSeeded) {
        await updateDoc(doc(db, 'daoProposals', proposal.id), {
          votesCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      pushToast('Głos DAO Conservation zapisany', `${proposal.institutionName} (+1 głos)`, 'success');
    },
    [votedProposals, user?.uid, dbSeeded, pushToast]
  );

  const saveDaoProposal = useCallback(
    async (proposal: Omit<DaoProposal, 'createdAt' | 'updatedAt'>, isNew: boolean) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const { id, ...rest } = proposal;
      const docId = (id || makeDocId('dao')).replace(/[^a-zA-Z0-9_-]/g, '');
      const ref = doc(db, 'daoProposals', docId);
      try {
        const snap = isNew ? null : await getDoc(ref).catch(() => null);
        if (isNew || !snap?.exists()) {
          await setDoc(
            ref,
            stripUndefined({
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        } else {
          await updateDoc(
            ref,
            stripUndefined({
              ...rest,
              updatedAt: serverTimestamp(),
            })
          );
        }
        setDaoProposals((prev) =>
          prev.some((d) => d.id === docId)
            ? prev.map((d) => (d.id === docId ? { ...rest, id: docId } : d))
            : [{ ...rest, id: docId }, ...prev]
        );
        pushToast('Zapisano wniosek DAO', rest.title, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `daoProposals/${docId}`);
      }
    },
    [isAdmin, pushToast]
  );

  // Optional Non-Blocking Web3 / Passkey AA session
  const connectEip1193Wallet = useCallback(
    async (preferredLabel = 'MetaMask / EIP-1193') => {
      const eth = (window as unknown as {
        ethereum?: { request: (args: { method: string }) => Promise<string[]> };
      }).ethereum;
      if (!eth) {
        pushToast(
          'Brak rozszerzenia portfela w przeglądarce',
          'Użyj WalletConnect v2 lub szybkiego logowania Passkey / E-mail AA.',
          'warning'
        );
        return;
      }
      try {
        const accounts = await eth.request({ method: 'eth_requestAccounts' });
        const addr = accounts?.[0];
        if (!addr) throw new Error('Nie wybrano konta portfela.');
        setWeb3Session((prev) => ({
          ...prev,
          connected: true,
          mode: 'eip1193',
          providerLabel: preferredLabel,
          address: addr,
          dcdMemcoinBalance: Math.max(prev.dcdMemcoinBalance, 100),
        }));
        pushToast('Połączono portfel Web3', `${preferredLabel}: ${addr.slice(0, 6)}...${addr.slice(-4)}`, 'success');
      } catch (err) {
        pushToast(
          'Anulowano połączenie portfela',
          err instanceof Error ? err.message : 'Brak autoryzacji EIP-1193.',
          'warning'
        );
      }
    },
    [pushToast]
  );

  const connectWalletConnectOrPasskey = useCallback(
    async (mode: 'walletconnect_v2' | 'passkey_aa', identifier?: string) => {
      const salt = `${user?.uid || 'guest'}-${identifier || Date.now()}`;
      const digest = await computeDppHash({
        nfcUid: salt,
        serialNumber: mode,
        productSku: 'DCD-AA',
        dropName: 'WEB3-OS',
      });
      const pseudoAddr = `0x${digest.replace('sha256:', '').slice(0, 40)}`;
      const label =
        mode === 'walletconnect_v2'
          ? 'WalletConnect v2 Bridge'
          : `Passkey / E-mail AA (${identifier || user?.email || 'Smart Account'})`;

      setWeb3Session((prev) => ({
        ...prev,
        connected: true,
        mode,
        providerLabel: label,
        address: pseudoAddr,
        dcdMemcoinBalance: Math.max(prev.dcdMemcoinBalance, 100),
      }));
      pushToast('Aktywowano konto Web3 / AA', `${label} · ${pseudoAddr.slice(0, 8)}...${pseudoAddr.slice(-4)}`, 'success');
    },
    [user?.uid, user?.email, pushToast]
  );

  const disconnectWeb3Wallet = useCallback(() => {
    setWeb3Session((prev) => ({
      ...prev,
      connected: false,
      mode: 'none',
      providerLabel: 'Niepołączony',
      address: '',
    }));
    pushToast('Rozłączono portfel', 'Sesja Web3 została zamknięta.', 'info');
  }, [pushToast]);

  // Apparel, Publishing Approval Gate & Creator Physical Tasks (Admin-only)
  const addApprovalQueueItem = useCallback(
    async (draft: Omit<ApprovalQueueItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApprovalQueueItem> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const docId = makeDocId('aq');
      const payload = stripUndefined({
        itemType: draft.itemType,
        channel: draft.channel,
        title: draft.title.trim().slice(0, 160),
        content: draft.content.trim().slice(0, 1200),
        linkedSku: draft.linkedSku?.trim().slice(0, 40),
        imageUrl: draft.imageUrl?.trim().slice(0, 300),
        marginPct: typeof draft.marginPct === 'number' ? Math.max(0, Math.min(100, draft.marginPct)) : undefined,
        zeroOverproduction: draft.zeroOverproduction ?? true,
        status: 'pending_admin' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'approvalQueue', docId), payload).catch(() => {});
      const created: ApprovalQueueItem = {
        ...draft,
        id: docId,
        status: 'pending_admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setApprovalQueue((prev) => [created, ...prev]);
      pushToast('Dodano szkic do kolejki akceptacji', `${created.channel}: ${created.title}`, 'info');
      return created;
    },
    [isAdmin, pushToast]
  );

  const decideApprovalItem = useCallback(
    async (item: ApprovalQueueItem, decision: 'approved' | 'rejected') => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const ref = doc(db, 'approvalQueue', item.id);
      const snap = await getDoc(ref).catch(() => null);
      if (snap?.exists()) {
        await updateDoc(ref, { status: decision, updatedAt: serverTimestamp() }).catch(() => {});
      } else {
        const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = item;
        await setDoc(
          ref,
          stripUndefined({
            ...rest,
            status: decision,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        ).catch(() => {});
      }
      setApprovalQueue((prev) => prev.map((a) => (a.id === item.id ? { ...a, status: decision } : a)));
      await logAuditEvent(
        decision === 'approved' ? 'APPROVE_QUEUE_ITEM' : 'REJECT_QUEUE_ITEM',
        'approvalQueue',
        item.id,
        `${item.channel} · ${item.title}`
      );
      pushToast(
        decision === 'approved' ? 'Zatwierdzono do wykonania' : 'Odrzucono szkic',
        `${item.channel}: ${item.title}`,
        decision === 'approved' ? 'success' : 'warning'
      );
    },
    [isAdmin, logAuditEvent, pushToast]
  );

  const addPersonalTask = useCallback(
    async (task: Omit<PersonalCreatorTask, 'id' | 'createdAt' | 'updatedAt'>): Promise<PersonalCreatorTask> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const docId = makeDocId('pt');
      const payload = {
        category: task.category,
        title: task.title.trim().slice(0, 160),
        counterpart: task.counterpart.trim().slice(0, 160),
        contactInfo: task.contactInfo.trim().slice(0, 200),
        summary: task.summary.trim().slice(0, 600),
        dueDate: task.dueDate.trim().slice(0, 40),
        requiresPhysicalContact: Boolean(task.requiresPhysicalContact),
        status: task.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'personalTasks', docId), payload).catch(() => {});
      const created: PersonalCreatorTask = {
        ...task,
        id: docId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setPersonalTasks((prev) => [created, ...prev]);
      pushToast('Dodano sprawę osobistą Twórcy', created.title, 'info');
      return created;
    },
    [isAdmin, pushToast]
  );

  const updatePersonalTaskStatus = useCallback(
    async (task: PersonalCreatorTask, status: PersonalCreatorTask['status']) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const ref = doc(db, 'personalTasks', task.id);
      const snap = await getDoc(ref).catch(() => null);
      if (snap?.exists()) {
        await updateDoc(ref, { status, updatedAt: serverTimestamp() }).catch(() => {});
      } else {
        const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = task;
        await setDoc(ref, {
          ...rest,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      setPersonalTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
      pushToast('Zaktualizowano status sprawy', `${task.title} → ${status}`, 'info');
    },
    [isAdmin, pushToast]
  );

  const runDailySupervisorAgent = useCallback(
    async (focusCollection = 'Kolekcja Streetwear & Haft 3D'): Promise<{ draftsAdded: number; tasksAdded: number }> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const res = await fetch('/api/agents/daily-supervisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focusCollection,
          activeProductsCount: products.length,
          activeReptilesCount: reptiles.length,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        drafts?: Array<Record<string, unknown>>;
        personalTasks?: Array<Record<string, unknown>>;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'Agent nadzoru nie zwrócił pakietu szkiców.');
      }

      const batch = writeBatch(db);
      const createdDrafts: ApprovalQueueItem[] = [];
      for (const raw of (data.drafts || []).slice(0, 8)) {
        const id = makeDocId('aq');
        const item: Omit<ApprovalQueueItem, 'id' | 'createdAt' | 'updatedAt'> = {
          itemType:
            raw.itemType === 'product_draft' ||
            raw.itemType === 'factory_order' ||
            raw.itemType === 'document_letter'
              ? raw.itemType
              : 'social_post',
          channel: (String(raw.channel || 'Facebook Profil').slice(0, 64) as ApprovalQueueItem['channel']),
          title: String(raw.title || 'Szkic DCD').slice(0, 160),
          content: String(raw.content || '').slice(0, 1200),
          linkedSku: raw.linkedSku ? String(raw.linkedSku).slice(0, 40) : undefined,
          imageUrl: raw.imageUrl ? String(raw.imageUrl).slice(0, 300) : ASSETS.hoodie,
          marginPct: typeof raw.marginPct === 'number' ? raw.marginPct : 46,
          zeroOverproduction: true,
          status: 'pending_admin',
        };
        batch.set(
          doc(db, 'approvalQueue', id),
          stripUndefined({ ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
        );
        createdDrafts.push({ ...item, id });
      }

      const createdTasks: PersonalCreatorTask[] = [];
      for (const raw of (data.personalTasks || []).slice(0, 5)) {
        const id = makeDocId('pt');
        const task: Omit<PersonalCreatorTask, 'id' | 'createdAt' | 'updatedAt'> = {
          category:
            raw.category === 'urzad' || raw.category === 'klient' || raw.category === 'partner_zoo_szwalnia'
              ? raw.category
              : 'osobiste',
          title: String(raw.title || 'Sprawa do kontaktu').slice(0, 160),
          counterpart: String(raw.counterpart || 'Kontrahent').slice(0, 160),
          contactInfo: String(raw.contactInfo || 'Daniel Leśniak · tel. 667 040 109').slice(0, 200),
          summary: String(raw.summary || '').slice(0, 600),
          dueDate: String(raw.dueDate || new Date().toISOString().slice(0, 10)).slice(0, 40),
          requiresPhysicalContact: raw.requiresPhysicalContact !== false,
          status: 'do_zalatwienia',
        };
        batch.set(doc(db, 'personalTasks', id), {
          ...task,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdTasks.push({ ...task, id });
      }

      await batch.commit().catch(() => {});
      if (createdDrafts.length > 0) setApprovalQueue((prev) => [...createdDrafts, ...prev]);
      if (createdTasks.length > 0) setPersonalTasks((prev) => [...createdTasks, ...prev]);

      await logAuditEvent(
        'RUN_DAILY_SUPERVISOR',
        'approvalQueue',
        focusCollection,
        `Wygenerowano ${createdDrafts.length} szkiców do akceptacji Admina oraz ${createdTasks.length} spraw osobistych.`
      );
      pushToast(
        'Codzienny Agent Nadzoru gotowy',
        `Przygotowano ${createdDrafts.length} szkiców (wymagana akceptacja Admina) i ${createdTasks.length} spraw kontaktu.`,
        'success'
      );
      return { draftsAdded: createdDrafts.length, tasksAdded: createdTasks.length };
    },
    [isAdmin, products.length, reptiles.length, logAuditEvent, pushToast]
  );

  // Social Profile, Photo Gallery, Comments, Friendships & Direct Messages Actions
  const loadCommentsForPhoto = useCallback(async (photoId: string): Promise<PhotoComment[]> => {
    try {
      const snap = await getDocs(
        query(collection(db, 'photoComments'), where('photoId', '==', photoId), limit(60))
      );
      const list = snap.docs
        .map((d) => {
          const raw = d.data() as Omit<PhotoComment, 'id'>;
          return {
            ...raw,
            id: d.id,
            authorName: resolveCommunityNickname(raw.authorName, raw.authorUid),
            authorAvatarUrl: resolveCommunityAvatar(raw.authorAvatarUrl, raw.authorUid),
          };
        })
        .sort((a, b) => {
          const ta =
            typeof a.createdAt === 'object' && a.createdAt && 'seconds' in a.createdAt ? a.createdAt.seconds : 0;
          const tb =
            typeof b.createdAt === 'object' && b.createdAt && 'seconds' in b.createdAt ? b.createdAt.seconds : 0;
          return ta - tb;
        });
      setPhotoCommentsByPhoto((prev) => ({ ...prev, [photoId]: list }));
      return list;
    } catch {
      return [];
    }
  }, []);

  const updateSocialProfile = useCallback(
    async (patch: {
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
    }) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      const uidVal = user.uid;
      const pubRef = doc(db, 'publicProfiles', uidVal);
      const rawNick = patch.displayName.trim().slice(0, 120);
      const knownPrivate = profile?.displayName || user.displayName || user.email || '';
      const autoRolledNick = isLikelyRealPersonName(rawNick, knownPrivate);
      const cleanName = autoRolledNick ? rollFreshRandomPseudonym() : rawNick;
      const rawAvatar = patch.avatarUrl.slice(0, 180000).trim();
      const autoRolledAvatar =
        !rawAvatar || rawAvatar.includes('googleusercontent.com') || rawAvatar.includes('ggpht.com');
      const cleanAvatar = autoRolledAvatar ? rollRandomCrocMemeAvatar() : rawAvatar;
      const cleanBio = patch.bio.trim().slice(0, 400);
      const cleanCountry =
        patch.country !== undefined ? patch.country.trim().slice(0, 80) : myPublicProfile?.country;
      const cleanRegion =
        patch.region !== undefined ? patch.region.trim().slice(0, 80) : myPublicProfile?.region;
      const cleanCity = (patch.city ?? myPublicProfile?.city ?? '').trim().slice(0, 80);
      const cleanAge =
        typeof patch.age === 'number' && patch.age >= 18 && patch.age <= 120
          ? Math.round(patch.age)
          : myPublicProfile?.age;
      const cleanBirthVerified =
        typeof patch.birthDateVerified === 'boolean'
          ? patch.birthDateVerified
          : myPublicProfile?.birthDateVerified;
      const cleanGender =
        patch.gender === 'mezczyzna' || patch.gender === 'kobieta'
          ? patch.gender
          : myPublicProfile?.gender;
      const cleanVisibility: CommunityVisibilityStatus =
        patch.visibilityStatus === 'online' ||
        patch.visibilityStatus === 'busy' ||
        patch.visibilityStatus === 'hidden'
          ? patch.visibilityStatus
          : myPublicProfile?.visibilityStatus || 'online';
      const cleanMapPinEnabled =
        typeof patch.mapPinEnabled === 'boolean'
          ? patch.mapPinEnabled
          : Boolean(myPublicProfile?.mapPinEnabled);
      const cleanApproxLat =
        typeof patch.approxLat === 'number' && patch.approxLat >= -90 && patch.approxLat <= 90
          ? Number(patch.approxLat.toFixed(3))
          : myPublicProfile?.approxLat;
      const cleanApproxLng =
        typeof patch.approxLng === 'number' && patch.approxLng >= -180 && patch.approxLng <= 180
          ? Number(patch.approxLng.toFixed(3))
          : myPublicProfile?.approxLng;
      const cleanBlurKm =
        typeof patch.locationBlurKm === 'number' &&
        patch.locationBlurKm >= 10 &&
        patch.locationBlurKm <= 20
          ? Number(patch.locationBlurKm.toFixed(1))
          : myPublicProfile?.locationBlurKm;
      const cleanDelayedAt =
        patch.locationDelayedAt !== undefined
          ? patch.locationDelayedAt.slice(0, 40)
          : myPublicProfile?.locationDelayedAt;
      const cleanSpecies = (patch.favoriteSpecies ?? myPublicProfile?.favoriteSpecies ?? '')
        .trim()
        .slice(0, 80);
      const cleanFacebook =
        patch.facebookUrl !== undefined
          ? sanitizeExternalUrl(patch.facebookUrl)
          : myPublicProfile?.facebookUrl || '';

      const baseFields = stripUndefined({
        displayName: cleanName,
        avatarUrl: cleanAvatar,
        bio: cleanBio,
        commentPolicy: patch.commentPolicy,
        country: cleanCountry,
        region: cleanRegion,
        city: cleanCity,
        age: cleanAge,
        birthDateVerified: cleanBirthVerified,
        gender: cleanGender,
        visibilityStatus: cleanVisibility,
        mapPinEnabled: cleanMapPinEnabled,
        approxLat: cleanApproxLat,
        approxLng: cleanApproxLng,
        locationBlurKm: cleanBlurKm,
        locationDelayedAt: cleanDelayedAt,
        favoriteSpecies: cleanSpecies,
        facebookUrl: cleanFacebook,
      });

      try {
        const existingSnap = await getDoc(pubRef);
        if (existingSnap.exists()) {
          await updateDoc(pubRef, {
            ...baseFields,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(pubRef, {
            uid: uidVal,
            ...baseFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const updated: PublicUserProfile = {
          uid: uidVal,
          displayName: cleanName,
          avatarUrl: cleanAvatar,
          bio: cleanBio,
          commentPolicy: patch.commentPolicy,
          ...(cleanCountry !== undefined ? { country: cleanCountry } : {}),
          ...(cleanRegion !== undefined ? { region: cleanRegion } : {}),
          city: cleanCity,
          ...(cleanAge !== undefined ? { age: cleanAge } : {}),
          ...(cleanBirthVerified !== undefined ? { birthDateVerified: cleanBirthVerified } : {}),
          ...(cleanGender !== undefined ? { gender: cleanGender } : {}),
          visibilityStatus: cleanVisibility,
          mapPinEnabled: cleanMapPinEnabled,
          ...(cleanApproxLat !== undefined ? { approxLat: cleanApproxLat } : {}),
          ...(cleanApproxLng !== undefined ? { approxLng: cleanApproxLng } : {}),
          ...(cleanBlurKm !== undefined ? { locationBlurKm: cleanBlurKm } : {}),
          ...(cleanDelayedAt !== undefined ? { locationDelayedAt: cleanDelayedAt } : {}),
          favoriteSpecies: cleanSpecies,
          facebookUrl: cleanFacebook,
        };
        setMyPublicProfile(updated);
        setPublicProfiles((prev) => {
          const idx = prev.findIndex((p) => p.uid === uidVal);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = updated;
            return copy;
          }
          return [updated, ...prev];
        });
        pushToast(
          'Zaktualizowano profil społeczności',
          autoRolledNick
            ? `Wylosowano anonimowy pseudonim (${cleanName}) i zapisano profil.`
            : `Pseudonim ${cleanName} oraz ustawienia prywatności i mapy zostały zapisane.`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${uidVal}`);
      }
    },
    [user, profile, myPublicProfile, pushToast]
  );

  const uploadUserPhoto = useCallback(
    async (input: {
      imageDataUrl: string;
      caption: string;
      allowComments: boolean;
      speciesTag?: string;
    }): Promise<UserPhoto> => {
      if (!user?.uid) throw new Error('Musisz być zalogowany, aby dodać zdjęcie.');
      const photoId = makeDocId('up');
      const ownerName = (
        myPublicProfile?.displayName ||
        resolveCommunityNickname(undefined, user.uid, profile?.displayName || user.displayName)
      ).slice(0, 120);
      const ownerAvatarUrl = resolveCommunityAvatar(myPublicProfile?.avatarUrl, user.uid).slice(0, 180000);
      const cleanImage = input.imageDataUrl.slice(0, 450000);
      if (!cleanImage) throw new Error('Wybierz zdjęcie do publikacji.');

      const docPayload = stripUndefined({
        ownerUid: user.uid,
        ownerName,
        ownerAvatarUrl,
        imageDataUrl: cleanImage,
        caption: input.caption.trim().slice(0, 300),
        allowComments: input.allowComments,
        speciesTag: input.speciesTag ? input.speciesTag.trim().slice(0, 80) : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await setDoc(doc(db, 'userPhotos', photoId), docPayload);
        const created: UserPhoto = {
          id: photoId,
          ownerUid: user.uid,
          ownerName,
          ownerAvatarUrl,
          imageDataUrl: cleanImage,
          caption: input.caption.trim().slice(0, 300),
          allowComments: input.allowComments,
          speciesTag: input.speciesTag?.trim().slice(0, 80),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setUserPhotos((prev) => [created, ...prev]);

        // Notify all accepted friends about the newly uploaded photo
        const acceptedFriendUids = Array.from(
          new Set(
            friendships
              .filter((f) => f.status === 'accepted')
              .map((f) => (f.userA === user.uid ? f.userB : f.userA))
              .filter((fUid) => Boolean(fUid) && fUid !== user.uid)
          )
        );
        if (acceptedFriendUids.length > 0) {
          const captionSnippet = input.caption.trim().slice(0, 90);
          const bodyText = captionSnippet
            ? `${ownerName} dodał(a) nowe zdjęcie: „${captionSnippet}”`
            : `${ownerName} opublikował(a) nowe zdjęcie w swojej galerii społeczności DCD.`;
          await Promise.all(
            acceptedFriendUids.map((friendUid) => {
              const notifId = makeDocId('ntf');
              return setDoc(doc(db, 'notifications', notifId), {
                userId: friendUid,
                type: 'friend_photo',
                title: `Nowe zdjęcie znajomego: ${ownerName}`.slice(0, 120),
                body: bodyText.slice(0, 400),
                orderNumber: photoId.slice(0, 40),
                read: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            })
          );
        }

        pushToast(
          'Dodano zdjęcie do galerii',
          acceptedFriendUids.length > 0
            ? `Zdjęcie jest widoczne i powiadomiono ${acceptedFriendUids.length} znajomych.`
            : 'Zdjęcie jest już widoczne na Twoim profilu.',
          'success'
        );
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `userPhotos/${photoId}`);
        throw err;
      }
    },
    [user, myPublicProfile, profile, friendships, pushToast]
  );

  const togglePhotoComments = useCallback(
    async (photo: UserPhoto, allowComments: boolean) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      try {
        await updateDoc(doc(db, 'userPhotos', photo.id), {
          allowComments,
          updatedAt: serverTimestamp(),
        });
        setUserPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, allowComments } : p)));
        pushToast(
          allowComments ? 'Komentarze włączone' : 'Komentarze wyłączone',
          'Zaktualizowano ustawienia komentarzy pod zdjęciem.',
          'info'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `userPhotos/${photo.id}`);
      }
    },
    [user?.uid, pushToast]
  );

  const deleteUserPhoto = useCallback(
    async (photoId: string) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      try {
        await deleteDoc(doc(db, 'userPhotos', photoId));
        setUserPhotos((prev) => prev.filter((p) => p.id !== photoId));
        pushToast('Usunięto zdjęcie', 'Zdjęcie zostało usunięte z Twojej galerii.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `userPhotos/${photoId}`);
      }
    },
    [user?.uid, pushToast]
  );

  const addPhotoComment = useCallback(
    async (photo: UserPhoto, text: string) => {
      if (!user?.uid) throw new Error('Zaloguj się, aby dodać komentarz.');
      const cleanText = text.trim().slice(0, 500);
      if (!cleanText) return;
      const commentId = makeDocId('pc');
      const authorName = (
        myPublicProfile?.displayName ||
        resolveCommunityNickname(undefined, user.uid, profile?.displayName || user.displayName)
      ).slice(0, 120);
      const authorAvatarUrl = resolveCommunityAvatar(myPublicProfile?.avatarUrl, user.uid).slice(0, 180000);

      try {
        await setDoc(doc(db, 'photoComments', commentId), {
          photoId: photo.id,
          photoOwnerUid: photo.ownerUid,
          authorUid: user.uid,
          authorName,
          authorAvatarUrl,
          text: cleanText,
          createdAt: serverTimestamp(),
        });
        const newComment: PhotoComment = {
          id: commentId,
          photoId: photo.id,
          photoOwnerUid: photo.ownerUid,
          authorUid: user.uid,
          authorName,
          authorAvatarUrl,
          text: cleanText,
          createdAt: new Date().toISOString(),
        };
        setPhotoCommentsByPhoto((prev) => ({
          ...prev,
          [photo.id]: [...(prev[photo.id] || []), newComment],
        }));
        pushToast('Dodano komentarz', 'Twój komentarz został opublikowany.', 'success');
      } catch (err) {
        pushToast(
          'Nie można dodać komentarza',
          'Właściciel zdjęcia ograniczył możliwość komentowania.',
          'warning'
        );
        handleFirestoreError(err, OperationType.CREATE, `photoComments/${commentId}`);
      }
    },
    [user, myPublicProfile, profile, pushToast]
  );

  const deletePhotoComment = useCallback(
    async (comment: PhotoComment) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      try {
        await deleteDoc(doc(db, 'photoComments', comment.id));
        setPhotoCommentsByPhoto((prev) => ({
          ...prev,
          [comment.photoId]: (prev[comment.photoId] || []).filter((c) => c.id !== comment.id),
        }));
        pushToast('Usunięto komentarz', undefined, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `photoComments/${comment.id}`);
      }
    },
    [user?.uid, pushToast]
  );

  const sendFriendRequest = useCallback(
    async (target: PublicUserProfile) => {
      if (!user?.uid) throw new Error('Zaloguj się, aby dodawać znajomych.');
      if (target.uid === user.uid) return;
      const [userA, userB] = user.uid < target.uid ? [user.uid, target.uid] : [target.uid, user.uid];
      const pairId = `${userA}__${userB}`;
      const requesterName = resolveCommunityNickname(
        myPublicProfile?.displayName,
        user.uid,
        profile?.displayName || user.displayName
      ).slice(0, 120);
      const recipientName = resolveCommunityNickname(target.displayName, target.uid).slice(0, 120);
      const requesterRealName = (
        `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() ||
        profile?.displayName ||
        user.displayName ||
        ''
      )
        .trim()
        .slice(0, 120);

      try {
        await setDoc(
          doc(db, 'friendships', pairId),
          stripUndefined({
            userA,
            userB,
            requesterId: user.uid,
            recipientId: target.uid,
            requesterName,
            recipientName,
            requesterRealName: requesterRealName || undefined,
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        const record: FriendshipRecord = {
          id: pairId,
          userA,
          userB,
          requesterId: user.uid,
          recipientId: target.uid,
          requesterName,
          recipientName,
          ...(requesterRealName ? { requesterRealName } : {}),
          status: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setFriendships((prev) => [record, ...prev.filter((f) => f.id !== pairId)]);
        pushToast('Wysłano zaproszenie', `Zaproszenie do znajomych wysłane do: ${target.displayName}.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `friendships/${pairId}`);
      }
    },
    [user, myPublicProfile, profile, pushToast]
  );

  const acceptFriendRequest = useCallback(
    async (friendship: FriendshipRecord) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      const recipientRealName = (
        `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() ||
        profile?.displayName ||
        user.displayName ||
        ''
      )
        .trim()
        .slice(0, 120);

      try {
        await updateDoc(
          doc(db, 'friendships', friendship.id),
          stripUndefined({
            status: 'accepted',
            recipientRealName: recipientRealName || undefined,
            updatedAt: serverTimestamp(),
          })
        );
        setFriendships((prev) =>
          prev.map((f) =>
            f.id === friendship.id
              ? {
                  ...f,
                  status: 'accepted',
                  ...(recipientRealName ? { recipientRealName } : {}),
                }
              : f
          )
        );
        pushToast(
          'Zaakceptowano zaproszenie',
          `${friendship.requesterName} jest teraz Twoim znajomym — odblokowano dane profilowe w zakładce Znajomi.`,
          'success'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `friendships/${friendship.id}`);
      }
    },
    [user, profile, pushToast]
  );

  const removeFriendship = useCallback(
    async (friendshipId: string) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      try {
        await deleteDoc(doc(db, 'friendships', friendshipId));
        setFriendships((prev) => prev.filter((f) => f.id !== friendshipId));
        pushToast('Usunięto ze znajomych', 'Relacja znajomości została usunięta.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `friendships/${friendshipId}`);
      }
    },
    [user?.uid, pushToast]
  );

  const deletePublicProfileAdmin = useCallback(
    async (targetUid: string) => {
      if (!user?.uid || !isAdmin) {
        throw new Error('Tylko administrator może usunąć profil z katalogu społeczności.');
      }
      if (!targetUid || targetUid === user.uid) return;
      try {
        await deleteDoc(doc(db, 'publicProfiles', targetUid));
        setPublicProfiles((prev) => prev.filter((p) => p.uid !== targetUid));
        pushToast('Usunięto profil ze społeczności', 'Profil został usunięty przez administratora.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `publicProfiles/${targetUid}`);
      }
    },
    [user?.uid, isAdmin, pushToast]
  );

  const acceptCommunityRules = useCallback(async () => {
    if (!user?.uid) throw new Error('Musisz być zalogowany.');
    const acceptedAt = new Date().toISOString();
    try {
      localStorage.setItem(`dcd_community_rules_v1_${user.uid}`, acceptedAt);
    } catch {
      // Ignore storage error
    }
    setProfile((prev) =>
      prev ? { ...prev, communityRulesAccepted: true, communityRulesAcceptedAt: acceptedAt } : prev
    );
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        communityRulesAccepted: true,
        communityRulesAcceptedAt: acceptedAt,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Keep local acceptance active if Firestore profile doc isn't initialized yet
    }
    pushToast(
      'Zaakceptowano Regulamin Społeczności Dillo',
      'Masz teraz dostęp do profili, galerii zdjęć oraz czatu społeczności DCD.',
      'success'
    );
  }, [user?.uid, pushToast]);

  const submitCommunityReport = useCallback(
    async (input: {
      profileIdOrLink: string;
      targetUid?: string;
      reason: CommunityReportReason;
      details?: string;
    }): Promise<CommunityReport> => {
      if (!user?.uid) throw new Error('Zaloguj się, aby wysłać zgłoszenie naruszenia.');
      const reportId = makeDocId('rep');
      const reporterNick = resolveCommunityNickname(
        myPublicProfile?.displayName,
        user.uid,
        profile?.displayName || user.displayName
      ).slice(0, 120);
      const cleanProfileId = input.profileIdOrLink.trim().slice(0, 240);
      if (!cleanProfileId) throw new Error('Podaj nazwę użytkownika lub link do profilu.');
      const cleanDetails = (input.details || '').trim().slice(0, 600);
      const cleanTargetUid = input.targetUid ? input.targetUid.trim().slice(0, 128) : undefined;

      const payload = stripUndefined({
        reporterUid: user.uid,
        reporterNick,
        profileIdOrLink: cleanProfileId,
        targetUid: cleanTargetUid,
        reason: input.reason,
        details: cleanDetails || undefined,
        status: 'pending' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await setDoc(doc(db, 'communityReports', reportId), payload);
        const created: CommunityReport = {
          id: reportId,
          reporterUid: user.uid,
          reporterNick,
          profileIdOrLink: cleanProfileId,
          ...(cleanTargetUid ? { targetUid: cleanTargetUid } : {}),
          reason: input.reason,
          ...(cleanDetails ? { details: cleanDetails } : {}),
          status: 'pending',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (isAdmin) {
          setCommunityReports((prev) => [created, ...prev]);
        }
        pushToast(
          'Zgłoszenie przyjęte do moderacji',
          'Dziękujemy. Po zatwierdzeniu naruszenia profil i zdjęcia zostaną trwale usunięte.',
          'success'
        );
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `communityReports/${reportId}`);
        throw err;
      }
    },
    [user, myPublicProfile, profile, isAdmin, pushToast]
  );

  const moderateCommunityReport = useCallback(
    async (report: CommunityReport, decision: 'approved_removed' | 'dismissed') => {
      if (!user?.uid || !isAdmin) throw new Error('Tylko administrator może moderować zgłoszenia.');
      try {
        await updateDoc(doc(db, 'communityReports', report.id), {
          status: decision,
          updatedAt: serverTimestamp(),
        });
        setCommunityReports((prev) =>
          prev.map((r) => (r.id === report.id ? { ...r, status: decision } : r))
        );

        if (decision === 'approved_removed') {
          const needle = report.profileIdOrLink.replace(/^@/, '').trim().toLowerCase();
          const matchedProfile =
            (report.targetUid ? publicProfiles.find((p) => p.uid === report.targetUid) : undefined) ||
            publicProfiles.find(
              (p) =>
                p.uid.toLowerCase() === needle ||
                p.displayName.toLowerCase() === needle ||
                report.profileIdOrLink.toLowerCase().includes(p.uid.toLowerCase())
            );
          const resolvedTargetUid = report.targetUid || matchedProfile?.uid;

          if (resolvedTargetUid && resolvedTargetUid !== user.uid) {
            await deleteDoc(doc(db, 'publicProfiles', resolvedTargetUid)).catch(() => {});
            const targetPhotosSnap = await getDocs(
              query(collection(db, 'userPhotos'), where('ownerUid', '==', resolvedTargetUid), limit(50))
            ).catch(() => null);
            if (targetPhotosSnap && !targetPhotosSnap.empty) {
              await Promise.all(
                targetPhotosSnap.docs.map((ph) => deleteDoc(ph.ref).catch(() => {}))
              );
            }
            setPublicProfiles((prev) => prev.filter((p) => p.uid !== resolvedTargetUid));
            setUserPhotos((prev) => prev.filter((ph) => ph.ownerUid !== resolvedTargetUid));
          }
          pushToast(
            'Zatwierdzono zgłoszenie (§ 4.2)',
            resolvedTargetUid
              ? 'Profil oraz powiązane zdjęcia zostały trwale usunięte z platformy.'
              : 'Zgłoszenie oznaczone jako zatwierdzone.',
            'info'
          );
        } else {
          pushToast('Odrzucono zgłoszenie', 'Zgłoszenie zostało oznaczone jako odrzucone.', 'info');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `communityReports/${report.id}`);
      }
    },
    [user?.uid, isAdmin, publicProfiles, userPhotos, pushToast]
  );

  const sendDirectMessage = useCallback(
    async (recipient: PublicUserProfile, text: string) => {
      if (!user?.uid) throw new Error('Zaloguj się, aby wysyłać wiadomości.');
      if (recipient.uid === user.uid) return;
      const cleanText = text.trim().slice(0, 1000);
      if (!cleanText) return;
      const msgId = makeDocId('dm');
      const senderName = resolveCommunityNickname(
        myPublicProfile?.displayName,
        user.uid,
        profile?.displayName || user.displayName
      ).slice(0, 120);
      const recipientName = resolveCommunityNickname(recipient.displayName, recipient.uid).slice(0, 120);

      try {
        await setDoc(doc(db, 'directMessages', msgId), {
          senderId: user.uid,
          recipientId: recipient.uid,
          senderName,
          recipientName,
          text: cleanText,
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const created: DirectMessage = {
          id: msgId,
          senderId: user.uid,
          recipientId: recipient.uid,
          senderName,
          recipientName,
          text: cleanText,
          read: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setDirectMessages((prev) => [...prev, created]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `directMessages/${msgId}`);
      }
    },
    [user, myPublicProfile, profile]
  );

  const markDirectMessagesReadWith = useCallback(
    async (senderUid: string) => {
      if (!user?.uid) return;
      const unreadFromSender = directMessages.filter(
        (m) => m.senderId === senderUid && m.recipientId === user.uid && !m.read
      );
      if (unreadFromSender.length === 0) return;

      const batch = writeBatch(db);
      for (const msg of unreadFromSender.slice(0, 30)) {
        batch.update(doc(db, 'directMessages', msg.id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit().catch(() => {});
      setDirectMessages((prev) =>
        prev.map((m) =>
          m.senderId === senderUid && m.recipientId === user.uid ? { ...m, read: true } : m
        )
      );
    },
    [user?.uid, directMessages]
  );

  const deleteDirectMessage = useCallback(
    async (messageId: string) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      try {
        await deleteDoc(doc(db, 'directMessages', messageId));
        setDirectMessages((prev) => prev.filter((m) => m.id !== messageId));
        pushToast(
          'Usunięto wiadomość trwale',
          'Wiadomość została nieodwracalnie skasowana z serwerów (Zero-Retention).',
          'info'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `directMessages/${messageId}`);
      }
    },
    [user?.uid, pushToast]
  );

  const clearDirectConversation = useCallback(
    async (partnerUid: string) => {
      if (!user?.uid) throw new Error('Musisz być zalogowany.');
      const targets = directMessages.filter(
        (m) =>
          (m.senderId === user.uid && m.recipientId === partnerUid) ||
          (m.senderId === partnerUid && m.recipientId === user.uid)
      );
      if (targets.length === 0) return;

      try {
        for (let i = 0; i < targets.length; i += 350) {
          const chunk = targets.slice(i, i + 350);
          const batch = writeBatch(db);
          for (const msg of chunk) {
            batch.delete(doc(db, 'directMessages', msg.id));
          }
          await batch.commit();
        }
        const deletedIds = new Set(targets.map((m) => m.id));
        setDirectMessages((prev) => prev.filter((m) => !deletedIds.has(m.id)));
        pushToast(
          'Wyczyszczono historię czatu',
          `Usunięto trwale ${targets.length} wiadomości (architektura Zero-Retention).`,
          'info'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `directMessages/conversation_${partnerUid}`);
      }
    },
    [user?.uid, directMessages, pushToast]
  );

  // Live Site Content, Hero Graphics & Interface Config (Admin write, Public read)
  const saveSiteConfig = useCallback(
    async (
      patch: Partial<Omit<SiteInterfaceConfig, 'id' | 'updatedAt' | 'updatedBy'>>
    ): Promise<SiteInterfaceConfig> => {
      if (!user?.uid || !isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const merged = { ...siteConfig, ...patch };
      const cleanHeroImg = (merged.heroImageUrl || ASSETS.brandLogo).trim();
      const safeHeroImg = cleanHeroImg.startsWith('data:') ? ASSETS.brandLogo : cleanHeroImg.slice(0, 300);
      const next: SiteInterfaceConfig = {
        id: 'global',
        isPublic: true,
        heroTitle: (merged.heroTitle || DEFAULT_SITE_CONFIG.heroTitle).trim().slice(0, 140),
        heroImageUrl: safeHeroImg || ASSETS.brandLogo,
        heroPrimaryCtaLabel: (merged.heroPrimaryCtaLabel || DEFAULT_SITE_CONFIG.heroPrimaryCtaLabel)
          .trim()
          .slice(0, 50),
        heroSecondaryCtaLabel: (merged.heroSecondaryCtaLabel || DEFAULT_SITE_CONFIG.heroSecondaryCtaLabel)
          .trim()
          .slice(0, 50),
        marketplaceTitle: (merged.marketplaceTitle || DEFAULT_SITE_CONFIG.marketplaceTitle).trim().slice(0, 80),
        phygitalHeading: (merged.phygitalHeading || DEFAULT_SITE_CONFIG.phygitalHeading).trim().slice(0, 140),
        phygitalSubtitle: (merged.phygitalSubtitle || DEFAULT_SITE_CONFIG.phygitalSubtitle).trim().slice(0, 240),
        aboutHeadline: (merged.aboutHeadline || DEFAULT_SITE_CONFIG.aboutHeadline).trim().slice(0, 140),
        aboutLead: (merged.aboutLead || DEFAULT_SITE_CONFIG.aboutLead).trim().slice(0, 500),
        promoBannerText: (merged.promoBannerText || '').trim().slice(0, 240),
        showPromoBanner: Boolean(merged.showPromoBanner),
        accentColorHex: /^#[0-9A-Fa-f]{6}$/.test((merged.accentColorHex || '').trim())
          ? merged.accentColorHex.trim()
          : '#DFB85B',
        cardRadiusPx: Math.max(4, Math.min(24, Math.round(Number(merged.cardRadiusPx) || 16))),
        heroHeightMode:
          merged.heroHeightMode === 'compact' || merged.heroHeightMode === 'tall'
            ? merged.heroHeightMode
            : 'standard',
        updatedBy: user.uid.slice(0, 128),
      };

      const { id: _stripId, ...firestorePayload } = next;
      try {
        await setDoc(doc(db, 'siteConfig', 'global'), {
          ...firestorePayload,
          updatedAt: serverTimestamp(),
        });
        setSiteConfig({ ...next, updatedAt: new Date().toISOString() });
        await logAuditEvent(
          'UPDATE_SITE_CONFIG',
          'siteConfig',
          'global',
          `Opublikowano zmiany strony i interfejsu (${next.accentColorHex}, ${next.heroHeightMode})`
        );
        pushToast('Opublikowano zmiany na żywo', 'Nowe teksty, grafika Hero oraz styl interfejsu są aktywne.', 'success');
        return next;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteConfig/global');
        throw err;
      }
    },
    [user?.uid, isAdmin, siteConfig, logAuditEvent, pushToast]
  );

  const resetSiteConfig = useCallback(async () => {
    await saveSiteConfig({
      isPublic: DEFAULT_SITE_CONFIG.isPublic,
      heroTitle: DEFAULT_SITE_CONFIG.heroTitle,
      heroImageUrl: DEFAULT_SITE_CONFIG.heroImageUrl,
      heroPrimaryCtaLabel: DEFAULT_SITE_CONFIG.heroPrimaryCtaLabel,
      heroSecondaryCtaLabel: DEFAULT_SITE_CONFIG.heroSecondaryCtaLabel,
      marketplaceTitle: DEFAULT_SITE_CONFIG.marketplaceTitle,
      phygitalHeading: DEFAULT_SITE_CONFIG.phygitalHeading,
      phygitalSubtitle: DEFAULT_SITE_CONFIG.phygitalSubtitle,
      aboutHeadline: DEFAULT_SITE_CONFIG.aboutHeadline,
      aboutLead: DEFAULT_SITE_CONFIG.aboutLead,
      promoBannerText: DEFAULT_SITE_CONFIG.promoBannerText,
      showPromoBanner: DEFAULT_SITE_CONFIG.showPromoBanner,
      accentColorHex: DEFAULT_SITE_CONFIG.accentColorHex,
      cardRadiusPx: DEFAULT_SITE_CONFIG.cardRadiusPx,
      heroHeightMode: DEFAULT_SITE_CONFIG.heroHeightMode,
    });
  }, [saveSiteConfig]);

  const saveOutreachRecord = useCallback(
    async (
      record: Omit<OutreachRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
      isNew = true
    ): Promise<OutreachRecord> => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const docId = (record.id || makeDocId('out')).replace(/[^a-zA-Z0-9_-]/g, '');
      const cleanPayload = stripUndefined({
        recordType: record.recordType,
        organizationName: (record.organizationName || 'Instytucja Partnerska').trim().slice(0, 160),
        countryScope: (record.countryScope || 'Global').trim().slice(0, 80),
        contactTarget: (record.contactTarget || '').trim().slice(0, 200),
        subject: (record.subject || 'Dokument partnerski DCD').trim().slice(0, 180),
        bodyContent: (record.bodyContent || 'Treść wniosku DCD.').trim().slice(0, 4000),
        language: record.language,
        status: record.status,
        apiKeyStatus: record.apiKeyStatus ? record.apiKeyStatus.trim().slice(0, 40) : undefined,
        notes: record.notes ? record.notes.trim().slice(0, 500) : undefined,
      });

      const ref = doc(db, 'outreachRecords', docId);
      try {
        const snap = isNew ? null : await getDoc(ref).catch(() => null);
        if (isNew || !snap?.exists()) {
          await setDoc(ref, {
            ...cleanPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            ...cleanPayload,
            updatedAt: serverTimestamp(),
          });
        }
        const saved: OutreachRecord = {
          ...(cleanPayload as Omit<OutreachRecord, 'id'>),
          id: docId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setOutreachRecords((prev) =>
          prev.some((r) => r.id === docId) ? prev.map((r) => (r.id === docId ? saved : r)) : [saved, ...prev]
        );
        return saved;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `outreachRecords/${docId}`);
        throw err;
      }
    },
    [isAdmin]
  );

  const updateOutreachStatus = useCallback(
    async (record: OutreachRecord, status: OutreachRecord['status'], apiKeyStatus?: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      const ref = doc(db, 'outreachRecords', record.id);
      const cleanPatch = stripUndefined({
        status,
        apiKeyStatus: apiKeyStatus ? apiKeyStatus.trim().slice(0, 40) : record.apiKeyStatus,
        updatedAt: serverTimestamp(),
      });
      try {
        await updateDoc(ref, cleanPatch).catch(() => {});
        setOutreachRecords((prev) =>
          prev.map((r) =>
            r.id === record.id
              ? { ...r, status, apiKeyStatus: apiKeyStatus || r.apiKeyStatus }
              : r
          )
        );
        pushToast('Zaktualizowano status dokumentu', `${record.organizationName} → ${status}`, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `outreachRecords/${record.id}`);
      }
    },
    [isAdmin, pushToast]
  );

  const deleteOutreachRecord = useCallback(
    async (id: string) => {
      if (!isAdmin) throw new Error('Wymagane uprawnienia administratora.');
      await deleteDoc(doc(db, 'outreachRecords', id)).catch(() => {});
      setOutreachRecords((prev) => prev.filter((r) => r.id !== id));
      pushToast('Usunięto dokument z archiwum', id, 'info');
    },
    [isAdmin, pushToast]
  );

  const effectiveSandboxActive = mapSettings.sandboxApiEnabled || localSandboxPreview;
  const myPhygitalCards = useMemo(
    () => (user?.uid ? phygitalCards.filter((c) => c.ownerId === user.uid && c.status === 'active') : []),
    [phygitalCards, user?.uid]
  );
  const unclaimedPhygitalCards = useMemo(
    () => phygitalCards.filter((c) => c.status === 'unclaimed'),
    [phygitalCards]
  );
  const myGuardianPassports = useMemo(
    () => (user?.uid ? guardianPassports.filter((g) => g.guardianUserId === user.uid) : []),
    [guardianPassports, user?.uid]
  );
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const unreadMessagesCount = useMemo(
    () => (user?.uid ? directMessages.filter((m) => m.recipientId === user.uid && !m.read).length : 0),
    [directMessages, user?.uid]
  );
  const pendingFriendRequestsCount = useMemo(
    () =>
      user?.uid
        ? friendships.filter((f) => f.recipientId === user.uid && f.status === 'pending').length
        : 0,
    [friendships, user?.uid]
  );

  const myAiDailyLimit = useMemo(() => {
    if (isAdmin) return 9999;
    if (
      mySubscription &&
      (mySubscription.status === 'active' || mySubscription.status === 'pending_upgrade') &&
      typeof mySubscription.dailyLimit === 'number'
    ) {
      return mySubscription.dailyLimit;
    }
    return getAiPlanConfig('free').dailyLimit;
  }, [isAdmin, mySubscription]);

  const consumeAiDailyQuota = useCallback(async (): Promise<{ count: number; limit: number }> => {
    if (!user?.uid) {
      throw new Error('Zaloguj się, aby korzystać z generatora DilloMem.');
    }
    if (isAdmin) {
      return { count: myAiDailyCount + 1, limit: 9999 };
    }
    const dateKey = getTodayDateKey();
    const usageId = `${user.uid}__${dateKey}`;
    const ref = doc(db, 'aiDailyUsage', usageId);
    const snap = await getDoc(ref);
    const currentCount = snap.exists() ? Number((snap.data() as { count?: number }).count || 0) : 0;

    if (currentCount >= myAiDailyLimit) {
      throw new Error(
        `Wykorzystałeś dzienny limit (${myAiDailyLimit}/${myAiDailyLimit}) generacji DilloMem. Wybierz plan Premium lub wróć jutro.`
      );
    }

    if (!snap.exists()) {
      await setDoc(ref, {
        userId: user.uid,
        dateKey,
        count: 1,
        updatedAt: serverTimestamp(),
      });
      setMyAiDailyCount(1);
      return { count: 1, limit: myAiDailyLimit };
    }

    await updateDoc(ref, {
      count: increment(1),
      updatedAt: serverTimestamp(),
    });
    const next = currentCount + 1;
    setMyAiDailyCount(next);
    return { count: next, limit: myAiDailyLimit };
  }, [isAdmin, myAiDailyCount, myAiDailyLimit, user?.uid]);

  const requestPremiumPlanUpgrade = useCallback(
    async (planTier: AiPlanTier) => {
      if (!user?.uid) throw new Error('Zaloguj się, aby wysłać wniosek o plan Premium.');
      if (planTier === 'free') {
        throw new Error('Plan Standard jest już domyślnie aktywny.');
      }
      const ref = doc(db, 'userSubscriptions', user.uid);
      const snap = await getDoc(ref);
      const basePlan = getAiPlanConfig('free');
      const requestedCfg = getAiPlanConfig(planTier);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid: user.uid,
          planTier: 'free',
          dailyLimit: basePlan.dailyLimit,
          pricePln: basePlan.pricePln,
          status: 'pending_upgrade',
          requestedTier: planTier,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          status: 'pending_upgrade',
          requestedTier: planTier,
          updatedAt: serverTimestamp(),
        });
      }
      const nextSub: UserSubscription = {
        uid: user.uid,
        planTier: mySubscription?.planTier || 'free',
        dailyLimit: mySubscription?.dailyLimit || basePlan.dailyLimit,
        pricePln: mySubscription?.pricePln ?? basePlan.pricePln,
        status: 'pending_upgrade',
        requestedTier: planTier,
      };
      setMySubscription(nextSub);
      pushToast(
        'Wysłano wniosek o plan Premium',
        `Zgłoszenie na ${requestedCfg.name} czeka na aktywację przez administratora DilloCrocodillo.`,
        'success'
      );
    },
    [mySubscription, pushToast, user?.uid]
  );

  const updateUserSubscriptionAdmin = useCallback(
    async (
      targetUid: string,
      planTier: AiPlanTier,
      status: UserSubscription['status'] = 'active'
    ) => {
      if (!user?.uid || !isAdmin) {
        throw new Error('Tylko administrator może aktywować lub zmieniać plany Premium.');
      }
      const cfg = getAiPlanConfig(planTier);
      const ref = doc(db, 'userSubscriptions', targetUid);
      const existingSnap = await getDoc(ref).catch(() => null);
      if (existingSnap?.exists()) {
        await updateDoc(ref, {
          planTier,
          dailyLimit: cfg.dailyLimit,
          pricePln: cfg.pricePln,
          status,
          requestedTier: planTier,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid: targetUid,
          planTier,
          dailyLimit: cfg.dailyLimit,
          pricePln: cfg.pricePln,
          status,
          requestedTier: planTier,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const updatedSub: UserSubscription = {
        uid: targetUid,
        planTier,
        dailyLimit: cfg.dailyLimit,
        pricePln: cfg.pricePln,
        status,
        requestedTier: planTier,
      };
      setAllSubscriptions((prev) => {
        const idx = prev.findIndex((s) => s.uid === targetUid);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updatedSub;
          return next;
        }
        return [updatedSub, ...prev];
      });
      if (targetUid === user.uid) {
        setMySubscription(updatedSub);
      }
      pushToast(
        'Zaktualizowano plan DilloMem',
        `Użytkownik ma teraz plan ${cfg.name} (${planTier === 'pro' ? 'bez limitu' : `${cfg.dailyLimit}/dzień`}).`,
        'success'
      );
    },
      [isAdmin, pushToast, user?.uid]
  );

  const createZooReservation = useCallback(
    async (input: {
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
    }): Promise<ZooReservation> => {
      if (!user) {
        throw new Error('Zaloguj się kontem Google, aby zapisać rezerwację lub plan wycieczki ZOO.');
      }
      const id = makeDocId('zres');
      const codeSuffix = id.slice(-6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
      const reservationCode = `DCD-ZOO-${codeSuffix}`;
      const status = input.bookingType === 'ticket' ? 'confirmed' : 'planned';
      const safeStops = input.tourStops
        ? input.tourStops.map((s) => s.trim()).filter(Boolean).slice(0, 10)
        : undefined;

      const firestorePayload = stripUndefined({
        reservationCode,
        userId: user.uid,
        zooId: input.zooId.trim().slice(0, 80),
        zooName: input.zooName.trim().slice(0, 160),
        city: input.city.trim().slice(0, 80),
        country: input.country.trim().slice(0, 80),
        bookingType: input.bookingType,
        visitDate: input.visitDate.trim().slice(0, 20),
        timeSlot: input.timeSlot.trim().slice(0, 20),
        visitorsCount: Math.max(1, Math.min(80, Math.round(input.visitorsCount))),
        totalPln: Math.max(0, Math.min(50000, Math.round(input.totalPln))),
        ticketSummary: input.ticketSummary?.trim().slice(0, 300) || undefined,
        tourType: input.tourType,
        tourStops: safeStops && safeStops.length > 0 ? safeStops : undefined,
        phygitalDiscountApplied:
          input.phygitalDiscountApplied !== undefined ? Boolean(input.phygitalDiscountApplied) : undefined,
        visitorName: input.visitorName?.trim().slice(0, 120) || undefined,
        visitorEmail: input.visitorEmail?.trim().slice(0, 160) || undefined,
        notes: input.notes?.trim().slice(0, 400) || undefined,
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await setDoc(doc(db, 'zooReservations', id), firestorePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `zooReservations/${id}`);
      }

      const localRecord: ZooReservation = {
        id,
        reservationCode,
        userId: user.uid,
        zooId: input.zooId.trim().slice(0, 80),
        zooName: input.zooName.trim().slice(0, 160),
        city: input.city.trim().slice(0, 80),
        country: input.country.trim().slice(0, 80),
        bookingType: input.bookingType,
        visitDate: input.visitDate.trim().slice(0, 20),
        timeSlot: input.timeSlot.trim().slice(0, 20),
        visitorsCount: Math.max(1, Math.min(80, Math.round(input.visitorsCount))),
        totalPln: Math.max(0, Math.min(50000, Math.round(input.totalPln))),
        ticketSummary: input.ticketSummary?.trim().slice(0, 300) || undefined,
        tourType: input.tourType,
        tourStops: safeStops && safeStops.length > 0 ? safeStops : undefined,
        phygitalDiscountApplied: input.phygitalDiscountApplied,
        visitorName: input.visitorName?.trim().slice(0, 120) || undefined,
        visitorEmail: input.visitorEmail?.trim().slice(0, 160) || undefined,
        notes: input.notes?.trim().slice(0, 400) || undefined,
        status,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setZooReservations((prev) => [localRecord, ...prev]);
      pushToast(
        input.bookingType === 'ticket' ? 'Rezerwacja ZOO potwierdzona' : 'Plan wycieczki ZOO zapisany',
        `${localRecord.zooName} · Kod ${reservationCode}`,
        'success'
      );
      return localRecord;
    },
    [pushToast, user]
  );

  const cancelZooReservation = useCallback(
    async (reservationId: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'zooReservations', reservationId), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `zooReservations/${reservationId}`);
      }
      setZooReservations((prev) =>
        prev.map((r) =>
          r.id === reservationId ? { ...r, status: 'cancelled', updatedAt: new Date().toISOString() } : r
        )
      );
      pushToast('Anulowano rezerwację ZOO', 'Status zmieniono na anulowana.', 'info');
    },
    [pushToast, user]
  );

  const value: AppContextValue = {
    view,
    setView,
    focusReptileCode,
    jumpToReptileOnMap,
    clearFocusReptile,
    verifyTokenId,
    clearVerifyToken,
    startGateOpen,
    setStartGateOpen,
    authReady,
    user,
    profile,
    isAdmin,
    signInWithGoogle,
    signInWithFacebook,
    signInWithApple,
    logout,
    updateOwnProfile,
    dbSeeded,
    loadingCatalog,
    quotaExceeded,
    seedDatabase,
    refreshPublicCatalog,
    refreshAdminData,
    mapSettings,
    localSandboxPreview,
    setLocalSandboxPreview,
    effectiveSandboxActive,
    reptiles,
    products,
    connectors,
    orders,
    allUsers,
    phygitalCards,
    myPhygitalCards,
    unclaimedPhygitalCards,
    notifications,
    unreadCount,
    brandSpec,
    fulfillmentConnectors,
    nfcTagDesigns,
    scoutDiscoveries,
    guardianPassports,
    myGuardianPassports,
    mediaLicenses,
    daoProposals,
    auditLogs,
    web3Session,
    cart,
    cartOpen,
    setCartOpen,
    cartCount,
    cartSubtotal,
    cartPatronagePln,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeOrder,
    cancelOwnPendingOrder,
    claimPhygitalCard,
    pushPermission,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    saveMapSettings,
    saveReptile,
    deleteReptile,
    saveProduct,
    deleteProduct,
    clearAllProducts,
    updateOrderStatus,
    saveConnector,
    testConnectorApi,
    mintPhygitalCard,
    updatePhygitalStatus,
    setUserRole,
    saveBrandSpec,
    saveFulfillmentConnector,
    dispatchFulfillmentOrder,
    saveNfcTagDesign,
    runReptileScoutAgent,
    updateScoutDiscoveryStatus,
    adoptDigitalGuardian,
    updateGuardianPassportAdmin,
    submitPartnerZooRecord,
    saveMediaLicense,
    voteDaoProposal,
    saveDaoProposal,
    logAuditEvent,
    connectEip1193Wallet,
    connectWalletConnectOrPasskey,
    disconnectWeb3Wallet,
    approvalQueue,
    personalTasks,
    runDailySupervisorAgent,
    decideApprovalItem,
    addApprovalQueueItem,
    updatePersonalTaskStatus,
    addPersonalTask,
    zooPartnerEntries,
    saveZooPartnerEntry,
    deleteZooPartnerEntry,
    siteConfig,
    outreachRecords,
    saveSiteConfig,
    resetSiteConfig,
    saveOutreachRecord,
    updateOutreachStatus,
    deleteOutreachRecord,
    publicProfiles,
    myPublicProfile,
    userPhotos,
    photoCommentsByPhoto,
    friendships,
    directMessages,
    unreadMessagesCount,
    pendingFriendRequestsCount,
    refreshSocialData,
    loadCommentsForPhoto,
    updateSocialProfile,
    uploadUserPhoto,
    togglePhotoComments,
    deleteUserPhoto,
    addPhotoComment,
    deletePhotoComment,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriendship,
    deletePublicProfileAdmin,
    communityReports,
    acceptCommunityRules,
    submitCommunityReport,
    moderateCommunityReport,
    sendDirectMessage,
    markDirectMessagesReadWith,
    deleteDirectMessage,
    clearDirectConversation,
    zooReservations,
    createZooReservation,
    cancelZooReservation,
    myAiDailyCount,
    myAiDailyLimit,
    mySubscription,
    allSubscriptions,
    consumeAiDailyQuota,
    requestPremiumPlanUpgrade,
    updateUserSubscriptionAdmin,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

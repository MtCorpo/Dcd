import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Cpu,
  Crown,
  Database,
  ExternalLink,
  Facebook,
  Handshake,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Nfc,
  Package,
  Plug,
  Plus,
  RefreshCw,
  Shield,
  ShoppingBag,
  Trash2,
  Upload,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import { uploadLocalGraphicToServer } from '../lib/uploadLocalGraphic';
import { CREATOR_FACEBOOK_URL, sanitizeExternalUrl } from '../lib/socialLinks';
import type {
  AiPlanTier,
  ApiConnector,
  CitesStatus,
  CommunityReportReason,
  CommunityReportStatus,
  ConnectorAuthMode,
  ConnectorStatus,
  HabitatType,
  OrderStatus,
  PhygitalEdition,
  Product,
  ProductCategory,
  Reptile,
  SpeciesGroup,
} from '../types';
import {
  ACTIVE_MARKETPLACE_CATEGORIES,
  AI_PLANS,
  CATEGORY_LABELS,
  CONNECTOR_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PHYGITAL_STATUS_LABELS,
  SPECIES_GROUP_LABELS,
} from '../types';
import { AdminAiCopilotPanel } from './AdminAiCopilotPanel';
import { AdminApiTestingHub } from './AdminApiTestingHub';
import { AdminConservationModule } from './AdminConservationModule';
import { AdminStrategicAgentsSuite } from './AdminStrategicAgentsSuite';
import { AdminZooPartnerPanel } from './AdminZooPartnerPanel';
import { BrandLogo } from './BrandLogo';
import { DilloMemStudio } from './DilloMemStudio';

type AdminTab =
  | 'overview'
  | 'ai_copilot'
  | 'dillomem_apparel'
  | 'products'
  | 'agents_studio'
  | 'conservation'
  | 'zoo_partner'
  | 'orders'
  | 'map'
  | 'connectors'
  | 'phygital'
  | 'users';

const ASSET_OPTIONS = [
  { label: 'Bluza Delta (studio)', value: ASSETS.hoodie },
  { label: 'Koszulka Osteoderm (studio)', value: ASSETS.tshirt },
  { label: 'Maskotka Dillo (studio)', value: ASSETS.plush },
  { label: 'Torba taktyczna (studio)', value: ASSETS.tacticalPack },
  { label: 'Karta Phygital NFC (studio)', value: ASSETS.phygitalCard },
  { label: 'Katalog 11 Kategorii (Flat-Lay)', value: ASSETS.marketplaceCatalogFlatlay },
  { label: 'Krokodyl nilowy (foto)', value: ASSETS.heroCroc },
];

export const AdminPanel: React.FC = () => {
  const {
    user,
    profile,
    isAdmin,
    signInWithGoogle,
    logout,
    setView,
    dbSeeded,
    seedDatabase,
    refreshAdminData,
    mapSettings,
    saveMapSettings,
    reptiles,
    saveReptile,
    deleteReptile,
    products,
    saveProduct,
    deleteProduct,
    clearAllProducts,
    orders,
    updateOrderStatus,
    connectors,
    saveConnector,
    testConnectorApi,
    phygitalCards,
    mintPhygitalCard,
    updatePhygitalStatus,
    allUsers,
    setUserRole,
    allSubscriptions,
    updateUserSubscriptionAdmin,
    communityReports,
    moderateCommunityReport,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [seeding, setSeeding] = useState(false);
  const [moderatingReportId, setModeratingReportId] = useState<string | null>(null);
  const [updatingSubUid, setUpdatingSubUid] = useState<string | null>(null);

  // Map blurring draft state
  const [blurEnabled, setBlurEnabled] = useState(mapSettings.blurEnabled);
  const [blurRadiusKm, setBlurRadiusKm] = useState(mapSettings.blurRadiusKm);
  const [inSituDelayHours, setInSituDelayHours] = useState(mapSettings.inSituDelayHours);
  const [maskExactCoords, setMaskExactCoords] = useState(mapSettings.maskExactCoordsForClients);
  const [globalSandbox, setGlobalSandbox] = useState(mapSettings.sandboxApiEnabled);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setBlurEnabled(mapSettings.blurEnabled);
    setBlurRadiusKm(mapSettings.blurRadiusKm);
    setInSituDelayHours(mapSettings.inSituDelayHours);
    setMaskExactCoords(mapSettings.maskExactCoordsForClients);
    setGlobalSandbox(mapSettings.sandboxApiEnabled);
  }, [mapSettings]);

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Omit<Product, 'createdAt' | 'updatedAt'> | null>(null);
  const [productIsNew, setProductIsNew] = useState(false);
  const [variantsText, setVariantsText] = useState('');
  const [confirmClearProducts, setConfirmClearProducts] = useState(false);
  const [clearingProducts, setClearingProducts] = useState(false);

  // Reptile editor state
  const [editingReptile, setEditingReptile] = useState<Omit<Reptile, 'createdAt' | 'updatedAt'> | null>(null);
  const [reptileIsNew, setReptileIsNew] = useState(false);

  // Order tracking draft inputs
  const [orderTrackingDrafts, setOrderTrackingDrafts] = useState<Record<string, string>>({});
  const [orderStatusDrafts, setOrderStatusDrafts] = useState<Record<string, OrderStatus>>({});

  // Connector ephemeral test tokens (RAM only, never saved to Firestore!)
  const [connTokens, setConnTokens] = useState<Record<string, string>>({});
  const [connUrls, setConnUrls] = useState<Record<string, string>>({});
  const [connAuthModes, setConnAuthModes] = useState<Record<string, ConnectorAuthMode>>({});
  const [testingConnId, setTestingConnId] = useState<string | null>(null);
  const [newConnName, setNewConnName] = useState('');
  const [newConnType, setNewConnType] = useState<'zoo' | 'wildlife'>('zoo');
  const [newConnUrl, setNewConnUrl] = useState('');

  // Phygital mint form state
  const [mintUid, setMintUid] = useState(`NFC-DC-2026-${Math.floor(100 + Math.random() * 899)}`);
  const [mintSerial, setMintSerial] = useState('DPP-051/100');
  const [mintTitle, setMintTitle] = useState('Nowa Karta Kolekcjonerska · Drop 02');
  const [mintEdition, setMintEdition] = useState<PhygitalEdition>('Limitowana');
  const [mintDrop, setMintDrop] = useState('Drop 02 · Pancerz');
  const [mintProductSku, setMintProductSku] = useState('DC-NFC-003');
  const [mintReptileCode, setMintReptileCode] = useState('DC-NIL-001');
  const [mintMaterial, setMintMaterial] = useState('Anodowane aluminium 6061 · Chip NFC NTAG 424 DNA');
  const [minting, setMinting] = useState(false);

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-5 py-20 text-center">
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-10 space-y-5">
          <BrandLogo variant="full" className="w-48 mx-auto" />
          <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">Panel Administratora</h1>
          <p className="text-sm text-[#B4AA8C]">
            Zaloguj się zweryfikowanym kontem administratora MTC Grupa, aby uzyskać dostęp do
            zarządzania Marketplace, mapą live, konektorami API oraz uprawnieniami użytkowników.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
          >
            Zaloguj przez Google
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto px-5 py-20 text-center">
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-10 space-y-5">
          <Shield className="w-9 h-9 text-amber-400 mx-auto" />
          <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">Brak uprawnień administratora</h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Konto <span className="font-mono text-[#F5EFE0]">{user.email}</span> posiada rolę{' '}
            <strong>Klient</strong>. Dostęp do Panelu Administratora jest chroniony regułami bezpieczeństwa
            Firestore RBAC.
          </p>
          <button
            type="button"
            onClick={() => setView('client')}
            className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
          >
            Przejdź do Panelu Klienta
          </button>
        </div>
      </section>
    );
  }

  const totalRevenuePln = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalPln, 0);
  const activeCardsCount = phygitalCards.filter((c) => c.status === 'active').length;
  const connectedApiCount = connectors.filter((c) => c.status === 'connected').length;
  const pendingReportsCount = communityReports.filter((r) => r.status === 'pending').length;

  const openNewProduct = () => {
    setProductIsNew(true);
    setVariantsText('S, M, L, XL');
    setEditingProduct({
      id: '',
      sku: `DC-NEW-${Math.floor(100 + Math.random() * 899)}`,
      name: '',
      category: 'streetwear',
      genderAge: 'unisex',
      collection: 'DCD Street Tactical',
      dropName: 'Drop 02 · Pancerz',
      pricePln: 249,
      stock: 20,
      variants: ['S', 'M', 'L', 'XL'],
      imageUrl: ASSETS.hoodie,
      description: '',
      materials: '100% bawełna organiczna / konopie EU',
      patronageSharePct: 12,
      memcoinTicker: '$DCD',
      memcoinBonusAmount: 100,
      includesPhygitalNfc: false,
      linkedReptileCode: '',
      featured: false,
      isActive: true,
    });
  };

  const openEditProduct = (p: Product) => {
    setProductIsNew(false);
    setVariantsText(p.variants.join(', '));
    const { createdAt: _c, updatedAt: _u, ...rest } = p;
    setEditingProduct(rest);
  };

  const openNewReptile = () => {
    setReptileIsNew(true);
    setEditingReptile({
      id: '',
      code: `DC-REP-${Math.floor(100 + Math.random() * 899)}`,
      name: '',
      speciesPl: 'Krokodyl nilowy',
      speciesLatin: 'Crocodylus niloticus',
      speciesGroup: 'krokodyle',
      habitatType: 'in-situ',
      institutionName: '',
      connectorId: connectors[0]?.id || 'conn-wroclaw-zoo',
      country: 'Polska',
      regionLabel: '',
      lat: 51.1045,
      lng: 17.0744,
      isSensitive: true,
      citesStatus: 'CITES II',
      microchipId: `ISO-900-${Math.floor(100000000 + Math.random() * 899999999)}`,
      delayHours: 72,
      shortSummary: '',
      isPublic: true,
      sandboxLengthCm: 340,
      sandboxWeightKg: 210,
      sandboxSex: 'Samiec',
      sandboxAgeYears: 14,
      sandboxWaterTempC: 26.2,
      sandboxHealthStatus: 'Stabilny · OK',
      sandboxFieldNote: 'Przykładowa notatka Sandbox API.',
      sandboxImageUrl: ASSETS.heroCroc,
      sandboxCameraLabel: 'CAM-NEW · Sandbox',
      vitalityScore: 90,
      powerScore: 85,
      agilityScore: 80,
      speedScore: 80,
      guardianProfitSharePct: 12,
      supportCounterPln: 0,
    });
  };

  const openEditReptile = (r: Reptile) => {
    setReptileIsNew(false);
    const { createdAt: _c, updatedAt: _u, ...rest } = r;
    setEditingReptile(rest);
  };

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#332C1D] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#E4CA86]">
            DCD · DilloCrocodillo / Panel Administratora · {profile?.email || user.email}
          </p>
          <h1 className="font-stencil text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">
            Konsola zarządzania DCD · MTC Grupa
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTab('ai_copilot')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer ${
              tab === 'ai_copilot'
                ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                : 'border-[#DFB85B]/50 bg-[#1E1A11] text-[#DFB85B] hover:border-[#DFB85B]'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            GPChat &amp; Gemini AI
          </button>
          <a
            href={sanitizeExternalUrl(profile?.facebookUrl) || CREATOR_FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] bg-[#1E1A11] text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B] whitespace-nowrap"
          >
            <Facebook className="w-3.5 h-3.5" />
            Profil FB
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => setView('client')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] whitespace-nowrap cursor-pointer"
          >
            <UserIcon className="w-3.5 h-3.5" />
            Panel klienta
          </button>
          <button
            type="button"
            onClick={() => void refreshAdminData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Odśwież
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-[#B4AA8C] hover:text-[#F5EFE0] whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Wyloguj
          </button>
        </div>
      </div>

      {/* Sidebar + Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 space-y-1 bg-[#15120C] border border-[#332C1D] rounded-xl p-2">
          {(
            [
              { id: 'overview', label: 'Przegląd i baza', icon: LayoutDashboard },
              { id: 'ai_copilot', label: 'GPChat & Gemini AI · System', icon: Cpu },
              { id: 'dillomem_apparel', label: 'DilloMem · Odzież → Marketplace', icon: Crown },
              { id: 'products', label: `Produkty (${products.length})`, icon: ShoppingBag },
              { id: 'agents_studio', label: 'Agenci Partnerscy, Prawo & UI AI', icon: Handshake },
              { id: 'conservation', label: 'Agent ZOO, Opiekunowie & DAO', icon: Bot },
              { id: 'zoo_partner', label: 'Partner ZOO & Ogrody', icon: Building2 },
              { id: 'orders', label: `Zamówienia (${orders.length})`, icon: Package },
              { id: 'map', label: `Mapa i blurring (${reptiles.length})`, icon: MapPin },
              { id: 'connectors', label: `Konektory API (${connectors.length})`, icon: Plug },
              { id: 'phygital', label: `Karty Phygital (${phygitalCards.length})`, icon: Nfc },
              {
                id: 'users',
                label:
                  pendingReportsCount > 0
                    ? `Użytkownicy (${allUsers.length}) · ${pendingReportsCount} zgł.`
                    : `Użytkownicy (${allUsers.length})`,
                icon: Users,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#D6CAA8] hover:bg-[#1E1A11]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-6 min-w-0">
          {/* 1. OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 lg:grid-cols-3 border border-[#332C1D] rounded-xl bg-[#15120C] divide-y lg:divide-y-0 lg:divide-x divide-[#332C1D] tabular-nums">
                <div className="p-5">
                  <dt className="text-xs text-[#9A8F73]">Przychód z zamówień</dt>
                  <dd className="font-mono text-2xl font-semibold text-[#F5EFE0] mt-1">
                    {totalRevenuePln} PLN
                  </dd>
                  <p className="text-xs text-[#B4AA8C] mt-1">{orders.length} zamówień łącznie</p>
                </div>
                <div className="p-5">
                  <dt className="text-xs text-[#9A8F73]">Paszporty Phygital DPP</dt>
                  <dd className="font-mono text-2xl font-semibold text-[#F5EFE0] mt-1">
                    {activeCardsCount} / {phygitalCards.length}
                  </dd>
                  <p className="text-xs text-[#B4AA8C] mt-1">aktywowane przez klientów</p>
                </div>
                <div className="p-5">
                  <dt className="text-xs text-[#9A8F73]">Połączone API instytucji</dt>
                  <dd className="font-mono text-2xl font-semibold text-[#F5EFE0] mt-1">
                    {connectedApiCount} / {connectors.length}
                  </dd>
                  <p className="text-xs text-[#B4AA8C] mt-1">
                    {mapSettings.sandboxApiEnabled ? 'Globalny Sandbox: WŁ.' : 'Oczekiwanie na endpointy'}
                  </p>
                </div>
              </dl>

              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5EFE0]">
                    <Database className="w-4 h-4 text-[#DFB85B]" />
                    <span>Inicjalizacja danych startowych w Firestore</span>
                  </div>
                  <p className="text-xs text-[#B4AA8C] max-w-xl leading-relaxed">
                    {dbSeeded
                      ? 'Baza Firestore zawiera już zapisane kolekcje. Możesz ponownie zapisać rekordy wzorcowe, aby uzupełnić katalog.'
                      : 'Zapisz jednorazowo zestaw startowy (8 gadów, 9 produktów, 4 konektory API, 6 kart NFC oraz ustawienia blur) w bazie Firestore, aby klienci mogli aktywować tagi NFC i aktualizować stany magazynowe.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={async () => {
                    setSeeding(true);
                    try {
                      await seedDatabase();
                    } finally {
                      setSeeding(false);
                    }
                  }}
                  className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {seeding
                    ? 'Zapisywanie...'
                    : dbSeeded
                    ? 'Odśwież seed Firestore'
                    : 'Zainicjuj bazę Firestore'}
                </button>
              </div>
            </div>
          )}

          {/* 1B. ADMIN AI COPILOT: GPCHAT & GEMINI (MARKETPLACE + SYSTEM AUDIT & FIXES) */}
          {tab === 'ai_copilot' && <AdminAiCopilotPanel />}

          {/* 2A. ADMIN-ONLY DILLOMEM APPAREL -> MARKETPLACE PUBLISHER */}
          {tab === 'dillomem_apparel' && <DilloMemStudio mode="admin" />}

          {/* 2E. STRATEGIC AGENTS: PARTNERSHIP LETTERS, BATCH SEND, LEGAL/ACCOUNTING, ADS & LIVE SITE AI */}
          {tab === 'agents_studio' && <AdminStrategicAgentsSuite />}

          {/* 2C. AGENT ZOO, OPIEKUNOWIE CYFROWI & DAO */}
          {tab === 'conservation' && <AdminConservationModule />}

          {/* 2D. PARTNER ZOO & POLISH/WORLD ZOOS */}
          {tab === 'zoo_partner' && <AdminZooPartnerPanel />}

          {/* 2. PRODUCTS CRUD */}
          {tab === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-xl font-semibold text-[#F5EFE0]">Produkty, dropy i stany magazynowe</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {products.length > 0 &&
                    (confirmClearProducts ? (
                      <>
                        <button
                          type="button"
                          disabled={clearingProducts}
                          onClick={async () => {
                            setClearingProducts(true);
                            try {
                              await clearAllProducts();
                              setConfirmClearProducts(false);
                            } finally {
                              setClearingProducts(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {clearingProducts ? 'Czyszczenie...' : `Potwierdź usunięcie (${products.length})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearProducts(false)}
                          className="px-3 py-2 text-xs rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                        >
                          Anuluj
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearProducts(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-red-500/40 text-red-300 hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Wyczyść wszystkie artykuły
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={openNewProduct}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nowy produkt
                  </button>
                </div>
              </div>

              {editingProduct && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const parsedVariants = variantsText
                      .split(',')
                      .map((v) => v.trim())
                      .filter(Boolean)
                      .slice(0, 10);
                    if (parsedVariants.length === 0) parsedVariants.push('Standard');
                    await saveProduct(
                      {
                        ...editingProduct,
                        variants: parsedVariants,
                        pricePln: Math.max(1, Number(editingProduct.pricePln)),
                        stock: Math.max(0, Number(editingProduct.stock)),
                      },
                      productIsNew
                    );
                    setEditingProduct(null);
                  }}
                  className="bg-[#15120C] border border-[#4D422B] rounded-xl p-6 space-y-4 text-xs"
                >
                  <h3 className="text-sm font-semibold text-[#F5EFE0]">
                    {productIsNew ? 'Dodaj produkt do Marketplace' : `Edycja: ${editingProduct.name}`}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Nazwa produktu</label>
                      <input
                        required
                        maxLength={140}
                        value={editingProduct.name}
                        onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">SKU</label>
                      <input
                        required
                        maxLength={40}
                        value={editingProduct.sku}
                        onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                        className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Kategoria</label>
                      <select
                        value={editingProduct.category}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            category: e.target.value as ProductCategory,
                          })
                        }
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      >
                        {(editingProduct.category === 'streetwear'
                          ? ['streetwear' as ProductCategory, ...ACTIVE_MARKETPLACE_CATEGORIES]
                          : ACTIVE_MARKETPLACE_CATEGORIES
                        ).map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Drop / Seria</label>
                      <input
                        required
                        maxLength={80}
                        value={editingProduct.dropName}
                        onChange={(e) => setEditingProduct({ ...editingProduct, dropName: e.target.value })}
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Cena (PLN)</label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        required
                        value={editingProduct.pricePln}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, pricePln: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Stan magazynowy</label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        required
                        value={editingProduct.stock}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Warianty (po przecinku)</label>
                      <input
                        value={variantsText}
                        onChange={(e) => setVariantsText(e.target.value)}
                        placeholder="S, M, L, XL"
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[#B4AA8C]">Zdjęcie produktu</label>
                        <label className="inline-flex items-center gap-1 text-[11px] text-[#DFB85B] hover:underline cursor-pointer">
                          <Upload className="w-3 h-3" />
                          Wgraj z dysku
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const res = await uploadLocalGraphicToServer(file, 'catalog-product');
                              if (res.serverUrl.startsWith('/')) {
                                setEditingProduct((prev) =>
                                  prev ? { ...prev, imageUrl: res.serverUrl, imageCrop: 'none' } : prev
                                );
                                pushToast('Wgrano zdjęcie produktu z dysku', res.serverUrl, 'success');
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      <select
                        value={
                          ASSET_OPTIONS.some((o) => o.value === editingProduct.imageUrl)
                            ? editingProduct.imageUrl
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            setEditingProduct({ ...editingProduct, imageUrl: e.target.value });
                          }
                        }}
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      >
                        {ASSET_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                        {!ASSET_OPTIONS.some((o) => o.value === editingProduct.imageUrl) && (
                          <option value="custom">Wgrano własne ({editingProduct.imageUrl})</option>
                        )}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Kod patronowanego gada (opcj.)</label>
                      <select
                        value={editingProduct.linkedReptileCode || ''}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, linkedReptileCode: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      >
                        <option value="">Brak powiązania</option>
                        {reptiles.map((r) => (
                          <option key={r.id} value={r.code}>
                            {r.code} · {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Opis</label>
                      <textarea
                        required
                        minLength={4}
                        maxLength={800}
                        rows={2}
                        value={editingProduct.description}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, description: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Materiały</label>
                      <textarea
                        required
                        maxLength={240}
                        rows={2}
                        value={editingProduct.materials}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, materials: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <label className="inline-flex items-center gap-2 text-[#D6CAA8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.includesPhygitalNfc}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, includesPhygitalNfc: e.target.checked })
                        }
                      />
                      Zawiera tag NFC / paszport DPP
                    </label>
                    <label className="inline-flex items-center gap-2 text-[#D6CAA8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.featured}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, featured: e.target.checked })
                        }
                      />
                      Wyróżniony na stronie głównej
                    </label>
                    <label className="inline-flex items-center gap-2 text-[#D6CAA8] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.isActive}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, isActive: e.target.checked })
                        }
                      />
                      Widoczny w sklepie
                    </label>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      className="px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                    >
                      Zapisz produkt
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="px-4 py-2 rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                    >
                      Anuluj
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto bg-[#15120C] border border-[#332C1D] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#332C1D] text-[#9A8F73]">
                      <th className="py-3 px-4 font-medium">Produkt / SKU</th>
                      <th className="py-3 px-4 font-medium">Kategoria</th>
                      <th className="py-3 px-4 font-medium">Drop</th>
                      <th className="py-3 px-4 font-medium text-right">Cena</th>
                      <th className="py-3 px-4 font-medium text-right">Stan</th>
                      <th className="py-3 px-4 font-medium text-right">Akcje</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E1A11]">
                    {products.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-[#9A8F73]">
                          Brak artykułów w Marketplace — wyczyszczono katalog i pozostawiono same kategorie katalogowe.
                        </td>
                      </tr>
                    ) : (
                      products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#1E1A11]">
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#F5EFE0]">
                              {p.name}
                              {!p.isActive && <span className="text-[#8C8266]"> (ukryty)</span>}
                            </div>
                            <div className="font-mono text-[11px] text-[#9A8F73]">
                              {p.sku}
                              {p.includesPhygitalNfc ? ' · NFC/DPP' : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#D6CAA8]">{CATEGORY_LABELS[p.category]}</td>
                          <td className="py-3 px-4 text-[#B4AA8C]">{p.dropName}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5EFE0]">
                            {p.pricePln} PLN
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-[#D6CAA8]">
                            {p.stock}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="text-[#DFB85B] hover:underline cursor-pointer"
                            >
                              Edytuj
                            </button>
                            <button
                              type="button"
                              aria-label={`Usuń ${p.name}`}
                              onClick={() => void deleteProduct(p.id)}
                              className="text-[#9A8F73] hover:text-red-400 cursor-pointer inline-flex align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. ORDERS FULFILLMENT + PUSH NOTIFICATIONS */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-[#F5EFE0]">Zarządzanie zamówieniami</h2>
                <p className="text-xs text-[#B4AA8C]">
                  Każda zapisana zmiana statusu automatycznie zapisuje powiadomienie push i wysyła alert
                  w czasie rzeczywistym do Panelu Klienta.
                </p>
              </div>

              {orders.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-10 text-center text-sm text-[#9A8F73]">
                  Brak zamówień w bazie Firestore. Złóż testowe zamówienie w Marketplace, aby przetestować proces realizacji i powiadomienia push.
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => {
                    const draftStatus = orderStatusDrafts[ord.id] ?? ord.status;
                    const draftTrack = orderTrackingDrafts[ord.id] ?? ord.trackingCode;
                    return (
                      <div
                        key={ord.id}
                        className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#332C1D] pb-3">
                          <div>
                            <div className="font-mono text-sm font-semibold text-[#F5EFE0]">
                              {ord.orderNumber}
                            </div>
                            <div className="text-[#B4AA8C]">
                              {ord.customerName} · {ord.customerEmail} · {ord.customerPhone}
                            </div>
                            <div className="text-[#9A8F73] mt-0.5">{ord.shippingAddress}</div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="text-base font-semibold text-[#F5EFE0]">{ord.totalPln} PLN</div>
                            <div className="text-[11px] text-[#9A8F73]">{ord.paymentRef}</div>
                          </div>
                        </div>

                        <ul className="text-[#D6CAA8] space-y-0.5">
                          {ord.itemsSummary.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>

                        <div className="flex flex-wrap items-end gap-3 pt-2">
                          <div className="space-y-1">
                            <label className="text-[11px] text-[#9A8F73]">Status realizacji</label>
                            <select
                              value={draftStatus}
                              onChange={(e) =>
                                setOrderStatusDrafts((prev) => ({
                                  ...prev,
                                  [ord.id]: e.target.value as OrderStatus,
                                }))
                              }
                              className="block px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                            >
                              {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                                <option key={st} value={st}>
                                  {ORDER_STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1 flex-1 min-w-[200px]">
                            <label className="text-[11px] text-[#9A8F73]">Numer przesyłki kurierskiej</label>
                            <input
                              type="text"
                              maxLength={80}
                              value={draftTrack}
                              onChange={(e) =>
                                setOrderTrackingDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                              }
                              placeholder="np. INPOST-602194810294"
                              className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => void updateOrderStatus(ord, draftStatus, draftTrack)}
                            className="px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] whitespace-nowrap cursor-pointer"
                          >
                            Zapisz i wyślij push
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. MAP SETTINGS (BLURRING) & REPTILE PINS */}
          {tab === 'map' && (
            <div className="space-y-8">
              {/* Blurring Layer Configuration */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingSettings(true);
                  try {
                    await saveMapSettings({
                      blurEnabled,
                      blurRadiusKm,
                      inSituDelayHours,
                      maskExactCoordsForClients: maskExactCoords,
                      sandboxApiEnabled: globalSandbox,
                    });
                  } finally {
                    setSavingSettings(false);
                  }
                }}
                className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#332C1D] pb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-[#F5EFE0]">
                      Warstwa abstrakcji lokalizacji (blurring)
                    </h2>
                    <p className="text-xs text-[#B4AA8C] mt-0.5">
                      Globalne parametry ochrony wrażliwych osobników (in-situ / CITES I) na mapie live.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('map')}
                    className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
                  >
                    Podgląd na mapie
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <label className="text-[#D6CAA8] font-medium">Promień strefy rozmycia (blur)</label>
                      <span className="font-mono text-[#DFB85B] tabular-nums">±{blurRadiusKm} km</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={150}
                      value={blurRadiusKm}
                      onChange={(e) => setBlurRadiusKm(Number(e.target.value))}
                      className="w-full accent-[#DFB85B]"
                    />
                    <p className="text-[11px] text-[#9A8F73]">
                      Pinezka przesuwana jest deterministycznie wewnątrz strefy (nigdy w dokładnym środku GPS).
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <label className="text-[#D6CAA8] font-medium">Min. opóźnienie danych in-situ</label>
                      <span className="font-mono text-[#DFB85B] tabular-nums">{inSituDelayHours} h</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={336}
                      step={12}
                      value={inSituDelayHours}
                      onChange={(e) => setInSituDelayHours(Number(e.target.value))}
                      className="w-full accent-[#DFB85B]"
                    />
                    <p className="text-[11px] text-[#9A8F73]">
                      Chroni stanowiska lęgowe przed namierzeniem w czasie rzeczywistym (zalecane min. 72 h).
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-[#F5EFE0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={blurEnabled}
                      onChange={(e) => setBlurEnabled(e.target.checked)}
                    />
                    Włącz warstwę abstrakcji (okręgi ochronne + przesunięcie)
                  </label>
                  <label className="inline-flex items-center gap-2 text-[#F5EFE0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={maskExactCoords}
                      onChange={(e) => setMaskExactCoords(e.target.checked)}
                    />
                    Zaokrąglaj współrzędne GPS dla klientów
                  </label>
                  <label className="inline-flex items-center gap-2 text-[#DFB85B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={globalSandbox}
                      onChange={(e) => setGlobalSandbox(e.target.checked)}
                    />
                    Globalny tryb testowy Sandbox API (dla wszystkich użytkowników)
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                >
                  {savingSettings ? 'Zapisywanie...' : 'Zapisz ustawienia ochrony mapy'}
                </button>
              </form>

              {/* Reptile Pins CRUD */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-xl font-semibold text-[#F5EFE0]">Pinezki zaczipowanych osobników</h2>
                  <button
                    type="button"
                    onClick={openNewReptile}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Dodaj osobnika
                  </button>
                </div>

                {editingReptile && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await saveReptile(
                        {
                          ...editingReptile,
                          lat: Number(editingReptile.lat),
                          lng: Number(editingReptile.lng),
                          delayHours: Number(editingReptile.delayHours),
                        },
                        reptileIsNew
                      );
                      setEditingReptile(null);
                    }}
                    className="bg-[#15120C] border border-[#4D422B] rounded-xl p-6 space-y-4 text-xs"
                  >
                    <h3 className="text-sm font-semibold text-[#F5EFE0]">
                      {reptileIsNew ? 'Nowa pinezka osobnika' : `Edycja: ${editingReptile.name}`}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Kod</label>
                        <input
                          required
                          maxLength={40}
                          value={editingReptile.code}
                          onChange={(e) => setEditingReptile({ ...editingReptile, code: e.target.value })}
                          className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Imię / Oznaczenie</label>
                        <input
                          required
                          maxLength={100}
                          value={editingReptile.name}
                          onChange={(e) => setEditingReptile({ ...editingReptile, name: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Gatunek (PL)</label>
                        <input
                          required
                          maxLength={120}
                          value={editingReptile.speciesPl}
                          onChange={(e) => setEditingReptile({ ...editingReptile, speciesPl: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Nazwa łacińska</label>
                        <input
                          required
                          maxLength={120}
                          value={editingReptile.speciesLatin}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, speciesLatin: e.target.value })
                          }
                          className="w-full px-3 py-2 italic bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Rodzina</label>
                        <select
                          value={editingReptile.speciesGroup}
                          onChange={(e) =>
                            setEditingReptile({
                              ...editingReptile,
                              speciesGroup: e.target.value as SpeciesGroup,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        >
                          {(Object.keys(SPECIES_GROUP_LABELS) as SpeciesGroup[]).map((g) => (
                            <option key={g} value={g}>
                              {SPECIES_GROUP_LABELS[g]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Tryb środowiska</label>
                        <select
                          value={editingReptile.habitatType}
                          onChange={(e) =>
                            setEditingReptile({
                              ...editingReptile,
                              habitatType: e.target.value as HabitatType,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        >
                          <option value="ex-situ">Ex-situ (ogród / ośrodek)</option>
                          <option value="in-situ">In-situ (środowisko naturalne)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Instytucja / Ośrodek</label>
                        <input
                          required
                          maxLength={160}
                          value={editingReptile.institutionName}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, institutionName: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Kraj</label>
                        <input
                          required
                          maxLength={80}
                          value={editingReptile.country}
                          onChange={(e) => setEditingReptile({ ...editingReptile, country: e.target.value })}
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Region</label>
                        <input
                          required
                          maxLength={120}
                          value={editingReptile.regionLabel}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, regionLabel: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Szerokość GPS (lat)</label>
                        <input
                          type="number"
                          step="0.0001"
                          min={-90}
                          max={90}
                          required
                          value={editingReptile.lat}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, lat: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Długość GPS (lng)</label>
                        <input
                          type="number"
                          step="0.0001"
                          min={-180}
                          max={180}
                          required
                          value={editingReptile.lng}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, lng: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Status CITES / IUCN</label>
                        <select
                          value={editingReptile.citesStatus}
                          onChange={(e) =>
                            setEditingReptile({
                              ...editingReptile,
                              citesStatus: e.target.value as CitesStatus,
                            })
                          }
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        >
                          {(['CITES I', 'CITES II', 'IUCN CR', 'IUCN VU', 'IUCN LC'] as CitesStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Mikroczip ISO</label>
                        <input
                          required
                          maxLength={64}
                          value={editingReptile.microchipId}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, microchipId: e.target.value })
                          }
                          className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Opóźnienie (godz.)</label>
                        <input
                          type="number"
                          min={0}
                          max={720}
                          required
                          value={editingReptile.delayHours}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, delayHours: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[#B4AA8C]">Konektor API</label>
                        <select
                          value={editingReptile.connectorId}
                          onChange={(e) =>
                            setEditingReptile({ ...editingReptile, connectorId: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                        >
                          {connectors.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[#B4AA8C]">Krótki opis rejestrowy (zawsze widoczny)</label>
                      <textarea
                        required
                        minLength={4}
                        maxLength={400}
                        rows={2}
                        value={editingReptile.shortSummary}
                        onChange={(e) =>
                          setEditingReptile({ ...editingReptile, shortSummary: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingReptile.isSensitive}
                        onChange={(e) =>
                          setEditingReptile({ ...editingReptile, isSensitive: e.target.checked })
                        }
                      />
                      Lokalizacja wrażliwa (obejmij warstwą rozmycia blur)
                    </label>
                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="submit"
                        className="px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                      >
                        Zapisz osobnika
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingReptile(null)}
                        className="px-4 py-2 rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                      >
                        Anuluj
                      </button>
                    </div>
                  </form>
                )}

                <div className="overflow-x-auto bg-[#15120C] border border-[#332C1D] rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#332C1D] text-[#9A8F73]">
                        <th className="py-3 px-4 font-medium">Kod / Imię</th>
                        <th className="py-3 px-4 font-medium">Gatunek</th>
                        <th className="py-3 px-4 font-medium">Tryb</th>
                        <th className="py-3 px-4 font-medium">Surowe GPS</th>
                        <th className="py-3 px-4 font-medium">Blur</th>
                        <th className="py-3 px-4 font-medium text-right">Akcje</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E1A11]">
                      {reptiles.map((r) => (
                        <tr key={r.id} className="hover:bg-[#1E1A11]">
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#F5EFE0]">{r.name}</div>
                            <div className="font-mono text-[11px] text-[#9A8F73]">{r.code}</div>
                          </td>
                          <td className="py-3 px-4 text-[#D6CAA8]">{r.speciesPl}</td>
                          <td className="py-3 px-4">
                            <span className={r.habitatType === 'in-situ' ? 'text-amber-300' : 'text-sky-300'}>
                              {r.habitatType}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-[#B4AA8C]">
                            {r.lat.toFixed(3)}, {r.lng.toFixed(3)}
                          </td>
                          <td className="py-3 px-4 text-[#D6CAA8]">
                            {r.isSensitive || r.habitatType === 'in-situ' ? 'Chroniony' : 'Jawny'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                            <button
                              type="button"
                              onClick={() => openEditReptile(r)}
                              className="text-[#DFB85B] hover:underline cursor-pointer"
                            >
                              Edytuj
                            </button>
                            <button
                              type="button"
                              aria-label={`Usuń ${r.name}`}
                              onClick={() => void deleteReptile(r.id)}
                              className="text-[#9A8F73] hover:text-red-400 cursor-pointer inline-flex align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. EXTERNAL INSTITUTION API CONNECTORS & TESTING HUB */}
          {tab === 'connectors' && <AdminApiTestingHub />}

          {/* 6. PHYGITAL NFC / DPP REGISTRY */}
          {tab === 'phygital' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setMinting(true);
                  try {
                    const matchedProd = products.find((p) => p.sku === mintProductSku);
                    const matchedRep = reptiles.find((r) => r.code === mintReptileCode);
                    await mintPhygitalCard({
                      nfcUid: mintUid,
                      serialNumber: mintSerial,
                      title: mintTitle,
                      edition: mintEdition,
                      dropName: mintDrop,
                      productName: matchedProd?.name || 'Karta Phygital NFC',
                      productSku: mintProductSku,
                      linkedReptileCode: matchedRep?.code || '',
                      linkedReptileName: matchedRep ? `${matchedRep.name} (${matchedRep.speciesPl})` : '',
                      materialSpec: mintMaterial,
                      originBatch: 'MTC Grupa · Warszawa / Batch #2026',
                      imageUrl: matchedProd?.imageUrl || ASSETS.phygitalCard,
                    });
                    setMintUid(`NFC-DC-2026-${Math.floor(100 + Math.random() * 899)}`);
                  } catch (err) {
                    pushToast('Błąd emisji karty', err instanceof Error ? err.message : 'Błąd', 'error');
                  } finally {
                    setMinting(false);
                  }
                }}
                className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4 text-xs"
              >
                <h2 className="text-lg font-semibold text-[#F5EFE0]">Emituj nową kartę Phygital NFC (DPP)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">UID tagu NFC</label>
                    <input
                      required
                      maxLength={64}
                      value={mintUid}
                      onChange={(e) => setMintUid(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">Numer seryjny</label>
                    <input
                      required
                      maxLength={40}
                      value={mintSerial}
                      onChange={(e) => setMintSerial(e.target.value)}
                      className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">Edycja</label>
                    <select
                      value={mintEdition}
                      onChange={(e) => setMintEdition(e.target.value as PhygitalEdition)}
                      className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    >
                      <option value="Standard">Standard</option>
                      <option value="Limitowana">Limitowana</option>
                      <option value="Kolekcjonerska">Kolekcjonerska</option>
                      <option value="Założycielska">Założycielska</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">Drop</label>
                    <input
                      required
                      maxLength={80}
                      value={mintDrop}
                      onChange={(e) => setMintDrop(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[#B4AA8C]">Tytuł paszportu</label>
                    <input
                      required
                      maxLength={140}
                      value={mintTitle}
                      onChange={(e) => setMintTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">Powiązany produkt</label>
                    <select
                      value={mintProductSku}
                      onChange={(e) => setMintProductSku(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.sku}>
                          {p.sku} · {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">Patronowany osobnik</label>
                    <select
                      value={mintReptileCode}
                      onChange={(e) => setMintReptileCode(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    >
                      <option value="">Brak</option>
                      {reptiles.map((r) => (
                        <option key={r.id} value={r.code}>
                          {r.code} · {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Specyfikacja materiałowa</label>
                  <input
                    required
                    maxLength={200}
                    value={mintMaterial}
                    onChange={(e) => setMintMaterial(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={minting}
                  className="px-5 py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                >
                  {minting ? 'Podpisywanie SHA-256...' : 'Wyemituj kartę i podpisz DPP'}
                </button>
              </form>

              <div className="overflow-x-auto bg-[#15120C] border border-[#332C1D] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#332C1D] text-[#9A8F73]">
                      <th className="py-3 px-4 font-medium">UID NFC / Seria</th>
                      <th className="py-3 px-4 font-medium">Tytuł / Edycja</th>
                      <th className="py-3 px-4 font-medium">Właściciel</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Akcje</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E1A11]">
                    {phygitalCards.map((c) => (
                      <tr key={c.nfcUid} className="hover:bg-[#1E1A11]">
                        <td className="py-3 px-4">
                          <div className="font-mono text-[#DFB85B]">{c.nfcUid}</div>
                          <div className="font-mono text-[11px] text-[#9A8F73]">{c.serialNumber}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-[#F5EFE0] font-medium">{c.title}</div>
                          <div className="text-[11px] text-[#9A8F73]">
                            {c.edition} · {c.linkedReptileCode || 'brak gada'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#D6CAA8]">{c.ownerName || '—'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={
                              c.status === 'active'
                                ? 'text-[#DFB85B]'
                                : c.status === 'revoked'
                                ? 'text-red-400'
                                : 'text-amber-300'
                            }
                          >
                            {PHYGITAL_STATUS_LABELS[c.status]}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                          {c.status !== 'unclaimed' && (
                            <button
                              type="button"
                              onClick={() => void updatePhygitalStatus(c, 'unclaimed')}
                              className="text-sky-300 hover:underline cursor-pointer"
                            >
                              Zwolnij
                            </button>
                          )}
                          {c.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => void updatePhygitalStatus(c, 'revoked')}
                              className="text-red-400 hover:underline cursor-pointer"
                            >
                              Unieważnij
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. USERS & RBAC ROLES */}
          {tab === 'users' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-[#F5EFE0]">Konta użytkowników i uprawnienia</h2>
                <p className="text-xs text-[#B4AA8C]">
                  Zmiana roli atomowo synchronizuje profil użytkownika oraz rejestr administratorów RBAC w Firestore.
                </p>
              </div>
              <div className="overflow-x-auto bg-[#15120C] border border-[#332C1D] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#332C1D] text-[#9A8F73]">
                      <th className="py-3 px-4 font-medium">Użytkownik</th>
                      <th className="py-3 px-4 font-medium">E-mail</th>
                      <th className="py-3 px-4 font-medium">Push</th>
                      <th className="py-3 px-4 font-medium">Rola</th>
                      <th className="py-3 px-4 font-medium text-right">Zmiana roli</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E1A11]">
                    {allUsers.map((u) => {
                      const isSelf = u.uid === user.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-[#1E1A11]">
                          <td className="py-3 px-4 text-[#F5EFE0] font-medium">
                            {u.displayName} {isSelf ? '(Ty)' : ''}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#D6CAA8]">{u.email}</td>
                          <td className="py-3 px-4 text-[#9A8F73]">
                            {u.pushEnabled ? 'Włączony' : 'Wył.'}
                          </td>
                          <td className="py-3 px-4">
                            <span className={u.role === 'admin' ? 'text-[#DFB85B] font-medium' : 'text-[#D6CAA8]'}>
                              {u.role === 'admin' ? 'Administrator' : 'Klient'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isSelf ? (
                              <span className="text-[#8C8266]">Chronione</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void setUserRole(u, u.role === 'admin' ? 'client' : 'admin')
                                }
                                className="text-[#DFB85B] hover:underline cursor-pointer"
                              >
                                {u.role === 'admin' ? 'Zmień na Klienta' : 'Nadaj Administratora'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* DilloMem Premium Subscriptions & Upgrade Requests */}
              <div className="pt-4 space-y-3">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-[#F5EFE0] flex items-center gap-2">
                    <Crown className="w-4 h-4 text-[#DFB85B]" />
                    Plany Premium DilloMem (limity AI i wnioski)
                  </h3>
                  <p className="text-xs text-[#B4AA8C]">
                    Zatwierdzaj wnioski o podwyższenie limitu (Standard 3/dzień, Dillo Plus 25/dzień, Dillo Pro bez limitu).
                  </p>
                </div>
                <div className="overflow-x-auto bg-[#15120C] border border-[#332C1D] rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#332C1D] text-[#9A8F73]">
                        <th className="py-3 px-4 font-medium">Użytkownik</th>
                        <th className="py-3 px-4 font-medium">Obecny plan</th>
                        <th className="py-3 px-4 font-medium">Status / Wniosek</th>
                        <th className="py-3 px-4 font-medium text-right">Ustaw plan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E1A11]">
                      {allUsers.map((u) => {
                        const sub = allSubscriptions.find((s) => s.uid === u.uid);
                        const currentTier: AiPlanTier = sub?.planTier || 'free';
                        const currentLabel =
                          AI_PLANS.find((p) => p.tier === currentTier)?.name || 'Standard';
                        const isPending = sub?.status === 'pending_upgrade';
                        const reqLabel = sub?.requestedTier
                          ? AI_PLANS.find((p) => p.tier === sub.requestedTier)?.name || sub.requestedTier
                          : '';
                        const busy = updatingSubUid === u.uid;
                        return (
                          <tr key={u.uid} className="hover:bg-[#1E1A11]">
                            <td className="py-3 px-4 text-[#F5EFE0]">
                              <div className="font-medium">{u.displayName}</div>
                              <div className="font-mono text-[11px] text-[#9A8F73]">{u.email}</div>
                            </td>
                            <td className="py-3 px-4 text-[#DFB85B] font-medium">
                              {u.role === 'admin' ? 'Admin (bez limitu)' : currentLabel}
                            </td>
                            <td className="py-3 px-4">
                              {isPending ? (
                                <span className="text-amber-300 font-medium">
                                  Wniosek: {reqLabel}
                                </span>
                              ) : (
                                <span className="text-[#9A8F73]">Aktywny</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              {u.role === 'admin' ? (
                                <span className="text-[#8C8266]">Zawsze bez limitu</span>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  {(['free', 'plus', 'pro'] as AiPlanTier[]).map((tier) => (
                                    <button
                                      key={tier}
                                      type="button"
                                      disabled={busy}
                                      onClick={async () => {
                                        setUpdatingSubUid(u.uid);
                                        try {
                                          await updateUserSubscriptionAdmin(u.uid, tier, 'active');
                                        } finally {
                                          setUpdatingSubUid(null);
                                        }
                                      }}
                                      className={`px-2 py-1 rounded border text-[11px] cursor-pointer disabled:opacity-40 ${
                                        currentTier === tier && !isPending
                                          ? 'border-[#DFB85B] bg-[#DFB85B]/20 text-[#DFB85B] font-semibold'
                                          : 'border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]/50'
                                      }`}
                                    >
                                      {tier === 'free' ? 'Standard' : tier === 'plus' ? 'Plus' : 'Pro'}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Community Violation Reports (§ 5 Regulaminu Społeczności) */}
              <div className="pt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-lg font-semibold text-[#F5EFE0] flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#DFB85B]" />
                      Zgłoszenia naruszeń (§ 5 Regulaminu Społeczności)
                    </h3>
                    <p className="text-xs text-[#B4AA8C]">
                      Zatwierdzenie zgłoszenia trwale usuwa profil publiczny i wszystkie zdjęcia zgłoszonego użytkownika (§ 4.2).
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#E4CA86]">
                    Oczekujące: {pendingReportsCount} / {communityReports.length}
                  </span>
                </div>

                {communityReports.length === 0 ? (
                  <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 text-xs text-[#9A8F73]">
                    Brak zgłoszeń naruszeń społeczności.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {communityReports.map((rep) => {
                      const reasonLabels: Record<CommunityReportReason, string> = {
                        nudes_erotic: 'Nagość / treści erotyczne',
                        offensive: 'Treści obraźliwe / nienawiść',
                        copyright_privacy: 'Prawa autorskie / prywatność',
                        other: 'Inne naruszenie regulaminu',
                      };
                      const statusLabels: Record<CommunityReportStatus, string> = {
                        pending: 'Oczekuje na weryfikację',
                        approved_removed: 'Zatwierdzone — profil i zdjęcia usunięte (§ 4.2)',
                        dismissed: 'Odrzucone',
                      };
                      const isBusy = moderatingReportId === rep.id;
                      return (
                        <div
                          key={rep.id}
                          className={`bg-[#15120C] border rounded-xl p-4 space-y-3 ${
                            rep.status === 'pending'
                              ? 'border-red-500/40'
                              : 'border-[#332C1D] opacity-85'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-[#F5EFE0]">
                                  Zgłoszony profil: {rep.profileIdOrLink}
                                </span>
                                <span className="text-[#9A8F73]">·</span>
                                <span className="text-red-300 font-medium">
                                  {reasonLabels[rep.reason] || rep.reason}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#9A8F73]">
                                Zgłaszający: <span className="text-[#D6CAA8]">{rep.reporterNick}</span>
                                {rep.targetUid ? ` · UID celu: ${rep.targetUid}` : ''}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-medium px-2.5 py-1 rounded border ${
                                rep.status === 'pending'
                                  ? 'border-red-500/40 text-red-300 bg-red-950/30'
                                  : rep.status === 'approved_removed'
                                  ? 'border-[#DFB85B]/40 text-[#E4CA86] bg-[#1E1A11]'
                                  : 'border-[#332C1D] text-[#9A8F73] bg-[#0B0A07]'
                              }`}
                            >
                              {statusLabels[rep.status]}
                            </span>
                          </div>

                          {rep.details && (
                            <p className="text-xs text-[#D6CAA8] bg-[#0B0A07] border border-[#332C1D] rounded-lg px-3 py-2">
                              {rep.details}
                            </p>
                          )}

                          {rep.status === 'pending' && (
                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setModeratingReportId(rep.id);
                                  try {
                                    await moderateCommunityReport(rep, 'dismissed');
                                  } finally {
                                    setModeratingReportId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] hover:bg-[#1E1A11] disabled:opacity-40 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Odrzuć zgłoszenie
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  setModeratingReportId(rep.id);
                                  try {
                                    await moderateCommunityReport(rep, 'approved_removed');
                                  } finally {
                                    setModeratingReportId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {isBusy ? 'Usuwanie...' : 'Zatwierdź i usuń profil + zdjęcia (§ 4.2)'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  RefreshCw,
  Send,
  ShoppingBag,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import type {
  ApprovalQueueItem,
  FulfillmentProviderId,
  GenderAgeGroup,
  Product,
  ProductCategory,
} from '../types';
import { ACTIVE_MARKETPLACE_CATEGORIES, CATEGORY_LABELS } from '../types';

type AiEngineChoice = 'auto' | 'gemini' | 'gpt';
type CopilotMode = 'chat' | 'marketplace_integration' | 'system_audit';

interface DiagnosticCheck {
  id: string;
  area: 'ai' | 'marketplace' | 'system' | 'privacy' | 'connectors';
  status: 'ok' | 'warning' | 'critical';
  title: string;
  detail: string;
  autoFixHint?: string;
}

interface DiagnosticsReport {
  ok: boolean;
  checkedAt: string;
  envStatus: {
    geminiConfigured: boolean;
    openaiConfigured: boolean;
    stripeConfigured: boolean;
    iucnConfigured: boolean;
    avatarFilesCount: number;
    aiFilesCount: number;
  };
  summaryScore: number;
  marketplaceGaps: string[];
  checks: DiagnosticCheck[];
}

interface AiFinding {
  severity: 'critical' | 'warning' | 'ok' | 'info';
  area: string;
  title: string;
  detail: string;
}

interface MarketplaceActionProposal {
  actionType: 'create_product' | 'update_product';
  sku: string;
  name: string;
  category: string;
  subCategory?: string;
  genderAge?: string;
  collection?: string;
  dropName?: string;
  pricePln: number;
  stock: number;
  variants?: string[];
  description?: string;
  materials?: string;
  patronageSharePct?: number;
  includesPhygitalNfc?: boolean;
  linkedReptileCode?: string;
  fulfillmentProvider?: string;
  rationale: string;
}

interface SystemFixActionProposal {
  fixType: 'seed_database' | 'patch_site_config' | 'queue_approval' | 'refresh_data';
  title: string;
  description: string;
  siteConfigPatch?: {
    showPromoBanner?: boolean;
    promoBannerText?: string;
    marketplaceTitle?: string;
    heroTitle?: string;
    accentColorHex?: string;
  };
  approvalTitle?: string;
  approvalContent?: string;
  approvalChannel?: string;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  engineUsed?: string;
  modelUsed?: string;
  findings?: AiFinding[];
  marketplaceActions?: MarketplaceActionProposal[];
  systemFixActions?: SystemFixActionProposal[];
}

const VALID_PROVIDERS: FulfillmentProviderId[] = [
  'api_sewing_pod',
  'api_militaria_survival',
  'api_streetwear_core',
  'api_paints_sprays',
  'api_streetwear_accessories',
  'api_smoker_accessories',
  'api_3d_toys_nfc',
];

const VALID_CHANNELS: ApprovalQueueItem['channel'][] = [
  'Facebook Profil',
  'Grupy FB',
  'TikTok',
  'Instagram',
  'X (Twitter)',
  'Marketplace DCD',
  'Szwalnia POD',
  'Dokumentacja',
];

function pickDefaultImageForCategory(category: ProductCategory): string {
  switch (category) {
    case 'koszulki':
      return ASSETS.tshirt;
    case 'bluzy':
    case 'kurtki':
    case 'spodnie':
    case 'czapki':
      return ASSETS.hoodie;
    case 'maskotki':
      return ASSETS.plush;
    case 'figurki_3d':
    case 'phygital':
      return ASSETS.phygitalCard;
    case 'militaria':
      return ASSETS.tacticalPack;
    default:
      return ASSETS.marketplaceCatalogFlatlay;
  }
}

export const AdminAiCopilotPanel: React.FC = () => {
  const {
    dbSeeded,
    products,
    reptiles,
    orders,
    connectors,
    fulfillmentConnectors,
    publicProfiles,
    siteConfig,
    saveProduct,
    seedDatabase,
    saveSiteConfig,
    addApprovalQueueItem,
    refreshAdminData,
    pushToast,
  } = useApp();

  const [engine, setEngine] = useState<AiEngineChoice>('auto');
  const [mode, setMode] = useState<CopilotMode>('marketplace_integration');
  const [diagnostics, setDiagnostics] = useState<DiagnosticsReport | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);

  const [promptInput, setPromptInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([]);
  const [applyingActionKey, setApplyingActionKey] = useState<string | null>(null);
  const [appliedActionKeys, setAppliedActionKeys] = useState<Record<string, boolean>>({});

  const buildSnapshot = useCallback(
    () => ({
      dbSeeded,
      products: products.map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        pricePln: p.pricePln,
        stock: p.stock,
        isActive: p.isActive,
        linkedReptileCode: p.linkedReptileCode,
        fulfillmentProvider: p.fulfillmentProvider,
      })),
      reptiles: reptiles.map((r) => ({
        code: r.code,
        name: r.name,
        speciesGroup: r.speciesGroup,
      })),
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        totalPln: o.totalPln,
      })),
      connectors: connectors.map((c) => ({
        id: c.id,
        name: c.name,
        status: c.status,
      })),
      fulfillmentConnectors: fulfillmentConnectors.map((f) => ({
        id: f.id,
        name: f.name,
        status: f.status,
      })),
      publicProfiles: publicProfiles.map((u) => ({
        uid: u.uid,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
      })),
      siteConfig: {
        heroTitle: siteConfig.heroTitle,
        marketplaceTitle: siteConfig.marketplaceTitle,
        showPromoBanner: siteConfig.showPromoBanner,
        promoBannerText: siteConfig.promoBannerText,
        accentColorHex: siteConfig.accentColorHex,
      },
    }),
    [
      dbSeeded,
      products,
      reptiles,
      orders,
      connectors,
      fulfillmentConnectors,
      publicProfiles,
      siteConfig,
    ]
  );

  const runDiagnostics = useCallback(async () => {
    setLoadingDiagnostics(true);
    try {
      const res = await fetch('/api/admin/system-diagnostics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot: buildSnapshot() }),
      });
      const data = (await res.json()) as DiagnosticsReport & { message?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'Nie udało się pobrać diagnostyki systemowej.');
      }
      setDiagnostics(data);
    } catch (err) {
      pushToast(
        'Błąd diagnostyki',
        err instanceof Error ? err.message : 'Błąd połączenia z endpointem diagnostyki.',
        'error'
      );
    } finally {
      setLoadingDiagnostics(false);
    }
  }, [buildSnapshot, pushToast]);

  useEffect(() => {
    void runDiagnostics();
  }, [runDiagnostics]);

  const sendCopilotPrompt = async (customPrompt?: string, overrideMode?: CopilotMode) => {
    const text = (customPrompt ?? promptInput).trim();
    if (!text) return;
    const effectiveMode = overrideMode ?? mode;

    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const nextHistory = [...chatHistory, userMsg];
    setChatHistory(nextHistory);
    if (!customPrompt) setPromptInput('');
    setSending(true);

    try {
      const res = await fetch('/api/admin/ai-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          engine,
          mode: effectiveMode,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          snapshot: buildSnapshot(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        engineUsed?: string;
        modelUsed?: string;
        diagnostics?: DiagnosticsReport;
        reply?: string;
        findings?: AiFinding[];
        marketplaceActions?: MarketplaceActionProposal[];
        systemFixActions?: SystemFixActionProposal[];
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.message || `Błąd serwera AI (HTTP ${res.status})`);
      }

      if (data.diagnostics) {
        setDiagnostics(data.diagnostics);
      }

      const assistantMsg: ChatEntry = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply || 'Analiza zakończona.',
        engineUsed: data.engineUsed,
        modelUsed: data.modelUsed,
        findings: data.findings || [],
        marketplaceActions: data.marketplaceActions || [],
        systemFixActions: data.systemFixActions || [],
      };
      setChatHistory((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Nie udało się połączyć z asystentem AI.';
      pushToast('Błąd AI Admina', errMsg, 'error');
      setChatHistory((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Błąd wykonania: ${errMsg}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const applyMarketplaceAction = async (actionKey: string, proposal: MarketplaceActionProposal) => {
    setApplyingActionKey(actionKey);
    try {
      const safeCategory: ProductCategory = ACTIVE_MARKETPLACE_CATEGORIES.includes(
        proposal.category as ProductCategory
      )
        ? (proposal.category as ProductCategory)
        : 'akcesoria';

      const existing = products.find(
        (p) => p.sku.trim().toUpperCase() === proposal.sku.trim().toUpperCase()
      );
      const isNew = !existing;

      const safeGender: GenderAgeGroup =
        proposal.genderAge === 'men' ||
        proposal.genderAge === 'women' ||
        proposal.genderAge === 'kids' ||
        proposal.genderAge === 'unisex'
          ? proposal.genderAge
          : 'unisex';

      const safeProvider: FulfillmentProviderId = VALID_PROVIDERS.includes(
        proposal.fulfillmentProvider as FulfillmentProviderId
      )
        ? (proposal.fulfillmentProvider as FulfillmentProviderId)
        : 'api_streetwear_core';

      const payload: Omit<Product, 'createdAt' | 'updatedAt'> = {
        id: existing?.id || '',
        sku: proposal.sku.trim().toUpperCase() || `DC-AI-${Date.now().toString().slice(-4)}`,
        name: proposal.name || existing?.name || 'Nowy produkt DCD',
        category: safeCategory,
        subCategory: proposal.subCategory || existing?.subCategory,
        genderAge: safeGender,
        collection: proposal.collection || existing?.collection || 'DCD Street Tactical',
        dropName: proposal.dropName || existing?.dropName || 'Drop 02 · Pancerz',
        pricePln: Number(proposal.pricePln) > 0 ? Number(proposal.pricePln) : existing?.pricePln || 199,
        stock: Number.isFinite(Number(proposal.stock)) ? Math.max(0, Number(proposal.stock)) : existing?.stock ?? 15,
        variants:
          Array.isArray(proposal.variants) && proposal.variants.length > 0
            ? proposal.variants
            : existing?.variants || ['Uniwersalny'],
        imageUrl: existing?.imageUrl || pickDefaultImageForCategory(safeCategory),
        description:
          proposal.description ||
          existing?.description ||
          `Produkt ${proposal.name} zintegrowany przez Asystenta AI DCD dla kategorii ${CATEGORY_LABELS[safeCategory]}.`,
        materials:
          proposal.materials || existing?.materials || 'Bawełna organiczna / konopie EU / Cordura',
        patronageSharePct:
          typeof proposal.patronageSharePct === 'number'
            ? proposal.patronageSharePct
            : existing?.patronageSharePct ?? 12,
        memcoinTicker: existing?.memcoinTicker || '$DCD',
        memcoinBonusAmount: existing?.memcoinBonusAmount ?? 100,
        includesPhygitalNfc:
          typeof proposal.includesPhygitalNfc === 'boolean'
            ? proposal.includesPhygitalNfc
            : existing?.includesPhygitalNfc ?? false,
        linkedReptileCode:
          proposal.linkedReptileCode ||
          existing?.linkedReptileCode ||
          reptiles[0]?.code ||
          'DC-NIL-001',
        fulfillmentProvider: safeProvider,
        featured: existing?.featured ?? true,
        isActive: true,
      };

      await saveProduct(payload, isNew);
      setAppliedActionKeys((prev) => ({ ...prev, [actionKey]: true }));
      void runDiagnostics();
    } catch (err) {
      pushToast(
        'Błąd integracji Marketplace',
        err instanceof Error ? err.message : 'Nie udało się zapisać produktu.',
        'error'
      );
    } finally {
      setApplyingActionKey(null);
    }
  };

  const applySystemFixAction = async (actionKey: string, fix: SystemFixActionProposal) => {
    setApplyingActionKey(actionKey);
    try {
      if (fix.fixType === 'seed_database') {
        await seedDatabase();
      } else if (fix.fixType === 'refresh_data') {
        await refreshAdminData();
      } else if (fix.fixType === 'patch_site_config' && fix.siteConfigPatch) {
        await saveSiteConfig(fix.siteConfigPatch);
      } else if (fix.fixType === 'queue_approval') {
        const ch = VALID_CHANNELS.includes(fix.approvalChannel as ApprovalQueueItem['channel'])
          ? (fix.approvalChannel as ApprovalQueueItem['channel'])
          : 'Marketplace DCD';
        await addApprovalQueueItem({
          itemType: 'product_draft',
          channel: ch,
          title: fix.approvalTitle || fix.title,
          content: fix.approvalContent || fix.description,
          status: 'pending_admin',
        });
      }
      setAppliedActionKeys((prev) => ({ ...prev, [actionKey]: true }));
      void runDiagnostics();
    } catch (err) {
      pushToast(
        'Błąd poprawki systemowej',
        err instanceof Error ? err.message : 'Nie udało się zastosować poprawki.',
        'error'
      );
    } finally {
      setApplyingActionKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Engine Switcher */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#DFB85B]">
              <Cpu className="w-4 h-4" />
              <span>Centrum AI Admina · GPChat &amp; Gemini 4 Hydrogen</span>
            </div>
            <h2 className="text-xl font-semibold text-[#F5EFE0]">
              Integracja Marketplace i Poprawki Analiz Systemowych
            </h2>
            <p className="text-xs text-[#B4AA8C] max-w-2xl leading-relaxed">
              Połączenie panelu administracyjnego z silnikami Gemini oraz GPChat (OpenAI) do
              automatycznej diagnostyki systemu, uzupełniania kategorii Marketplace i zatwierdzania
              poprawek jednym kliknięciem.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(
              [
                { id: 'auto', label: 'Auto (Gemini / GPChat)' },
                { id: 'gemini', label: 'Gemini 4 Hydrogen' },
                { id: 'gpt', label: 'GPChat (OpenAI)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEngine(opt.id)}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  engine === opt.id
                    ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                    : 'bg-[#0F0D09] text-[#D6CAA8] border-[#332C1D] hover:border-[#4D422B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Env Status + Diagnostics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#262015] text-xs">
          <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3">
            <p className="text-[11px] text-[#9A8F73]">Gemini API (Serwer)</p>
            <p
              className={`font-mono font-semibold mt-0.5 ${
                diagnostics?.envStatus.geminiConfigured ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {diagnostics?.envStatus.geminiConfigured ? 'POŁĄCZONO' : 'BRAK KLUCZA'}
            </p>
          </div>
          <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3">
            <p className="text-[11px] text-[#9A8F73]">GPChat / OpenAI (Serwer)</p>
            <p
              className={`font-mono font-semibold mt-0.5 ${
                diagnostics?.envStatus.openaiConfigured ? 'text-emerald-400' : 'text-[#B4AA8C]'
              }`}
            >
              {diagnostics?.envStatus.openaiConfigured ? 'POŁĄCZONO' : 'OPCJONALNY (ENV)'}
            </p>
          </div>
          <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3">
            <p className="text-[11px] text-[#9A8F73]">Zdrowie systemu</p>
            <p className="font-mono font-semibold text-[#DFB85B] mt-0.5">
              {diagnostics ? `${diagnostics.summaryScore} / 100 pkt` : 'Skanowanie...'}
            </p>
          </div>
          <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#9A8F73]">Luki Marketplace</p>
              <p className="font-mono font-semibold text-[#F5EFE0] mt-0.5">
                {diagnostics ? `${diagnostics.marketplaceGaps.length} kat.` : '—'}
              </p>
            </div>
            <button
              type="button"
              disabled={loadingDiagnostics}
              onClick={() => void runDiagnostics()}
              title="Odśwież skan systemu"
              className="p-2 rounded-lg border border-[#4D422B] text-[#DFB85B] hover:bg-[#1E1A11] disabled:opacity-40 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDiagnostics ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Live Diagnostics Checks */}
      {diagnostics && (
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5EFE0]">
              <Activity className="w-4 h-4 text-[#DFB85B]" />
              <span>Automatyczny Audyt Systemowy i Marketplace (Live)</span>
            </div>
            <span className="text-[11px] font-mono text-[#9A8F73]">
              Ostatni skan: {new Date(diagnostics.checkedAt).toLocaleTimeString('pl-PL')}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {diagnostics.checks.map((chk) => (
              <div
                key={chk.id}
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  chk.status === 'critical'
                    ? 'bg-red-950/20 border-red-500/40'
                    : chk.status === 'warning'
                    ? 'bg-amber-950/20 border-amber-500/40'
                    : 'bg-[#0F0D09] border-[#332C1D]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-[#F5EFE0]">
                  {chk.status === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${
                        chk.status === 'critical' ? 'text-red-400' : 'text-amber-300'
                      }`}
                    />
                  )}
                  <span>{chk.title}</span>
                </div>
                <p className="text-[#B4AA8C] leading-relaxed">{chk.detail}</p>
                {chk.autoFixHint && (
                  <p className="text-[11px] text-[#DFB85B]">{chk.autoFixHint}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Action Presets + Interactive Console */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'marketplace_integration', label: 'Integracja Marketplace', icon: ShoppingBag },
                { id: 'system_audit', label: 'Analizy i Poprawki Systemowe', icon: Wrench },
                { id: 'chat', label: 'Swobodny Czat Admina', icon: Bot },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                    mode === m.id
                      ? 'bg-[#211C12] border border-[#DFB85B] text-[#DFB85B]'
                      : 'bg-[#0F0D09] border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* One-Click AI Scenarios */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={sending}
            onClick={() =>
              void sendCopilotPrompt(
                'Przeanalizuj wszystkie 13 kategorii Marketplace DCD, wskaż braki lub słabe oferty i wygeneruj gotowe propozycje produktów (marketplaceActions) do dodania jednym kliknięciem.',
                'marketplace_integration'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#4D422B] bg-[#0F0D09] text-[#E4CA86] hover:border-[#DFB85B] disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#DFB85B]" />
            Audyt i uzupełnienie Marketplace
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() =>
              void sendCopilotPrompt(
                'Wykonaj pełną analizę systemową DilloCrocodillo (baza Firestore, konektory ZOO i szwalni, konfiguracja strony, prywatność społeczności) i zaproponuj konkretne poprawki systemowe (systemFixActions).',
                'system_audit'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#4D422B] bg-[#0F0D09] text-[#E4CA86] hover:border-[#DFB85B] disabled:opacity-40 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-[#DFB85B]" />
            Pełna analiza i poprawki systemowe
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() =>
              void sendCopilotPrompt(
                'Przygotuj nowy spójny pakiet wdrożeniowy dla linii Kurtki Tactical, Spodnie Cargo oraz Pluszaki 30/40/200cm z powiązaniem do gadów CITES i podpięciem szwalni.',
                'marketplace_integration'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#4D422B] bg-[#0F0D09] text-[#E4CA86] hover:border-[#DFB85B] disabled:opacity-40 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-[#DFB85B]" />
            Zaproponuj pakiet integracji produktów
          </button>
        </div>

        {/* Chat Thread */}
        <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-4 min-h-[260px] max-h-[540px] overflow-y-auto">
          {chatHistory.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Bot className="w-8 h-8 text-[#DFB85B] mx-auto" />
              <p className="text-sm font-semibold text-[#F5EFE0]">
                Asystent AI Administratora gotowy do pracy
              </p>
              <p className="text-xs text-[#9A8F73] max-w-md mx-auto">
                Wybierz jeden z przycisków powyżej lub wpisz polecenie dotyczące integracji produktów w
                Marketplace albo naprawy konfiguracji systemu.
              </p>
            </div>
          ) : (
            chatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`space-y-3 ${
                  msg.role === 'user' ? 'flex flex-col items-end' : 'flex flex-col items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#DFB85B]/15 border border-[#DFB85B]/40 text-[#F5EFE0]'
                      : 'bg-[#15120C] border border-[#332C1D] text-[#D6CAA8] w-full'
                  }`}
                >
                  {msg.role === 'assistant' && msg.engineUsed && (
                    <div className="mb-1.5 flex items-center gap-2 text-[10px] font-mono uppercase text-[#DFB85B]">
                      <span>{msg.engineUsed === 'gpt' ? 'GPChat (OpenAI)' : 'Gemini AI'}</span>
                      {msg.modelUsed && <span>· {msg.modelUsed}</span>}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {/* Findings */}
                  {msg.findings && msg.findings.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#262015] pt-3">
                      <p className="text-[11px] font-mono uppercase text-[#E4CA86]">
                        Wnioski z analizy ({msg.findings.length})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {msg.findings.map((f, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-lg bg-[#0B0A07] border border-[#332C1D] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#F5EFE0]">{f.title}</span>
                              <span
                                className={`text-[10px] font-mono uppercase ${
                                  f.severity === 'critical'
                                    ? 'text-red-400'
                                    : f.severity === 'warning'
                                    ? 'text-amber-300'
                                    : 'text-emerald-400'
                                }`}
                              >
                                {f.severity}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#B4AA8C]">{f.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Executable Marketplace Actions */}
                  {msg.marketplaceActions && msg.marketplaceActions.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#262015] pt-3">
                      <p className="text-[11px] font-mono uppercase text-[#DFB85B]">
                        Proponowane akcje Marketplace ({msg.marketplaceActions.length})
                      </p>
                      <div className="space-y-2">
                        {msg.marketplaceActions.map((act, idx) => {
                          const key = `${msg.id}-mkt-${idx}`;
                          const done = Boolean(appliedActionKeys[key]);
                          const busy = applyingActionKey === key;
                          return (
                            <div
                              key={key}
                              className="p-3 rounded-xl bg-[#0B0A07] border border-[#4D422B]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[11px] text-[#DFB85B]">{act.sku}</span>
                                  <span className="font-semibold text-[#F5EFE0]">{act.name}</span>
                                  <span className="text-[11px] text-[#9A8F73]">
                                    ({act.category}) · {act.pricePln} PLN · stan: {act.stock}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#B4AA8C]">{act.rationale}</p>
                              </div>
                              <button
                                type="button"
                                disabled={done || busy}
                                onClick={() => void applyMarketplaceAction(key, act)}
                                className={`px-3.5 py-2 text-xs font-bold rounded-lg shrink-0 cursor-pointer ${
                                  done
                                    ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                                    : 'bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40'
                                }`}
                              >
                                {done
                                  ? 'Zintegrowano w Marketplace'
                                  : busy
                                  ? 'Zapisywanie...'
                                  : act.actionType === 'update_product'
                                  ? 'Zaktualizuj w Marketplace'
                                  : 'Dodaj do Marketplace'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Executable System Fix Actions */}
                  {msg.systemFixActions && msg.systemFixActions.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#262015] pt-3">
                      <p className="text-[11px] font-mono uppercase text-emerald-400">
                        Proponowane poprawki systemowe ({msg.systemFixActions.length})
                      </p>
                      <div className="space-y-2">
                        {msg.systemFixActions.map((fix, idx) => {
                          const key = `${msg.id}-fix-${idx}`;
                          const done = Boolean(appliedActionKeys[key]);
                          const busy = applyingActionKey === key;
                          return (
                            <div
                              key={key}
                              className="p-3 rounded-xl bg-[#0B0A07] border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <p className="font-semibold text-[#F5EFE0]">{fix.title}</p>
                                <p className="text-[11px] text-[#B4AA8C]">{fix.description}</p>
                              </div>
                              <button
                                type="button"
                                disabled={done || busy}
                                onClick={() => void applySystemFixAction(key, fix)}
                                className={`px-3.5 py-2 text-xs font-bold rounded-lg shrink-0 cursor-pointer ${
                                  done
                                    ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                                    : 'bg-emerald-500 text-[#05100A] hover:bg-emerald-400 disabled:opacity-40'
                                }`}
                              >
                                {done ? 'Zastosowano poprawkę' : busy ? 'Wykonywanie...' : 'Zastosuj poprawkę'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCopilotPrompt();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="Np. Sprawdź braki w kategorii Kurtki i dodaj 2 produkty tactical albo napraw konfigurację..."
            className="flex-1 px-4 py-3 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-xl text-[#F5EFE0]"
          />
          <button
            type="submit"
            disabled={sending || !promptInput.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Analiza AI...' : 'Wyślij do AI'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

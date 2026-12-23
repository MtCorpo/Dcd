import React, { useCallback, useEffect, useState } from 'react';
import { Factory, Layers, Settings, ShieldCheck, Sparkles, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import { uploadLocalGraphicToServer } from '../lib/uploadLocalGraphic';
import type {
  BrandProductionSpec,
  ConnectorAuthMode,
  PrintDecorationMethod,
  Product,
  ProductCategory,
} from '../types';
import { CONNECTOR_STATUS_LABELS } from '../types';
import { CatalogAgentCannabisWear } from './CatalogAgentCannabisWear';
import { type ActiveStudioGraphicMeta, FashionAiGraphicStudio } from './FashionAiGraphicStudio';

const PRINT_METHOD_LABELS: Record<PrintDecorationMethod, string> = {
  sitodruk: 'Sitodruk wodny / plastizolowy',
  haft: 'Haft taktyczny 3D',
  sublimacja: 'Sublimacja high-density',
  tloczenie_3d: 'Tłoczenie 3D / embossing',
  grawer_laser: 'Grawer laserowy CNC',
};

const LOGO_OPTIONS = [
  { label: 'Główne logo DCD (Tactical Badge)', value: ASSETS.brandLogo },
  { label: 'Emblemat kolekcjonerski Hero', value: ASSETS.heroCroc },
  { label: 'Grafika Phygital Metal Card', value: ASSETS.phygitalCard },
  { label: 'Katalog 13 Kategorii Flat-Lay', value: ASSETS.marketplaceCatalogFlatlay },
];

export const AdminAiManufakturaStudio: React.FC = () => {
  const {
    brandSpec,
    saveBrandSpec,
    products,
    saveProduct,
    reptiles,
    fulfillmentConnectors,
    saveFulfillmentConnector,
    dispatchFulfillmentOrder,
    nfcTagDesigns,
    saveNfcTagDesign,
    pushToast,
  } = useApp();

  const [studioMode, setStudioMode] = useState<'catalog_agent' | 'layer_editor'>('catalog_agent');
  const [activeStudioGraphicUrl, setActiveStudioGraphicUrl] = useState<string>(ASSETS.brandLogo);
  const [seedForEditor, setSeedForEditor] = useState<{
    url: string;
    category?: ProductCategory;
    title?: string;
    nonce: number;
  } | null>(null);

  const [specDraft, setSpecDraft] = useState<Omit<BrandProductionSpec, 'updatedAt' | 'updatedBy'>>({
    id: brandSpec.id,
    brandCode: brandSpec.brandCode,
    logoUrl: brandSpec.logoUrl,
    printMethod: brandSpec.printMethod,
    materialBase: brandSpec.materialBase,
    ecoCertification: brandSpec.ecoCertification,
    stitchSpacingMm: brandSpec.stitchSpacingMm,
    logoOffsetFromSeamMm: brandSpec.logoOffsetFromSeamMm,
    dimensionTemplate: brandSpec.dimensionTemplate,
    primaryColorHex: brandSpec.primaryColorHex,
    secondaryColorHex: brandSpec.secondaryColorHex,
    accentColorHex: brandSpec.accentColorHex,
    pantoneNotes: brandSpec.pantoneNotes,
  });
  const [savingSpec, setSavingSpec] = useState(false);

  useEffect(() => {
    setSpecDraft({
      id: brandSpec.id,
      brandCode: brandSpec.brandCode,
      logoUrl: brandSpec.logoUrl,
      printMethod: brandSpec.printMethod,
      materialBase: brandSpec.materialBase,
      ecoCertification: brandSpec.ecoCertification,
      stitchSpacingMm: brandSpec.stitchSpacingMm,
      logoOffsetFromSeamMm: brandSpec.logoOffsetFromSeamMm,
      dimensionTemplate: brandSpec.dimensionTemplate,
      primaryColorHex: brandSpec.primaryColorHex,
      secondaryColorHex: brandSpec.secondaryColorHex,
      accentColorHex: brandSpec.accentColorHex,
      pantoneNotes: brandSpec.pantoneNotes,
    });
  }, [brandSpec]);

  const [factoryUrls, setFactoryUrls] = useState<Record<string, string>>({});
  const [factoryAuthModes, setFactoryAuthModes] = useState<Record<string, ConnectorAuthMode>>({});
  const [factoryTokensRam, setFactoryTokensRam] = useState<Record<string, string>>({});
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  const handleSaveBrandSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSpec(true);
    try {
      await saveBrandSpec(specDraft);
    } finally {
      setSavingSpec(false);
    }
  };

  const handleSaveGraphicToProduct = useCallback(
    async (selectedProd: Product, newImageUrl: string) => {
      const { createdAt: _c, updatedAt: _u, ...rest } = selectedProd;
      await saveProduct(
        {
          ...rest,
          imageUrl: newImageUrl,
          imageCrop: 'none',
        },
        false
      );
    },
    [saveProduct]
  );

  const handleCreateProductFromStudio = useCallback(
    async (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => {
      await saveProduct({ ...productData, id: '' }, true);
    },
    [saveProduct]
  );

  const handleGraphicReadyFromEditor = useCallback((meta: ActiveStudioGraphicMeta) => {
    if (meta.imageUrl) {
      setActiveStudioGraphicUrl((prev) => (prev === meta.imageUrl ? prev : meta.imageUrl));
    }
  }, []);

  const handleSendGraphicToEditor = useCallback(
    (imageUrl: string, category: ProductCategory, title: string) => {
      setSeedForEditor({
        url: imageUrl,
        category,
        title,
        nonce: Date.now(),
      });
      setStudioMode('layer_editor');
    },
    []
  );

  return (
    <div className="space-y-6">
      {/* Unified Studio Header + 2 Clear Modes */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#DFB85B]">
            DCD Studio AI · Agent Katalogowy Cannabis Wear · Edytor Grafik i Warstw · Moduł Metek &amp; Szwalnie
          </p>
          <h2 className="font-stencil text-2xl text-[#F5EFE0] uppercase tracking-[0.03em]">
            Generator Całych Kolekcji AI &amp; Edytor Grafik Produktowych
          </h2>
          <p className="text-xs text-[#B4AA8C] leading-relaxed max-w-4xl">
            Wgraj serię grafik do Agenta Katalogowego, aby błyskawicznie zbudować całą kolekcję Cannabis Wear
            (Koszulki, Bluzy, Czapki z Daszkiem) ze spójnym efektem wieszakowym Cultivar Series, albo otwórz Edytor
            Warstw do poprawek punktowych i projektowania wszystkich 13 kategorii.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#332C1D]">
          <button
            type="button"
            onClick={() => setStudioMode('catalog_agent')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              studioMode === 'catalog_agent'
                ? 'bg-[#10B981] text-[#0B0A07]'
                : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8] hover:border-[#10B981]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Agent Katalogowy AI · Cała Kolekcja Cannabis Wear (Koszulki / Bluzy / Czapki)
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('layer_editor')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              studioMode === 'layer_editor'
                ? 'bg-[#DFB85B] text-[#0B0A07]'
                : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]'
            }`}
          >
            <Layers className="w-4 h-4" />
            Edytor Grafik, Warstw, 3D &amp; Moduł Metek
          </button>
        </div>
      </div>

      {/* MODE 1: BATCH CATALOG AGENT (SERIES OF GRAPHICS -> FULL CANNABIS WEAR COLLECTION) */}
      {studioMode === 'catalog_agent' && (
        <CatalogAgentCannabisWear
          brandSpec={brandSpec}
          reptiles={reptiles}
          fulfillmentConnectors={fulfillmentConnectors}
          activeStudioGraphicUrl={activeStudioGraphicUrl}
          onCreateProductFromStudio={handleCreateProductFromStudio}
          onSaveNfcTagDesign={saveNfcTagDesign}
          onDispatchFulfillmentOrder={dispatchFulfillmentOrder}
          onSendGraphicToEditor={handleSendGraphicToEditor}
          pushToast={pushToast}
        />
      )}

      {/* MODE 2: SINGLE-ITEM GRAPHICS & LAYERS EDITOR + FULL 13-CATEGORY WALL */}
      {studioMode === 'layer_editor' && (
        <FashionAiGraphicStudio
          brandSpec={brandSpec}
          products={products}
          reptiles={reptiles}
          fulfillmentConnectors={fulfillmentConnectors}
          nfcTagDesigns={nfcTagDesigns}
          onSaveGraphicToProduct={handleSaveGraphicToProduct}
          onCreateProductFromStudio={handleCreateProductFromStudio}
          onDispatchFulfillmentOrder={dispatchFulfillmentOrder}
          onSaveNfcTagDesign={saveNfcTagDesign}
          onGraphicReadyForAssembly={handleGraphicReadyFromEditor}
          externalSeedGraphic={seedForEditor}
          pushToast={pushToast}
        />
      )}

      {/* COLLAPSIBLE TECHNICAL BRAND SPEC & FACTORY API ENDPOINTS */}
      <details className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 text-xs group">
        <summary className="flex items-center justify-between gap-3 cursor-pointer list-none select-none text-[#E4CA86] font-semibold">
          <span className="inline-flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#DFB85B]" />
            Konfiguracja Techniczna Marki &amp; Konektory API Szwalni / Odlewni ({fulfillmentConnectors.length})
          </span>
          <span className="font-mono text-[10px] text-[#9A8F73] group-open:hidden">Rozwiń ustawienia</span>
          <span className="font-mono text-[10px] text-[#DFB85B] hidden group-open:inline">Zwiń</span>
        </summary>

        <div className="pt-5 mt-4 border-t border-[#332C1D] space-y-6">
          <form onSubmit={(e) => void handleSaveBrandSpec(e)} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#E4CA86]" />
                <h3 className="text-sm font-semibold text-[#F5EFE0]">
                  Domyślne parametry marki (szew, materiał konopny, paleta bazowa)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {[specDraft.primaryColorHex, specDraft.secondaryColorHex, specDraft.accentColorHex].map((hex, i) => (
                  <span
                    key={`${hex}-${i}`}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#0F0D09] border border-[#332C1D] font-mono text-[10px] text-[#D6CAA8]"
                  >
                    <span className="w-3 h-3 rounded-sm border border-white/20" style={{ backgroundColor: hex }} />
                    {hex}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[#B4AA8C]">Zablokowane logo / metka marki</label>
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
                        const res = await uploadLocalGraphicToServer(file, 'brand-logo');
                        if (res.serverUrl.startsWith('/')) {
                          setSpecDraft((prev) => ({ ...prev, logoUrl: res.serverUrl }));
                          pushToast('Wgrano logo marki z dysku', res.serverUrl, 'success');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <select
                  value={LOGO_OPTIONS.some((o) => o.value === specDraft.logoUrl) ? specDraft.logoUrl : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      setSpecDraft({ ...specDraft, logoUrl: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  {LOGO_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {!LOGO_OPTIONS.some((o) => o.value === specDraft.logoUrl) && (
                    <option value="custom">Wgrano z dysku ({specDraft.logoUrl})</option>
                  )}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Technologia zdobienia / nadruku</label>
                <select
                  value={specDraft.printMethod}
                  onChange={(e) =>
                    setSpecDraft({ ...specDraft, printMethod: e.target.value as PrintDecorationMethod })
                  }
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  {(Object.keys(PRINT_METHOD_LABELS) as PrintDecorationMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PRINT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Gęstość szwu (mm)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0.5}
                    max={20}
                    value={specDraft.stitchSpacingMm}
                    onChange={(e) => setSpecDraft({ ...specDraft, stitchSpacingMm: Number(e.target.value) })}
                    className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Odstęp logo (mm)</label>
                  <input
                    type="number"
                    step="1"
                    min={1}
                    max={200}
                    value={specDraft.logoOffsetFromSeamMm}
                    onChange={(e) => setSpecDraft({ ...specDraft, logoOffsetFromSeamMm: Number(e.target.value) })}
                    className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[#B4AA8C]">Bazowy materiał konopny / ekologiczny</label>
                <input
                  required
                  maxLength={240}
                  value={specDraft.materialBase}
                  onChange={(e) => setSpecDraft({ ...specDraft, materialBase: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Certyfikat pochodzenia ekologicznego</label>
                <input
                  required
                  maxLength={160}
                  value={specDraft.ecoCertification}
                  onChange={(e) => setSpecDraft({ ...specDraft, ecoCertification: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSpec}
                className="inline-flex items-center gap-2 px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {savingSpec ? 'Zapisywanie...' : 'Zapisz parametry marki'}
              </button>
            </div>
          </form>

          {/* Fulfillment Connectors */}
          <div className="space-y-3 pt-4 border-t border-[#332C1D]">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-[#D4AF37]" />
              <h3 className="text-sm font-semibold text-[#F5EFE0]">
                Zintegrowani Producenci &amp; Szwalnie w Bazie ({fulfillmentConnectors.length})
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {fulfillmentConnectors.map((fc) => {
                const draftUrl = factoryUrls[fc.id] ?? fc.endpointUrl;
                const draftAuth = factoryAuthModes[fc.id] ?? fc.authMode;
                const ramToken = factoryTokensRam[fc.id] ?? '';

                return (
                  <div key={fc.id} className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] text-[#10B981]">
                          {fc.craftType.toUpperCase()} · {fc.certCode}
                        </p>
                        <h4 className="text-xs font-semibold text-[#F5EFE0]">{fc.name}</h4>
                        <p className="text-[11px] text-[#E4CA86]">{fc.partnerFactory}</p>
                      </div>
                      <span className="font-mono text-[10px] text-[#B4AA8C] shrink-0">
                        {CONNECTOR_STATUS_LABELS[fc.status]}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="url"
                        value={draftUrl}
                        onChange={(e) => setFactoryUrls((p) => ({ ...p, [fc.id]: e.target.value }))}
                        placeholder="https://api.szwalnia.eu/v1/orders"
                        className="px-2.5 py-1.5 font-mono text-[11px] bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                      />
                      <select
                        value={draftAuth}
                        onChange={(e) =>
                          setFactoryAuthModes((p) => ({ ...p, [fc.id]: e.target.value as ConnectorAuthMode }))
                        }
                        className="px-2.5 py-1.5 text-[11px] bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                      >
                        <option value="bearer_header">Bearer Token</option>
                        <option value="api_key_header">Nagłówek X-API-Key</option>
                        <option value="none">Brak nagłówka auth</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        autoComplete="off"
                        value={ramToken}
                        onChange={(e) => setFactoryTokensRam((p) => ({ ...p, [fc.id]: e.target.value }))}
                        placeholder="Token API testu (RAM)"
                        className="flex-1 px-2.5 py-1.5 font-mono text-[11px] bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void saveFulfillmentConnector({
                            ...fc,
                            endpointUrl: draftUrl.trim(),
                            authMode: draftAuth,
                          })
                        }
                        className="px-2.5 py-1.5 rounded border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                      >
                        Zapisz URL
                      </button>
                      <button
                        type="button"
                        disabled={dispatchingId === fc.id}
                        onClick={async () => {
                          setDispatchingId(fc.id);
                          try {
                            await dispatchFulfillmentOrder(
                              { ...fc, endpointUrl: draftUrl.trim(), authMode: draftAuth },
                              `Test zlecenia produkcyjnego · ${specDraft.brandCode} · ${specDraft.ecoCertification}`,
                              ramToken
                            );
                          } finally {
                            setDispatchingId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        {dispatchingId === fc.id ? 'Wysyłanie...' : 'Testuj API'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};

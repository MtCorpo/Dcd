import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Factory,
  Layers,
  Link2,
  Nfc,
  PackageCheck,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import type { FulfillmentProviderId, ProductCategory } from '../types';
import { CATEGORY_LABELS, FULFILLMENT_LABELS } from '../types';
import type { ActiveStudioGraphicMeta } from './FashionAiGraphicStudio';
import { SafeImage } from './SafeImage';

export interface WorkshopPresetDef {
  workshopKey: string;
  workshopName: string;
  factoryPartner: string;
  providerKey: FulfillmentProviderId;
  craftType: 'szwalnia' | 'odlewnia' | 'grawernia' | 'tlocznia' | 'pod' | 'dystrybutor';
  defaultCategory: ProductCategory;
  defaultPricePln: number;
  fallbackImage: string;
  roleSummary: string;
}

export interface AssembledWorkshopSpec {
  workshopKey: string;
  workshopName: string;
  factoryPartner: string;
  providerKey: FulfillmentProviderId;
  craftType: string;
  category: ProductCategory;
  productTitle: string;
  sku: string;
  placementSpec: string;
  stitchAndThreadSpec: string;
  colorMatchSpec: string;
  labelAndNfcSync: string;
  materials: string;
  qcTolerance: string;
  retailPricePln: number;
}

export interface MasterCollectionAssembly {
  assemblyLotCode: string;
  collectionName: string;
  unifiedColorRule: string;
  unifiedSeamAndPlacementRule: string;
  unifiedNfcLabelBinding: string;
  ecoMaterialHarmony: string;
  masterAssemblyHash: string;
  workshopSpecs: AssembledWorkshopSpec[];
}

interface CollectionAssemblyPanelProps {
  activeGraphic: ActiveStudioGraphicMeta | null;
}

const WORKSHOP_LINEUP: WorkshopPresetDef[] = [
  {
    workshopKey: 'bluzy_atelier',
    workshopName: 'Szwalnia Bluz Heavyweight',
    factoryPartner: 'Atelier Konopne Łódź',
    providerKey: 'api_sewing_pod',
    craftType: 'szwalnia',
    defaultCategory: 'bluzy',
    defaultPricePln: 369,
    fallbackImage: ASSETS.hoodie,
    roleSummary: 'Bluzy 480g, kaptury, kieszenie kangur i kieszonki na tag NFC w rękawie',
  },
  {
    workshopKey: 'tshirt_print',
    workshopName: 'Hafciarnia & Sitodruk T-shirtów',
    factoryPartner: 'Manufaktura Dzianin Bielsko-Biała',
    providerKey: 'api_streetwear_core',
    craftType: 'szwalnia',
    defaultCategory: 'koszulki',
    defaultPricePln: 199,
    fallbackImage: ASSETS.tshirt,
    roleSummary: 'Dzianina konopna 280g, sitodruk/haft 3D z identycznym kalibrem nici',
  },
  {
    workshopKey: 'kurtki_atelier',
    workshopName: 'Pracownia Kurtek Ripstop & Parka',
    factoryPartner: 'DCD Streetwear Core Atelier',
    providerKey: 'api_streetwear_core',
    craftType: 'szwalnia',
    defaultCategory: 'kurtki',
    defaultPricePln: 489,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Kurtki ripstop M-65, zamki sztormowe, naszywki Velcro i kieszeń NFC',
  },
  {
    workshopKey: 'spodnie_atelier',
    workshopName: 'Szwalnia Spodni Cargo & Street',
    factoryPartner: 'Atelier Konopne Łódź',
    providerKey: 'api_streetwear_core',
    craftType: 'szwalnia',
    defaultCategory: 'spodnie',
    defaultPricePln: 349,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Spodnie cargo z twillu konopnego 340g, kieszenie udowe i metka NFC',
  },
  {
    workshopKey: 'czapki_atelier',
    workshopName: 'Hafciarnia Czapek 6-Panel & Snapback',
    factoryPartner: 'Tactical Trim & Cap Works',
    providerKey: 'api_streetwear_core',
    craftType: 'pod',
    defaultCategory: 'czapki',
    defaultPricePln: 139,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Czapki 6-panelowe i snapback z wypukłym haftem 3D i chipem pod daszkiem',
  },
  {
    workshopKey: 'maskotki_atelier',
    workshopName: 'Pracownia Maskotek Corduroy',
    factoryPartner: 'Atelier Pluszaków Konopnych EU',
    providerKey: 'api_sewing_pod',
    craftType: 'szwalnia',
    defaultCategory: 'maskotki',
    defaultPricePln: 149,
    fallbackImage: ASSETS.plush,
    roleSummary: 'Maskotki 30/40/200 cm ze sztruksu konopnego + wszywka NFC',
  },
  {
    workshopKey: 'figurki_odlewnia',
    workshopName: 'Odlewnia Figurek 3D Art Toy',
    factoryPartner: 'Odlewnia Kolekcjonerska Wrocław',
    providerKey: 'api_3d_toys_nfc',
    craftType: 'odlewnia',
    defaultCategory: 'figurki_3d',
    defaultPricePln: 249,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Figurki kolekcjonerskie 18 cm z bio-żywicy i chipem NTAG w bazie',
  },
  {
    workshopKey: 'militaria_depot',
    workshopName: 'Militaria & Tactical Survival Depot',
    factoryPartner: 'Cordura Gear Works Kraków',
    providerKey: 'api_militaria_survival',
    craftType: 'grawernia',
    defaultCategory: 'militaria',
    defaultPricePln: 189,
    fallbackImage: ASSETS.tacticalPack,
    roleSummary: 'Kompasy, multitoole, latarki i bransoletki paracord z grawerem DCD',
  },
  {
    workshopKey: 'farby_lab',
    workshopName: 'Laboratorium Farb i Sprayów Low-VOC',
    factoryPartner: 'Laboratorium Pigmentów EU',
    providerKey: 'api_paints_sprays',
    craftType: 'dystrybutor',
    defaultCategory: 'farby_spraye',
    defaultPricePln: 69,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Spraye 400ml i markery z indywidualną owijką kolekcji',
  },
  {
    workshopKey: 'akcesoria_cordura',
    workshopName: 'Pracownia Akcesoriów Streetwear',
    factoryPartner: 'Cordura Gear Works Kraków',
    providerKey: 'api_streetwear_accessories',
    craftType: 'szwalnia',
    defaultCategory: 'akcesoria',
    defaultPricePln: 169,
    fallbackImage: ASSETS.tacticalPack,
    roleSummary: 'Torby crossbody, okulary i łańcuchy z panelem Velcro DCD',
  },
  {
    workshopKey: 'palacze_cnc',
    workshopName: 'Pracownia Metali & Szkła Collector 18+',
    factoryPartner: 'Precision CNC Metalworks Katowice',
    providerKey: 'api_smoker_accessories',
    craftType: 'grawernia',
    defaultCategory: 'akcesoria_palacze',
    defaultPricePln: 159,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Tacki metalowe, zapalniczki i słoiki UV z grawerem laserowym 18+',
  },
  {
    workshopKey: 'upominki_piny',
    workshopName: 'Pracownia Upominków, Pinów & Karabińczyków',
    factoryPartner: 'Tactical Trim & Labels Foundry',
    providerKey: 'api_streetwear_accessories',
    craftType: 'tlocznia',
    defaultCategory: 'upominki',
    defaultPricePln: 119,
    fallbackImage: ASSETS.marketplaceCatalogFlatlay,
    roleSummary: 'Piersiówki, piny emaliowane i karabińczyki dopasowane kolorystycznie',
  },
  {
    workshopKey: 'metki_nfc',
    workshopName: 'Pracownia Metek Tkanych & Kart NFC',
    factoryPartner: 'Tactical Trim & NFC Foundry Pabianice / Wrocław',
    providerKey: 'api_3d_toys_nfc',
    craftType: 'tlocznia',
    defaultCategory: 'phygital',
    defaultPricePln: 89,
    fallbackImage: ASSETS.phygitalCard,
    roleSummary: 'Karty Phygital NFC NTAG 424 DNA i tkane metki konopne dla całej serii',
  },
];

const PLACEMENT_ZONE_LABELS: Record<string, string> = {
  front_chest: 'Przód / Klatka piersiowa',
  back_full: 'Plecy (duży format)',
  sleeve_nfc: 'Rękaw / Kieszeń NFC',
};

export const CollectionAssemblyPanel: React.FC<CollectionAssemblyPanelProps> = ({ activeGraphic }) => {
  const {
    brandSpec,
    reptiles,
    fulfillmentConnectors,
    saveProduct,
    saveNfcTagDesign,
    dispatchFulfillmentOrder,
    addApprovalQueueItem,
    pushToast,
  } = useApp();

  const [collectionName, setCollectionName] = useState('DCD Delta Synchronized Drop');
  const [dropCode, setDropCode] = useState('LOT-DCD-2026-03');
  const [linkedReptileCode, setLinkedReptileCode] = useState(reptiles[0]?.code || 'DC-NIL-001');
  const [conceptPrompt, setConceptPrompt] = useState(
    'Spójna kolekcja taktyczna DCD: bluza 480g, t-shirt 280g, czapka i akcesoria Cordura spięte jedną serią metek konopnych NTAG 424 DNA.'
  );
  const [selectedKeys, setSelectedKeys] = useState<string[]>(
    WORKSHOP_LINEUP.map((w) => w.workshopKey)
  );
  const [publishProductsActive, setPublishProductsActive] = useState(false);

  const [assembling, setAssembling] = useState(false);
  const [assembly, setAssembly] = useState<MasterCollectionAssembly | null>(null);
  const [assemblyMode, setAssemblyMode] = useState<string>('');
  const [dispatchingAll, setDispatchingAll] = useState(false);
  const [dispatchedRefs, setDispatchedRefs] = useState<Record<string, string>>({});

  const safeGraphicUrl = useMemo(() => {
    const raw = activeGraphic?.imageUrl || brandSpec.logoUrl || ASSETS.hoodie;
    if (raw.startsWith('data:') || raw.length > 290) {
      return brandSpec.logoUrl || ASSETS.hoodie;
    }
    return raw;
  }, [activeGraphic?.imageUrl, brandSpec.logoUrl]);

  const effectiveFabricHex = activeGraphic?.garmentColorHex || brandSpec.primaryColorHex;
  const effectiveZone = activeGraphic?.placementZone || 'front_chest';

  const toggleWorkshop = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleOneClickAssemble = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = WORKSHOP_LINEUP.filter((w) => selectedKeys.includes(w.workshopKey));
    if (chosen.length === 0) {
      pushToast('Wybierz pracownie', 'Zaznacz co najmniej jedną szwalnię lub pracownię.', 'warning');
      return;
    }

    setAssembling(true);
    setDispatchedRefs({});
    try {
      const res = await fetch('/api/ai/collection-assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collectionName: collectionName.trim(),
          dropCode: dropCode.trim(),
          conceptPrompt: conceptPrompt.trim(),
          linkedReptileCode,
          graphicUrl: safeGraphicUrl,
          garmentColorHex: effectiveFabricHex,
          placementZone: effectiveZone,
          brandSpec,
          workshops: chosen.map((w) => ({
            workshopKey: w.workshopKey,
            workshopName: w.workshopName,
            factoryPartner: w.factoryPartner,
            providerKey: w.providerKey,
            craftType: w.craftType,
            defaultCategory: w.defaultCategory,
            defaultPricePln: w.defaultPricePln,
          })),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        assembly?: MasterCollectionAssembly;
        message?: string;
      };
      if (!res.ok || !json.ok || !json.assembly) {
        throw new Error(json.message || 'Nie udało się zsynchronizować specyfikacji kolekcji.');
      }

      setAssembly(json.assembly);
      setAssemblyMode(json.mode || 'local_fallback');
      pushToast(
        'Zsynchronizowano kolekcję dla wszystkich pracowni',
        `${json.assembly.workshopSpecs.length} pracowni spiętych partią ${json.assembly.assemblyLotCode}`,
        'success'
      );
    } catch (err) {
      pushToast(
        'Błąd montażu kolekcji',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setAssembling(false);
    }
  };

  const handleOneClickDispatchAll = async () => {
    if (!assembly || assembly.workshopSpecs.length === 0) return;
    setDispatchingAll(true);
    const nextRefs: Record<string, string> = {};

    try {
      // 1. Save master unified NFC Tag Design for the entire synchronized lot
      const nfcFoundryConn =
        fulfillmentConnectors.find((c) => c.providerKey === 'api_3d_toys_nfc') ||
        fulfillmentConnectors.find((c) => c.providerKey === 'api_streetwear_accessories') ||
        fulfillmentConnectors[0];

      const cleanLot = assembly.assemblyLotCode.replace(/[^A-Z0-9-]/gi, '').slice(0, 18);
      await saveNfcTagDesign(
        {
          id: '',
          designCode: `NFC-${cleanLot}`.slice(0, 46),
          title: `Metka Kolekcji ${assembly.collectionName}`.slice(0, 136),
          chipModel: 'NTAG 424 DNA',
          craftTechnique: 'tkana_metka_konopna',
          partnerFactory: (nfcFoundryConn?.partnerFactory || 'Tactical Trim & NFC Foundry').slice(0, 150),
          fulfillmentProvider: nfcFoundryConn?.providerKey || 'api_3d_toys_nfc',
          ecoMaterialCert: brandSpec.ecoCertification.slice(0, 155),
          blockchainCertHash: assembly.masterAssemblyHash.slice(0, 130),
          seamOffsetMm: Math.max(1, Math.min(200, Math.round(brandSpec.logoOffsetFromSeamMm || 18))),
          lockedBrandColors: `${effectiveFabricHex} / ${brandSpec.secondaryColorHex} / ${brandSpec.accentColorHex}`.slice(0, 115),
          status: 'sent_to_foundry',
          lastOrderRef: assembly.assemblyLotCode.slice(0, 75),
        },
        true
      );

      // 2. Dispatch synchronized production orders & create matched Marketplace items
      for (const spec of assembly.workshopSpecs) {
        const preset = WORKSHOP_LINEUP.find((w) => w.workshopKey === spec.workshopKey);
        const conn =
          fulfillmentConnectors.find((c) => c.providerKey === spec.providerKey) ||
          fulfillmentConnectors[0];

        if (conn) {
          const dispatchRes = await dispatchFulfillmentOrder(
            conn,
            `[${assembly.assemblyLotCode}] ${spec.sku} · ${spec.productTitle} · ${spec.colorMatchSpec} · ${spec.placementSpec}`
          );
          nextRefs[spec.workshopKey] =
            dispatchRes.batchRef || `${assembly.assemblyLotCode}-${spec.sku}`;
        }

        const chosenImageUrl =
          safeGraphicUrl && safeGraphicUrl.length <= 290
            ? safeGraphicUrl
            : preset?.fallbackImage || ASSETS.hoodie;

        await saveProduct(
          {
            id: '',
            sku: spec.sku.slice(0, 40),
            name: spec.productTitle.slice(0, 140),
            category: spec.category,
            subCategory: `${spec.workshopName}`.slice(0, 78),
            genderAge: 'unisex',
            collection: assembly.collectionName.slice(0, 78),
            dropName: assembly.assemblyLotCode.slice(0, 78),
            pricePln: Math.max(49, Math.min(50000, Math.round(spec.retailPricePln || 249))),
            stock: 20,
            variants:
              spec.category === 'phygital' || spec.category === 'akcesoria'
                ? ['Standard LOT', 'Edycja NFC+']
                : ['S', 'M', 'L', 'XL'],
            imageUrl: chosenImageUrl,
            imageCrop: 'none',
            description: `${spec.colorMatchSpec}. ${spec.placementSpec}. ${spec.qcTolerance}`.slice(0, 780),
            presentationCopy: `${assembly.unifiedNfcLabelBinding}`.slice(0, 580),
            materials: spec.materials.slice(0, 235),
            labelMeta: `${assembly.assemblyLotCode} // ${spec.labelAndNfcSync}`.slice(0, 155),
            seamSpec: `${spec.stitchAndThreadSpec}`.slice(0, 235),
            ecoCertification: assembly.ecoMaterialHarmony.slice(0, 155),
            blockchainCertHash: assembly.masterAssemblyHash.slice(0, 135),
            memcoinTicker: '$DCD',
            memcoinBonusAmount: 180,
            patronageSharePct: 12,
            techPack3dSpec: `${spec.placementSpec} | ${spec.qcTolerance}`.slice(0, 580),
            fulfillmentProvider: spec.providerKey,
            includesPhygitalNfc: true,
            linkedReptileCode: linkedReptileCode || undefined,
            featured: false,
            isActive: publishProductsActive,
          },
          true
        );
      }

      // 3. Log unified factory assembly item in Approval Queue for audit trail
      await addApprovalQueueItem({
        itemType: 'factory_order',
        channel: 'Szwalnia POD',
        title: `Montaż kolekcji ${assembly.collectionName} (${assembly.assemblyLotCode})`.slice(0, 155),
        content: `Zgrano ${assembly.workshopSpecs.length} pracowni jednym kliknięciem. Kolor: ${assembly.unifiedColorRule}. Szwy: ${assembly.unifiedSeamAndPlacementRule}. NFC: ${assembly.unifiedNfcLabelBinding}.`.slice(
          0,
          1180
        ),
        linkedSku: assembly.workshopSpecs[0]?.sku.slice(0, 40),
        imageUrl: safeGraphicUrl.length <= 290 ? safeGraphicUrl : ASSETS.hoodie,
        marginPct: 48,
        zeroOverproduction: true,
        status: 'approved',
      });

      setDispatchedRefs(nextRefs);
      pushToast(
        'Wysłano zlecenia do wszystkich pracowni',
        `Partia ${assembly.assemblyLotCode}: utworzono metkę NFC, ${assembly.workshopSpecs.length} produktów i zlecenia API.`,
        'success'
      );
    } catch (err) {
      pushToast(
        'Błąd wysyłki do pracowni',
        err instanceof Error ? err.message : 'Sprawdź uprawnienia lub limit zapisu.',
        'error'
      );
    } finally {
      setDispatchingAll(false);
    }
  };

  const handleDownloadJsonSpec = () => {
    if (!assembly) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      brandCode: brandSpec.brandCode,
      linkedReptileCode,
      graphicSourceUrl: safeGraphicUrl,
      fabricColorHex: effectiveFabricHex,
      placementZone: effectiveZone,
      ...assembly,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${assembly.assemblyLotCode.toLowerCase()}-master-spec.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintWorkshopCards = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-6 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#332C1D] pb-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#10B981]">
            Funkcja montażowa kolekcji · Synchronizacja 13 pracowni i kategorii
          </p>
          <h3 className="text-lg font-semibold text-[#F5EFE0]">
            Montaż Kolekcji dla Wszystkich Pracowni (Zgranie 1 Kliknięciem)
          </h3>
          <p className="text-[#9A8F73] max-w-3xl leading-relaxed">
            Spina niezależne zakłady (szwalnię bluz, hafciarnię T-shirtów, pracownię metek tkanych &amp; NFC,
            czapki oraz akcesoria Cordura) pod jedną kartą kolorów HEX, gęstością szwu, offsetem grafiki i serią NFC
            tak, aby gotowe części z różnych szwalni tworzyły jednolity produkt.
          </p>
        </div>

        {/* Linked graphic badge */}
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
          <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#4D422B] bg-[#15120C] shrink-0">
            <SafeImage src={safeGraphicUrl} alt="Aktywna grafika montażowa" className="w-full h-full object-contain" />
          </div>
          <div className="space-y-0.5 pr-1">
            <div className="font-mono text-[10px] text-[#DFB85B]">Wzorzec ze Studia Grafik</div>
            <div className="text-[11px] text-[#F5EFE0] font-medium">
              Strefa: {PLACEMENT_ZONE_LABELS[effectiveZone] || effectiveZone}
            </div>
            <div className="font-mono text-[10px] text-[#9A8F73] flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm border border-white/25"
                style={{ backgroundColor: effectiveFabricHex }}
              />
              Baza {effectiveFabricHex} · Offset {brandSpec.logoOffsetFromSeamMm} mm
            </div>
          </div>
        </div>
      </div>

      {/* Form: Master Collection Inputs & Workshop Toggles */}
      <form onSubmit={(e) => void handleOneClickAssemble(e)} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[#B4AA8C]">Nazwa kolekcji / dropu</label>
            <input
              required
              maxLength={80}
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[#B4AA8C]">Wspólny kod partii (LOT montażowy)</label>
            <input
              required
              maxLength={32}
              value={dropCode}
              onChange={(e) => setDropCode(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#DFB85B]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[#B4AA8C]">Gad patronowany (paszport DPP)</label>
            <select
              value={linkedReptileCode}
              onChange={(e) => setLinkedReptileCode(e.target.value)}
              className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            >
              {reptiles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.code} · {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[#B4AA8C]">Wytyczne montażowe i spójność między pracowniami</label>
          <textarea
            rows={2}
            value={conceptPrompt}
            onChange={(e) => setConceptPrompt(e.target.value)}
            className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
          />
        </div>

        {/* Locked Brand Parameters Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D] font-mono text-[11px] tabular-nums">
          <div>
            <span className="text-[#9A8F73] block text-[10px]">PALETA MARKI (ΔE &lt; 1.0)</span>
            <span className="text-[#F5EFE0]">
              {effectiveFabricHex} / {brandSpec.secondaryColorHex} / {brandSpec.accentColorHex}
            </span>
          </div>
          <div>
            <span className="text-[#9A8F73] block text-[10px]">ŚCIEG &amp; OFFSET SZWU</span>
            <span className="text-[#E4CA86]">
              {brandSpec.stitchSpacingMm} mm · {brandSpec.logoOffsetFromSeamMm} mm
            </span>
          </div>
          <div>
            <span className="text-[#9A8F73] block text-[10px]">METODA ZDOBIENIA</span>
            <span className="text-[#F5EFE0] uppercase">{brandSpec.printMethod}</span>
          </div>
          <div>
            <span className="text-[#9A8F73] block text-[10px]">BAZA EKO / CERTYFIKAT</span>
            <span className="text-[#10B981] truncate block" title={brandSpec.ecoCertification}>
              {brandSpec.ecoCertification}
            </span>
          </div>
        </div>

        {/* Workshop Lineup Selector */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#B4AA8C] font-medium">
              Pracownie i szwalnie objęte wspólnym montażem ({selectedKeys.length}/{WORKSHOP_LINEUP.length}):
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedKeys(WORKSHOP_LINEUP.map((w) => w.workshopKey))}
                className="text-[11px] text-[#DFB85B] hover:underline cursor-pointer"
              >
                Zaznacz wszystkie
              </button>
              <span className="text-[#4D422B]">|</span>
              <button
                type="button"
                onClick={() => setSelectedKeys([])}
                className="text-[11px] text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer"
              >
                Odznacz
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {WORKSHOP_LINEUP.map((w) => {
              const active = selectedKeys.includes(w.workshopKey);
              return (
                <button
                  key={w.workshopKey}
                  type="button"
                  onClick={() => toggleWorkshop(w.workshopKey)}
                  className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    active
                      ? 'bg-[#19160E] border-[#DFB85B] text-[#F5EFE0]'
                      : 'bg-[#0F0D09] border-[#332C1D] text-[#9A8F73] opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-[#10B981]">
                      {w.craftType} · {CATEGORY_LABELS[w.defaultCategory]}
                    </span>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        active ? 'bg-[#DFB85B] border-[#DFB85B] text-[#0B0A07]' : 'border-[#4D422B]'
                      }`}
                    >
                      {active && <CheckCircle2 className="w-3 h-3" />}
                    </span>
                  </div>
                  <div className="font-semibold text-[13px] text-[#F5EFE0]">{w.workshopName}</div>
                  <div className="text-[11px] text-[#E4CA86]">{w.factoryPartner}</div>
                  <p className="text-[11px] text-[#9A8F73] leading-snug">{w.roleSummary}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* One-Click Synchronize Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-[#B4AA8C] cursor-pointer">
            <input
              type="checkbox"
              checked={publishProductsActive}
              onChange={(e) => setPublishProductsActive(e.target.checked)}
              className="accent-[#DFB85B]"
            />
            <span>Po wysyłce ustaw produkty jako od razu aktywne w Marketplace (domyślnie szkice)</span>
          </label>

          <button
            type="submit"
            disabled={assembling || selectedKeys.length === 0}
            className="inline-flex items-center gap-2 px-6 py-3 font-semibold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {assembling
              ? 'Synchronizacja wytycznych dla pracowni...'
              : 'Zgraj całą kolekcję dla wszystkich pracowni (1 kliknięcie)'}
          </button>
        </div>
      </form>

      {/* Assembled Synchronized Master Result */}
      {assembly && (
        <div className="pt-4 border-t border-[#332C1D] space-y-5">
          {/* Master Rules Summary */}
          <div className="bg-[#0F0D09] border border-[#4D422B] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                <div>
                  <div className="font-mono text-[10px] text-[#DFB85B]">
                    MASTER LOT: {assembly.assemblyLotCode} · HASH: {assembly.masterAssemblyHash.slice(0, 22)}...
                    {assemblyMode === 'local_fallback' ? ' · TRYB WZORCA LOKALNEGO' : ''}
                  </div>
                  <h4 className="text-base font-semibold text-[#F5EFE0]">{assembly.collectionName}</h4>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadJsonSpec}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B] hover:text-[#F5EFE0] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Specyfikacja JSON
                </button>
                <button
                  type="button"
                  onClick={handlePrintWorkshopCards}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B] hover:text-[#F5EFE0] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Drukuj karty
                </button>
                <button
                  type="button"
                  disabled={dispatchingAll}
                  onClick={() => void handleOneClickDispatchAll()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg bg-[#10B981] text-[#0B0A07] hover:bg-[#34D399] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {dispatchingAll
                    ? 'Wysyłanie do pracowni...'
                    : 'Wyślij zlecenia & Utwórz produkty dla wszystkich pracowni'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
              <div className="p-2.5 rounded-lg bg-[#15120C] border border-[#332C1D] space-y-1">
                <div className="font-mono text-[10px] text-[#DFB85B] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  ZUNIFIKOWANA REGUŁA KOLORÓW &amp; NICI
                </div>
                <p className="text-[#D6CAA8]">{assembly.unifiedColorRule}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#15120C] border border-[#332C1D] space-y-1">
                <div className="font-mono text-[10px] text-[#DFB85B] flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" />
                  ZGRANE POZYCJONOWANIE &amp; SZWY
                </div>
                <p className="text-[#D6CAA8]">{assembly.unifiedSeamAndPlacementRule}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#15120C] border border-[#332C1D] space-y-1">
                <div className="font-mono text-[10px] text-[#10B981] flex items-center gap-1.5">
                  <Nfc className="w-3.5 h-3.5" />
                  POWIĄZANIE METEK &amp; CHIPÓW NFC
                </div>
                <p className="text-[#D6CAA8]">{assembly.unifiedNfcLabelBinding}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#15120C] border border-[#332C1D] space-y-1">
                <div className="font-mono text-[10px] text-[#E4CA86] flex items-center gap-1.5">
                  <PackageCheck className="w-3.5 h-3.5" />
                  HARMONIA MATERIAŁOWA &amp; EKO
                </div>
                <p className="text-[#D6CAA8]">{assembly.ecoMaterialHarmony}</p>
              </div>
            </div>
          </div>

          {/* Synchronized Workshop Spec Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {assembly.workshopSpecs.map((ws) => {
              const refCode = dispatchedRefs[ws.workshopKey];
              return (
                <div
                  key={ws.workshopKey}
                  className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-[#332C1D] pb-2">
                    <div>
                      <div className="font-mono text-[10px] text-[#DFB85B] flex items-center gap-1.5">
                        <Factory className="w-3.5 h-3.5" />
                        {ws.sku} · {FULFILLMENT_LABELS[ws.providerKey] || ws.factoryPartner}
                      </div>
                      <h5 className="text-sm font-semibold text-[#F5EFE0] mt-0.5">{ws.productTitle}</h5>
                      <p className="text-[11px] text-[#9A8F73]">{ws.factoryPartner}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#F5EFE0] tabular-nums shrink-0">
                      {ws.retailPricePln} PLN
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] text-[#D6CAA8]">
                    <p>
                      <strong className="text-[#E4CA86]">Pozycjonowanie grafiki:</strong> {ws.placementSpec}
                    </p>
                    <p>
                      <strong className="text-[#E4CA86]">Szwy i nici:</strong> {ws.stitchAndThreadSpec}
                    </p>
                    <p>
                      <strong className="text-[#E4CA86]">Zgranie koloru:</strong> {ws.colorMatchSpec}
                    </p>
                    <p>
                      <strong className="text-[#10B981]">Metka i NFC:</strong> {ws.labelAndNfcSync}
                    </p>
                    <p className="text-[#9A8F73]">
                      <strong>Surowiec &amp; QC:</strong> {ws.materials} · {ws.qcTolerance}
                    </p>
                  </div>

                  {refCode && (
                    <div className="pt-1 font-mono text-[10px] text-[#10B981] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Zlecono do pracowni · Ref: {refCode}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

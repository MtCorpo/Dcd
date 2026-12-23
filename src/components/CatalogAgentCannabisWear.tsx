import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Factory,
  FolderUp,
  Grid,
  Layers,
  Nfc,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { ASSETS } from '../data/seedData';
import { uploadLocalGraphicToServer } from '../lib/uploadLocalGraphic';
import type {
  BrandProductionSpec,
  FulfillmentConnector,
  NfcTagDesign,
  Product,
  ProductCategory,
  Reptile,
} from '../types';
import { CATEGORY_LABELS } from '../types';
import { type GarmentColorOption, TACTICAL_COLORWAYS } from './CollectionPresentationBoard';

type CoreCatalogCategory = 'koszulki' | 'bluzy' | 'czapki';
type CannabisWearEffect = 'cultivar_rack' | 'herb_grid' | 'tactical_capsule';

interface UploadedSeriesGraphic {
  id: string;
  fileName: string;
  customLabel: string;
  imageUrl: string;
}

interface GeneratedCollectionProduct {
  id: string;
  graphicId: string;
  sourceImageUrl: string;
  cultivarTitle: string;
  accentHex: string;
  category: CoreCatalogCategory;
  subCategory: string;
  sku: string;
  name: string;
  pricePln: number;
  description: string;
  techniqueNote: string;
  aiRenderUrl: string | null;
  enabled: boolean;
}

interface GeneratedCollectionSeriesItem {
  graphicId: string;
  sourceImageUrl: string;
  cultivarTitle: string;
  backCrestHeadline: string;
  backBannerYear: string;
  frontChestBadge: string;
  accentHex: string;
  moodSummary: string;
}

interface CatalogAgentCannabisWearProps {
  brandSpec: BrandProductionSpec;
  reptiles?: Reptile[];
  fulfillmentConnectors?: FulfillmentConnector[];
  activeStudioGraphicUrl?: string;
  onCreateProductFromStudio?: (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onSaveNfcTagDesign?: (
    design: Omit<NfcTagDesign, 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<NfcTagDesign>;
  onDispatchFulfillmentOrder?: (
    conn: FulfillmentConnector,
    payloadSummary: string,
    authToken?: string
  ) => Promise<{ ok: boolean; batchRef?: string; blockchainHash?: string; mode?: string; message: string }>;
  onSendGraphicToEditor?: (imageUrl: string, category: ProductCategory, title: string) => void;
  pushToast: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const CANNABIS_COLORWAYS: GarmentColorOption[] = [
  { name: 'Off-White Tactical', hex: '#EDEAE2', isLight: true },
  ...TACTICAL_COLORWAYS.filter((c) => c.name !== 'Off-White Tactical'),
];

const SAMPLE_CULTIVAR_SERIES: UploadedSeriesGraphic[] = [
  {
    id: 'sample-jack',
    fileName: 'jack_herer.jpg',
    customLabel: 'JACK HERER',
    imageUrl: ASSETS.brandLogo,
  },
  {
    id: 'sample-blackberry',
    fileName: 'blackberry_kush.jpg',
    customLabel: 'BLACKBERRY KUSH',
    imageUrl: ASSETS.plushCannabisBlack,
  },
  {
    id: 'sample-wedding',
    fileName: 'wedding_cake.jpg',
    customLabel: 'WEDDING CAKE',
    imageUrl: ASSETS.plushCannabisWhite,
  },
  {
    id: 'sample-tangie',
    fileName: 'tangie.jpg',
    customLabel: 'TANGIE',
    imageUrl: ASSETS.heroCroc,
  },
];

// Clean crisp SVG garment shell overlay so both Off-White and dark fabrics look studio-real
const GarmentStudioCardVisual: React.FC<{
  category: CoreCatalogCategory;
  side: 'front' | 'back';
  color: GarmentColorOption;
  subCategory: string;
  artworkUrl: string;
  cultivarTitle: string;
  accentHex: string;
  onHanger?: boolean;
}> = ({ category, side, color, subCategory, artworkUrl, cultivarTitle, accentHex, onHanger = false }) => {
  const isHoodie = category === 'bluzy';
  const isCap = category === 'czapki';
  const hasHood = isHoodie && !subCategory.toLowerCase().includes('bez');
  const strokeCol = color.isLight ? '#C9C4B8' : 'rgba(255,255,255,0.16)';
  const shadowCol = color.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(0,0,0,0.45)';
  const textInk = color.isLight ? '#23281D' : '#EDEAE2';

  if (isCap) {
    return (
      <div className="relative w-full aspect-square rounded-xl bg-[#111214] border border-white/10 flex flex-col items-center justify-center p-2 overflow-hidden">
        <svg viewBox="0 0 220 180" className="w-full h-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.75)]">
          {/* Crown */}
          <path
            d="M42 108 C42 54, 178 54, 178 108 Z"
            fill={color.hex}
            stroke={strokeCol}
            strokeWidth="2.5"
          />
          {/* Panel seams */}
          <path d="M110 56 C100 76, 98 92, 98 108" fill="none" stroke={strokeCol} strokeWidth="1.2" />
          <path d="M110 56 C120 76, 122 92, 122 108" fill="none" stroke={strokeCol} strokeWidth="1.2" />
          <circle cx="110" cy="54" r="4" fill={color.hex} stroke={strokeCol} strokeWidth="1.5" />
          {side === 'front' ? (
            <path
              d="M36 108 Q110 132 184 108 Q192 122 174 134 Q110 150 46 134 Q28 122 36 108 Z"
              fill={color.hex}
              stroke={strokeCol}
              strokeWidth="2.5"
            />
          ) : (
            <g>
              <path
                d="M78 108 A32 22 0 0 1 142 108"
                fill="#111214"
                stroke={strokeCol}
                strokeWidth="2"
              />
              <rect x="82" y="102" width="56" height="8" rx="3" fill={color.hex} stroke="#8D9199" strokeWidth="1.5" />
            </g>
          )}
        </svg>

        {side === 'front' ? (
          <div className="absolute top-[28%] left-1/2 -translate-x-1/2 w-[30%] flex flex-col items-center pointer-events-none">
            <img
              src={artworkUrl}
              alt={cultivarTitle}
              className="w-10 h-10 object-contain rounded drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
            />
            <span
              className="font-stencil text-[7px] tracking-wider uppercase truncate max-w-full"
              style={{ color: textInk }}
            >
              DCD
            </span>
          </div>
        ) : (
          <div className="absolute top-[34%] left-1/2 -translate-x-1/2 text-center pointer-events-none w-[64%]">
            <div
              className="font-stencil text-[9px] tracking-[0.12em] uppercase"
              style={{ color: accentHex }}
            >
              DILLOCROCODILLO
            </div>
            <div className="font-mono text-[7px]" style={{ color: textInk }}>
              2026 · {cultivarTitle.slice(0, 14)}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-[4/4.6] flex items-center justify-center select-none">
      {/* Wooden Hanger when hanging on the rack */}
      {onHanger && (
        <svg viewBox="0 0 180 42" className="absolute -top-1 left-1/2 -translate-x-1/2 w-[52%] h-7 z-0 pointer-events-none">
          <path
            d="M90 4 C90 0, 98 0, 98 6 C98 11, 90 12, 90 17"
            fill="none"
            stroke="#9EA3AA"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M90 17 L18 39 L162 39 Z" fill="#9A6B3F" stroke="#6B4423" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      )}

      {/* Realistic Studio Shirt / Hoodie Silhouette */}
      <svg
        viewBox="0 0 260 300"
        className={`w-full h-full z-10 drop-shadow-[0_14px_22px_rgba(0,0,0,0.55)] ${onHanger ? 'pt-3' : ''}`}
      >
        {isHoodie && hasHood && (
          <path
            d="M92 38 C92 12, 168 12, 168 38 L156 54 L104 54 Z"
            fill={color.hex}
            stroke={strokeCol}
            strokeWidth="2.5"
          />
        )}
        {/* Main garment body + sleeves */}
        <path
          d={
            isHoodie
              ? 'M88 46 L42 64 L18 158 L46 168 L62 112 L62 274 L198 274 L198 112 L214 168 L242 158 L218 64 L172 46 Q130 62 88 46 Z'
              : 'M88 44 L36 62 L16 122 L52 136 L66 106 L66 276 L194 276 L194 106 L208 136 L244 122 L224 62 L172 44 Q130 60 88 44 Z'
          }
          fill={color.hex}
          stroke={strokeCol}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Collar / Neckline shadow */}
        <path
          d={side === 'front' ? 'M94 46 Q130 74 166 46 Q130 60 94 46 Z' : 'M96 46 Q130 56 164 46'}
          fill={side === 'front' ? shadowCol : 'none'}
          stroke={strokeCol}
          strokeWidth="2"
        />
        {/* Subtle vertical drape folds */}
        <path d="M84 115 Q82 195 86 268" fill="none" stroke={shadowCol} strokeWidth="3" />
        <path d="M176 115 Q178 195 174 268" fill="none" stroke={shadowCol} strokeWidth="3" />
        {/* Hoodie kangaroo pocket on front */}
        {isHoodie && side === 'front' && (
          <path
            d="M90 198 L170 198 L180 250 L80 250 Z"
            fill={shadowCol}
            stroke={strokeCol}
            strokeWidth="1.5"
          />
        )}
      </svg>

      {/* PRINT OVERLAY: Front = small left chest DCD badge; Back = Full framed Cultivar Crest + Banner */}
      {side === 'front' ? (
        <div className="absolute top-[29%] left-[57%] z-20 flex flex-col items-center w-[19%] pointer-events-none">
          <span
            className="font-stencil text-[9px] leading-none tracking-[0.06em]"
            style={{ color: accentHex }}
          >
            DCD
          </span>
          <img
            src={artworkUrl}
            alt={cultivarTitle}
            className="w-6 h-6 object-contain rounded-sm mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
          />
          <span
            className="font-mono text-[5.5px] leading-tight uppercase truncate max-w-[48px] mt-0.5"
            style={{ color: textInk }}
          >
            {cultivarTitle}
          </span>
        </div>
      ) : (
        <div className="absolute top-[25%] left-1/2 -translate-x-1/2 z-20 w-[44%] flex flex-col items-center text-center pointer-events-none">
          <div
            className="font-stencil text-[10px] sm:text-[11px] tracking-[0.06em] uppercase leading-none mb-1"
            style={{ color: textInk }}
          >
            DILLOCROCODILLO
          </div>
          <div
            className="w-full aspect-square rounded-lg p-1 border-2 flex items-center justify-center shadow-inner"
            style={{
              borderColor: accentHex,
              backgroundColor: color.isLight ? 'rgba(255,255,255,0.65)' : 'rgba(11,10,7,0.72)',
            }}
          >
            <img src={artworkUrl} alt={cultivarTitle} className="w-full h-full object-contain rounded" />
          </div>
          <div
            className="mt-1 px-2 py-0.5 rounded-sm border font-mono text-[6.5px] font-bold uppercase tracking-wider truncate max-w-full shadow"
            style={{
              backgroundColor: '#E8DEC3',
              borderColor: '#8B7034',
              color: '#1D180E',
            }}
          >
            {cultivarTitle}
          </div>
          <span className="font-mono text-[5.5px] uppercase mt-0.5" style={{ color: textInk }}>
            EST. 2026
          </span>
        </div>
      )}
    </div>
  );
};

export const CatalogAgentCannabisWear: React.FC<CatalogAgentCannabisWearProps> = ({
  brandSpec,
  reptiles = [],
  fulfillmentConnectors = [],
  activeStudioGraphicUrl,
  onCreateProductFromStudio,
  onSaveNfcTagDesign,
  onDispatchFulfillmentOrder,
  onSendGraphicToEditor,
  pushToast,
}) => {
  const [graphicsSeries, setGraphicsSeries] = useState<UploadedSeriesGraphic[]>(SAMPLE_CULTIVAR_SERIES);
  const [selectedCats, setSelectedCats] = useState<CoreCatalogCategory[]>(['koszulki', 'bluzy', 'czapki']);
  const [effectPreset, setEffectPreset] = useState<CannabisWearEffect>('cultivar_rack');
  const [collectionColor, setCollectionColor] = useState<GarmentColorOption>(CANNABIS_COLORWAYS[0]);
  const [hoodieCut, setHoodieCut] = useState<'Z kapturem (Hoodie)' | 'Bez kaptura (Crewneck)'>('Z kapturem (Hoodie)');
  const [collectionTitle, setCollectionTitle] = useState<string>('DILLOCROCODILLO • STREET TACTICAL SYSTEM • CULTIVAR SERIES');
  const [documentBrief, setDocumentBrief] = useState<string>('');
  const [generateAiPhotos, setGenerateAiPhotos] = useState<boolean>(false);

  const [uploadingBatch, setUploadingBatch] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [runningAgent, setRunningAgent] = useState<boolean>(false);
  const [publishingAll, setPublishingAll] = useState<boolean>(false);
  const [dispatchingOrder, setDispatchingOrder] = useState<boolean>(false);

  const [generatedSeries, setGeneratedSeries] = useState<GeneratedCollectionSeriesItem[]>([]);
  const [generatedProducts, setGeneratedProducts] = useState<GeneratedCollectionProduct[]>([]);
  const [publishedBatchCount, setPublishedBatchCount] = useState<number>(0);

  // Batch upload graphic files from disk
  const handleBatchUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/')).slice(0, 12);
    if (files.length === 0) {
      pushToast('Brak obrazów', 'Wybierz pliki graficzne PNG, JPG lub WebP.', 'warning');
      return;
    }

    setUploadingBatch(true);
    try {
      const uploaded: UploadedSeriesGraphic[] = [];
      for (const file of files) {
        const res = await uploadLocalGraphicToServer(file, 'cannabis-series');
        const safeUrl = res.serverUrl.startsWith('/') ? res.serverUrl : res.dataUrl;
        const cleanLabel = file.name
          .replace(/\.[a-z0-9]+$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .toUpperCase()
          .slice(0, 32);
        uploaded.push({
          id: `gfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          customLabel: cleanLabel || `WZÓR ${uploaded.length + 1}`,
          imageUrl: safeUrl,
        });
      }

      setGraphicsSeries((prev) => {
        // Replace default placeholder samples automatically on first real batch upload
        const isOnlySample = prev.every((item) => item.id.startsWith('sample-'));
        return (isOnlySample ? uploaded : [...prev, ...uploaded]).slice(0, 12);
      });
      pushToast(`Wgrano serię ${uploaded.length} grafik`, 'Kliknij „Uruchom Agenta Katalogowego”, aby stworzyć całą kolekcję.', 'success');
    } catch (err) {
      pushToast('Błąd wgrywania serii', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setUploadingBatch(false);
    }
  };

  const toggleCategory = (cat: CoreCatalogCategory) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  // Call backend /api/ai/catalog-agent-generate
  const handleRunCatalogAgent = async () => {
    if (graphicsSeries.length === 0) {
      pushToast('Dodaj grafiki', 'Wgraj serię grafik lub wczytaj serię przykładową.', 'warning');
      return;
    }

    setRunningAgent(true);
    setPublishedBatchCount(0);
    try {
      const res = await fetch('/api/ai/catalog-agent-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          graphics: graphicsSeries,
          categories: selectedCats,
          collectionName: collectionTitle,
          effectPreset,
          colorWayName: collectionColor.name,
          colorWayHex: collectionColor.hex,
          hoodieCut,
          documentBrief,
          generateAiProductPhotos: generateAiPhotos,
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        items?: Array<
          GeneratedCollectionSeriesItem & {
            products: Array<{
              category: CoreCatalogCategory;
              subCategory: string;
              sku: string;
              name: string;
              pricePln: number;
              description: string;
              techniqueNote: string;
              aiRenderUrl: string | null;
            }>;
          }
        >;
        message?: string;
      };

      if (!res.ok || !json.ok || !json.items) {
        throw new Error(json.message || 'Agent Katalogowy nie zwrócił kolekcji.');
      }

      const nextSeries: GeneratedCollectionSeriesItem[] = [];
      const nextProducts: GeneratedCollectionProduct[] = [];

      json.items.forEach((item) => {
        nextSeries.push({
          graphicId: item.graphicId,
          sourceImageUrl: item.sourceImageUrl,
          cultivarTitle: item.cultivarTitle,
          backCrestHeadline: item.backCrestHeadline,
          backBannerYear: item.backBannerYear,
          frontChestBadge: item.frontChestBadge,
          accentHex: item.accentHex,
          moodSummary: item.moodSummary,
        });

        item.products.forEach((p) => {
          nextProducts.push({
            id: `${item.graphicId}-${p.category}`,
            graphicId: item.graphicId,
            sourceImageUrl: item.sourceImageUrl,
            cultivarTitle: item.cultivarTitle,
            accentHex: item.accentHex,
            category: p.category,
            subCategory: p.subCategory,
            sku: p.sku,
            name: p.name,
            pricePln: p.pricePln,
            description: p.description,
            techniqueNote: p.techniqueNote,
            aiRenderUrl: p.aiRenderUrl,
            enabled: true,
          });
        });
      });

      setGeneratedSeries(nextSeries);
      setGeneratedProducts(nextProducts);
      pushToast(
        `Agent utworzył kolekcję (${nextProducts.length} produktów)`,
        `Kategorie: ${selectedCats.map((c) => CATEGORY_LABELS[c]).join(', ')} · Efekt Cannabis Wear gotowy.`,
        'success'
      );
    } catch (err) {
      pushToast(
        'Błąd Agenta Katalogowego',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setRunningAgent(false);
    }
  };

  // Auto-publish all enabled collection items to Marketplace + attach NFC module
  const handlePublishEntireCollection = async () => {
    if (!onCreateProductFromStudio) return;
    const enabledList = generatedProducts.filter((p) => p.enabled);
    if (enabledList.length === 0) {
      pushToast('Zaznacz produkty', 'Włącz co najmniej jeden produkt w kolekcji.', 'warning');
      return;
    }

    setPublishingAll(true);
    try {
      const sewingProvider =
        fulfillmentConnectors.find((c) => c.providerKey === 'api_streetwear_core')?.providerKey ||
        'api_streetwear_core';

      for (const item of enabledList) {
        const chosenImageUrl =
          item.aiRenderUrl && item.aiRenderUrl.startsWith('/')
            ? item.aiRenderUrl
            : item.sourceImageUrl && item.sourceImageUrl.startsWith('/') && item.sourceImageUrl.length <= 290
            ? item.sourceImageUrl
            : ASSETS.tshirt;

        const isCap = item.category === 'czapki';
        const isHoodie = item.category === 'bluzy';

        await onCreateProductFromStudio({
          sku: item.sku.trim().toUpperCase().slice(0, 40),
          name: item.name.trim().slice(0, 140),
          category: item.category,
          subCategory: item.subCategory,
          genderAge: 'unisex',
          collection: 'Cannabis Wear · Cultivar Series',
          dropName: collectionTitle.slice(0, 80),
          pricePln: Math.max(49, Math.round(item.pricePln)),
          stock: 30,
          variants: isCap ? ['One Size (Regulowana)', 'Snapback XL'] : ['S', 'M', 'L', 'XL'],
          imageUrl: chosenImageUrl,
          imageCrop: 'none',
          description: item.description.slice(0, 780),
          presentationCopy: `${item.cultivarTitle} · Kolor: ${collectionColor.name} · ${item.techniqueNote}`.slice(0, 580),
          materials: isHoodie
            ? 'Konopie 55% + Bawełna Heavyweight 520 g/m²'
            : isCap
            ? 'Bawełna Organiczna Twill + Opaska Konopna'
            : 'Konopie 55% + Bawełna Organiczna 45% (280 g/m²)',
          labelMeta: `CULTIVAR SERIES // ${item.cultivarTitle} · NFC NTAG 424 · OFFSET ${brandSpec.logoOffsetFromSeamMm}MM`.slice(0, 155),
          seamSpec: `Ścieg ${brandSpec.stitchSpacingMm} mm · ${item.techniqueNote}`.slice(0, 235),
          ecoCertification: brandSpec.ecoCertification.slice(0, 155),
          memcoinTicker: '$DCD',
          memcoinBonusAmount: Math.max(80, Math.round(item.pricePln * 0.6)),
          patronageSharePct: 12,
          techPack3dSpec: `Cannabis Wear ${item.cultivarTitle} · ${item.subCategory} · ${collectionColor.name}`.slice(0, 580),
          fulfillmentProvider: sewingProvider,
          includesPhygitalNfc: true,
          linkedReptileCode: reptiles[0]?.code || 'DC-NIL-001',
          featured: true,
          isActive: true,
        });
      }

      if (onSaveNfcTagDesign) {
        const labelConn = fulfillmentConnectors.find((c) => c.providerKey === 'api_3d_toys_nfc');
        await onSaveNfcTagDesign(
          {
            id: '',
            designCode: `NFC-CW-${Date.now().toString(36).toUpperCase().slice(-4)}`,
            title: `Metka Cannabis Wear (${enabledList.length} szt. · ${collectionColor.name})`.slice(0, 136),
            chipModel: 'NTAG 424 DNA',
            craftTechnique: 'tkana_metka_konopna',
            partnerFactory: labelConn?.partnerFactory || 'Tactical Trim & NFC Foundry',
            fulfillmentProvider: 'api_3d_toys_nfc',
            ecoMaterialCert: brandSpec.ecoCertification.slice(0, 150),
            seamOffsetMm: brandSpec.logoOffsetFromSeamMm || 18,
            lockedBrandColors: `${collectionColor.hex} / ${brandSpec.accentColorHex}`,
            status: 'draft',
          },
          true
        );
      }

      setPublishedBatchCount(enabledList.length);
      pushToast(
        `Opublikowano całą kolekcję (${enabledList.length} produktów)!`,
        'Wszystkie koszulki, bluzy i czapki z serii Cannabis Wear trafiły do Marketplace z metką NFC.',
        'success'
      );
    } catch (err) {
      pushToast('Błąd publikacji kolekcji', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setPublishingAll(false);
    }
  };

  // Send single consolidated sewing order for the entire Cannabis Wear drop
  const handleSendConsolidatedCollectionToFactory = async () => {
    if (!onDispatchFulfillmentOrder || generatedProducts.length === 0) return;
    const enabled = generatedProducts.filter((p) => p.enabled);
    if (enabled.length === 0) return;

    setDispatchingOrder(true);
    try {
      const sewingConn =
        fulfillmentConnectors.find((c) => c.providerKey === 'api_streetwear_core') || fulfillmentConnectors[0];
      if (!sewingConn) {
        pushToast('Brak konektora szwalni', 'Skonfiguruj szwalnię w ustawieniach API.', 'warning');
        return;
      }
      const summaryNames = enabled.map((p) => `${p.sku} (${p.name})`).join(', ');
      const res = await onDispatchFulfillmentOrder(
        sewingConn,
        `[KOLEKCJA CANNABIS WEAR · ${collectionColor.name}] 1 Zbiorcze Zlecenie (${enabled.length} modeli): ${summaryNames.slice(0, 380)}`
      );
      pushToast(
        'Wysłano całą kolekcję na 1 zlecenie szwalnicze',
        res.batchRef ? `Numer partii: ${res.batchRef}` : res.message,
        'success'
      );
    } finally {
      setDispatchingOrder(false);
    }
  };

  const enabledCount = useMemo(() => generatedProducts.filter((p) => p.enabled).length, [generatedProducts]);

  return (
    <div className="space-y-6 text-xs">
      {/* AGENT HEADER + SERIES UPLOADER + COLLECTION OPTIONS */}
      <div className="bg-[#15120C] border border-[#DFB85B]/45 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#332C1D] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#10B981]">
              Agent Katalogowy AI · Kolekcja Cannabis Wear · Koszulki / Bluzy / Czapki z Daszkiem
            </p>
            <h3 className="font-stencil text-2xl text-[#F5EFE0] uppercase tracking-[0.03em]">
              Generator Całej Kolekcji z Serii Grafik (Cultivar Series)
            </h3>
            <p className="text-[#B4AA8C] max-w-3xl leading-relaxed">
              Wgraj naraz serię grafik (np. 4–12 wzorów odmian lub emblematów). Agent Katalogowy automatycznie ułoży
              je na industrialnej ekspozycji wieszakowej z przodem DCD, pełnym nadrukiem z tyłu, mosiężnymi tabliczkami
              oraz wygeneruje komplet koszulek, bluz i czapek z daszkiem do sklepu i szwalni.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeStudioGraphicUrl && (
              <button
                type="button"
                onClick={() => {
                  setGraphicsSeries((prev) => [
                    ...prev,
                    {
                      id: `studio-${Date.now()}`,
                      fileName: 'edytor_warstw.png',
                      customLabel: `STUDIO DROP ${prev.length + 1}`,
                      imageUrl: activeStudioGraphicUrl,
                    },
                  ]);
                  pushToast('Dodano grafikę z Edytora', 'Grafika dopisana do serii Agenta Katalogowego.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#4D422B] bg-[#0F0D09] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Dodaj wzór z Edytora
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setGraphicsSeries(SAMPLE_CULTIVAR_SERIES);
                pushToast('Wczytano serię startową Cannabis Wear', '4 wzory Cultivar Series gotowe do testu.', 'info');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] bg-[#0F0D09] text-[#B4AA8C] hover:text-[#DFB85B] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Przykładowa seria (4 wzory)
            </button>
          </div>
        </div>

        {/* DROPZONE FOR BATCH GRAPHIC SERIES */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            void handleBatchUpload(e.dataTransfer.files);
          }}
          className={`rounded-xl border border-dashed p-4 space-y-4 transition-colors ${
            dragActive ? 'border-[#10B981] bg-[#0D1A13]' : 'border-[#4D422B] bg-[#0F0D09]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#15120C] border border-[#332C1D] flex items-center justify-center shrink-0">
                <FolderUp className="w-5 h-5 text-[#10B981]" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#F5EFE0]">
                  Seria grafik wsadowych ({graphicsSeries.length} / 12)
                </div>
                <div className="text-[#9A8F73]">
                  Przeciągnij wiele plików PNG / JPG / WebP naraz — nazwy możesz doprecyzować poniżej.
                </div>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10B981] text-[#0B0A07] font-semibold hover:bg-[#34D399] cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-4 h-4" />
              {uploadingBatch ? 'Wgrywanie serii...' : 'Wgraj serię grafik (wiele plików)'}
              <input
                type="file"
                multiple
                accept="image/*"
                disabled={uploadingBatch}
                onChange={(e) => {
                  void handleBatchUpload(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          {/* Series Thumbnails + Editable Titles */}
          {graphicsSeries.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-2">
              {graphicsSeries.map((g, idx) => (
                <div key={g.id} className="rounded-lg border border-[#332C1D] bg-[#15120C] p-2 space-y-1.5 relative group">
                  <button
                    type="button"
                    title="Usuń z serii"
                    onClick={() => setGraphicsSeries((prev) => prev.filter((item) => item.id !== g.id))}
                    className="absolute top-1.5 right-1.5 p-1 rounded bg-black/80 text-rose-400 opacity-80 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <div className="aspect-square rounded bg-[#0B0A07] overflow-hidden flex items-center justify-center">
                    <img src={g.imageUrl} alt={g.customLabel} className="w-full h-full object-contain p-1" />
                  </div>
                  <input
                    value={g.customLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGraphicsSeries((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, customLabel: val } : item))
                      );
                    }}
                    placeholder={`Odmiana #${idx + 1}`}
                    className="w-full px-2 py-1 rounded bg-[#0B0A07] border border-[#332C1D] font-mono text-[10px] text-[#DFB85B] uppercase"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* COLLECTION OPTIONS: CATEGORIES (TSHIRT / HOODIE / CAP) + EFFECT STYLE + COLORWAY */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Categories & Hoodie Cut */}
          <div className="lg:col-span-4 p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#DFB85B]">
              1. Zakres kolekcji (wybrane kategorie):
            </div>
            <div className="space-y-2">
              {(
                [
                  { id: 'koszulki' as CoreCatalogCategory, label: 'Koszulki (T-shirty)', note: 'Przód DCD + duży tył · 200 PLN' },
                  { id: 'bluzy' as CoreCatalogCategory, label: 'Bluzy Heavyweight 520g', note: 'Przód DCD + tył + NFC · od 320 PLN' },
                  { id: 'czapki' as CoreCatalogCategory, label: 'Czapki z Daszkiem (Haft 3D)', note: 'Haft przód + tył 2026 · 200 PLN' },
                ] as const
              ).map((c) => {
                const checked = selectedCats.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      checked ? 'bg-[#19160E] border-[#10B981]' : 'bg-[#15120C] border-[#332C1D]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(c.id)}
                      className="mt-0.5 accent-[#10B981]"
                    />
                    <div>
                      <div className="font-semibold text-[#F5EFE0]">{c.label}</div>
                      <div className="text-[10px] text-[#9A8F73]">{c.note}</div>
                    </div>
                  </label>
                );
              })}
            </div>

            {selectedCats.includes('bluzy') && (
              <div className="pt-1 space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Krój bluz w kolekcji:</label>
                <select
                  value={hoodieCut}
                  onChange={(e) => setHoodieCut(e.target.value as typeof hoodieCut)}
                  className="w-full px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                >
                  <option value="Z kapturem (Hoodie)">Z kapturem (Hoodie · 380 PLN)</option>
                  <option value="Bez kaptura (Crewneck)">Bez kaptura (Crewneck · 320 PLN)</option>
                </select>
              </div>
            )}
          </div>

          {/* Cannabis Wear Visual Effect & Colorway */}
          <div className="lg:col-span-4 p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#DFB85B]">
              2. Efekt zgrany kolekcji Cannabis Wear:
            </div>
            <div className="space-y-1.5">
              {(
                [
                  {
                    id: 'cultivar_rack' as CannabisWearEffect,
                    title: 'Cultivar Series · Wieszak Betonowy (1:1)',
                    desc: 'Ekspozycja na rurze i drewnianych wieszakach + mosiężne tabliczki',
                  },
                  {
                    id: 'herb_grid' as CannabisWearEffect,
                    title: 'The Herb Collection · Katalog Siatka',
                    desc: 'Kolekcjonerska siatka odmian z podpisami i herbami',
                  },
                  {
                    id: 'tactical_capsule' as CannabisWearEffect,
                    title: 'Street Tactical Capsule (Zestawy 3-w-1)',
                    desc: 'Sparowane zestawy Koszulka + Bluza + Czapka pod każdy wzór',
                  },
                ] as const
              ).map((eff) => (
                <button
                  key={eff.id}
                  type="button"
                  onClick={() => setEffectPreset(eff.id)}
                  className={`w-full p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    effectPreset === eff.id
                      ? 'bg-[#1C180E] border-[#DFB85B]'
                      : 'bg-[#15120C] border-[#332C1D] hover:border-[#4D422B]'
                  }`}
                >
                  <div className="font-semibold text-[#F5EFE0]">{eff.title}</div>
                  <div className="text-[10px] text-[#9A8F73]">{eff.desc}</div>
                </button>
              ))}
            </div>

            <div className="pt-1 space-y-1.5">
              <div className="text-[11px] text-[#B4AA8C]">Kolor bazowy całej serii:</div>
              <div className="flex flex-wrap items-center gap-2">
                {CANNABIS_COLORWAYS.map((cw) => (
                  <button
                    key={cw.name}
                    type="button"
                    title={cw.name}
                    onClick={() => setCollectionColor(cw)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] cursor-pointer ${
                      collectionColor.hex === cw.hex
                        ? 'border-[#DFB85B] bg-[#19160E] text-[#F5EFE0]'
                        : 'border-[#332C1D] bg-[#15120C] text-[#9A8F73]'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full border border-white/25" style={{ backgroundColor: cw.hex }} />
                    {cw.name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Series Name + Notes + Launch Button */}
          <div className="lg:col-span-4 p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#DFB85B]">
                3. Opis serii i uruchomienie Agenta:
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Tytuł kolekcji / nagłówek katalogu</label>
                <input
                  value={collectionTitle}
                  onChange={(e) => setCollectionTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">
                  Dodatkowe wytyczne (np. wklej opis z dokumentu / detale haftu)
                </label>
                <textarea
                  rows={2}
                  value={documentBrief}
                  onChange={(e) => setDocumentBrief(e.target.value)}
                  placeholder="Np. Z przodu małe DCD na piersi, z tyłu pełny herb Cultivar Series na białej i czarnej bazie..."
                  className="w-full px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-[#D6CAA8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={generateAiPhotos}
                  onChange={(e) => setGenerateAiPhotos(e.target.checked)}
                  className="accent-[#DFB85B]"
                />
                <span>Dopal renderowanie zdjęć produktów przez Gemini Image AI</span>
              </label>
            </div>

            <button
              type="button"
              disabled={runningAgent || graphicsSeries.length === 0}
              onClick={() => void handleRunCatalogAgent()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
              {runningAgent
                ? 'Agent buduje kolekcję Cannabis Wear...'
                : `Stwórz Całą Kolekcję (${graphicsSeries.length * selectedCats.length} produktów)`}
            </button>
          </div>
        </div>
      </div>

      {/* GENERATED COLLECTION OUTPUT: INDUSTRIAL HANGING RACK + CATEGORY CAPSULES + BULK PUBLISH */}
      {generatedSeries.length > 0 && (
        <div className="space-y-6">
          {/* VISUAL SHOWCASE BOARD — CULTIVAR HANGING RACK / HERB COLLECTION */}
          <div className="relative rounded-2xl border border-[#44413B] bg-[#55524C] overflow-hidden shadow-[0_24px_50px_rgba(0,0,0,0.65)]">
            {/* Textured Concrete Wall Shading */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 25%, rgba(255,255,255,0.09) 0%, rgba(45,43,39,0.55) 68%, rgba(22,21,19,0.92) 100%)',
              }}
            />

            <div className="relative z-10 p-5 sm:p-7 space-y-6">
              {/* Top Industrial Metal Hanging Pipe Bar (for Rack / Capsule mode) */}
              {effectPreset !== 'herb_grid' && (selectedCats.includes('koszulki') || selectedCats.includes('bluzy')) && (
                <div className="relative flex items-center justify-between px-3 py-1">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#52565E] to-[#1D1F22] border border-white/25 shadow-md z-10" />
                  <div className="flex-1 h-2.5 mx-[-6px] bg-gradient-to-b from-[#666B74] via-[#2B2E33] to-[#111214] shadow-[0_6px_12px_rgba(0,0,0,0.7)]" />
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#52565E] to-[#1D1F22] border border-white/25 shadow-md z-10" />
                </div>
              )}

              {/* HANGING RACK / HERB COLLECTION GRID FOR APPAREL (KOSZULKI / BLUZY) */}
              {(selectedCats.includes('koszulki') || selectedCats.includes('bluzy')) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
                  {generatedSeries.map((seriesItem) => {
                    const apparelCat: CoreCatalogCategory = selectedCats.includes('koszulki') ? 'koszulki' : 'bluzy';
                    const matchedApparel = generatedProducts.find(
                      (p) => p.graphicId === seriesItem.graphicId && p.category === apparelCat
                    );
                    const subCut = matchedApparel?.subCategory || hoodieCut;

                    return (
                      <div key={seriesItem.graphicId} className="flex flex-col items-center space-y-3">
                        {matchedApparel?.aiRenderUrl ? (
                          <div className="w-full rounded-xl overflow-hidden border border-white/15 bg-[#121211] shadow-xl">
                            <img
                              src={matchedApparel.aiRenderUrl}
                              alt={seriesItem.cultivarTitle}
                              className="w-full aspect-square object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-full space-y-[-46px]">
                            {/* Front row hanging slightly higher (small DCD left-chest badge) */}
                            <div className="w-[82%] mx-auto opacity-95">
                              <GarmentStudioCardVisual
                                category={apparelCat}
                                side="front"
                                color={collectionColor}
                                subCategory={subCut}
                                artworkUrl={seriesItem.sourceImageUrl}
                                cultivarTitle={seriesItem.cultivarTitle}
                                accentHex={seriesItem.accentHex}
                                onHanger={effectPreset !== 'herb_grid'}
                              />
                            </div>
                            {/* Back row hero showcase (full Cultivar crest + ribbon banner) */}
                            <div className="w-[96%] mx-auto relative z-20">
                              <GarmentStudioCardVisual
                                category={apparelCat}
                                side="back"
                                color={collectionColor}
                                subCategory={subCut}
                                artworkUrl={seriesItem.sourceImageUrl}
                                cultivarTitle={seriesItem.cultivarTitle}
                                accentHex={seriesItem.accentHex}
                                onHanger={false}
                              />
                            </div>
                          </div>
                        )}

                        {/* Brass Nameplate Plaque underneath */}
                        <div className="px-5 py-1.5 rounded-sm bg-gradient-to-b from-[#A88649] via-[#7A5D28] to-[#523D18] border border-[#E4CA86]/50 shadow-[0_6px_14px_rgba(0,0,0,0.65)] flex items-center gap-3">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2B200B]" />
                          <span className="font-stencil text-xs tracking-[0.12em] text-[#171106] uppercase">
                            {seriesItem.cultivarTitle}
                          </span>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2B200B]" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* BLUZY CAPSULE + CZAPKI Z DASZKIEM ROW (FRONT & BACK EMBROIDERY) */}
              {(selectedCats.includes('bluzy') || selectedCats.includes('czapki')) && (
                <div className="pt-4 border-t border-white/15 space-y-4">
                  {selectedCats.includes('bluzy') && selectedCats.includes('koszulki') && (
                    <div className="space-y-2.5">
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E4CA86] text-center">
                        LINIA BLUZ HEAVYWEIGHT 520G ({hoodieCut.toUpperCase()}) · PRZÓD &amp; TYŁ
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {generatedSeries.map((seriesItem) => {
                          const hoodieItem = generatedProducts.find(
                            (p) => p.graphicId === seriesItem.graphicId && p.category === 'bluzy'
                          );
                          return (
                            <div
                              key={`hoodie-${seriesItem.graphicId}`}
                              className="rounded-xl bg-[#16181A]/90 border border-white/15 p-3 space-y-2"
                            >
                              {hoodieItem?.aiRenderUrl ? (
                                <img
                                  src={hoodieItem.aiRenderUrl}
                                  alt={seriesItem.cultivarTitle}
                                  className="w-full aspect-square object-cover rounded-lg"
                                />
                              ) : (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <GarmentStudioCardVisual
                                    category="bluzy"
                                    side="front"
                                    color={collectionColor}
                                    subCategory={hoodieCut}
                                    artworkUrl={seriesItem.sourceImageUrl}
                                    cultivarTitle={seriesItem.cultivarTitle}
                                    accentHex={seriesItem.accentHex}
                                  />
                                  <GarmentStudioCardVisual
                                    category="bluzy"
                                    side="back"
                                    color={collectionColor}
                                    subCategory={hoodieCut}
                                    artworkUrl={seriesItem.sourceImageUrl}
                                    cultivarTitle={seriesItem.cultivarTitle}
                                    accentHex={seriesItem.accentHex}
                                  />
                                </div>
                              )}
                              <div className="flex items-center justify-between font-mono text-[10px] text-[#F5EFE0] border-t border-white/10 pt-1.5">
                                <span className="truncate">{seriesItem.cultivarTitle}</span>
                                <span className="text-[#DFB85B] font-bold">{hoodieItem?.pricePln ?? 380} PLN</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedCats.includes('czapki') && (
                    <div className="space-y-2.5">
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E4CA86] text-center">
                        CZAPKI Z DASZKIEM (HAFT WYPUKŁY 3D PRZÓD + „DILLOCROCODILLO 2026” TYŁ)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {generatedSeries.map((seriesItem) => {
                          const capItem = generatedProducts.find(
                            (p) => p.graphicId === seriesItem.graphicId && p.category === 'czapki'
                          );
                          return (
                            <div
                              key={`cap-${seriesItem.graphicId}`}
                              className="rounded-xl bg-[#16181A]/90 border border-white/15 p-3 space-y-2"
                            >
                              {capItem?.aiRenderUrl ? (
                                <img
                                  src={capItem.aiRenderUrl}
                                  alt={seriesItem.cultivarTitle}
                                  className="w-full aspect-square object-cover rounded-lg"
                                />
                              ) : (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <GarmentStudioCardVisual
                                    category="czapki"
                                    side="front"
                                    color={collectionColor}
                                    subCategory="6-Panel Haft 3D"
                                    artworkUrl={seriesItem.sourceImageUrl}
                                    cultivarTitle={seriesItem.cultivarTitle}
                                    accentHex={seriesItem.accentHex}
                                  />
                                  <GarmentStudioCardVisual
                                    category="czapki"
                                    side="back"
                                    color={collectionColor}
                                    subCategory="6-Panel Haft 3D"
                                    artworkUrl={seriesItem.sourceImageUrl}
                                    cultivarTitle={seriesItem.cultivarTitle}
                                    accentHex={seriesItem.accentHex}
                                  />
                                </div>
                              )}
                              <div className="flex items-center justify-between font-mono text-[10px] text-[#F5EFE0] border-t border-white/10 pt-1.5">
                                <span className="truncate">{seriesItem.cultivarTitle}</span>
                                <span className="text-[#DFB85B] font-bold">{capItem?.pricePln ?? 200} PLN</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Brass Collection Title Plaque */}
              <div className="flex justify-center pt-2">
                <div className="px-6 py-2 rounded-sm bg-gradient-to-b from-[#A88649] via-[#7A5D28] to-[#4C3815] border border-[#E4CA86]/60 shadow-[0_8px_18px_rgba(0,0,0,0.75)] flex items-center gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1C1406]" />
                  <span className="font-stencil text-sm tracking-[0.14em] text-[#171106] uppercase">
                    {collectionTitle}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1C1406]" />
                </div>
              </div>
            </div>
          </div>

          {/* EDITABLE PRODUCT LIST + 1-CLICK PUBLISH ALL & CONSOLIDATED FACTORY ORDER */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-4">
              <div>
                <h4 className="text-base font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <Grid className="w-4 h-4 text-[#10B981]" />
                  Gotowe Produkty Kolekcji do Zatwierdzenia ({enabledCount} / {generatedProducts.length})
                </h4>
                <p className="text-[#9A8F73]">
                  Możesz dostosować nazwy, ceny i SKU przed zapisaniem całej kolekcji w Marketplace i wysłaniem do
                  szwalni.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onCreateProductFromStudio && (
                  <button
                    type="button"
                    disabled={publishingAll || enabledCount === 0}
                    onClick={() => void handlePublishEntireCollection()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#10B981] text-[#0B0A07] font-semibold hover:bg-[#34D399] disabled:opacity-45 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {publishingAll
                      ? 'Tworzenie produktów...'
                      : `Stwórz Całą Kolekcję w Sklepie (${enabledCount} produktów)`}
                  </button>
                )}

                {onDispatchFulfillmentOrder && (
                  <button
                    type="button"
                    disabled={dispatchingOrder || enabledCount === 0}
                    onClick={() => void handleSendConsolidatedCollectionToFactory()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    {dispatchingOrder ? 'Wysyłanie...' : 'Wyślij Całą Serię do Szwalni (1 Zlecenie)'}
                  </button>
                )}
              </div>
            </div>

            {publishedBatchCount > 0 && (
              <div className="p-3 rounded-xl bg-[#0D1A13] border border-[#10B981]/50 flex items-center justify-between text-[#10B981]">
                <span className="font-medium flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  Dodano {publishedBatchCount} produktów kolekcji Cannabis Wear do Marketplace oraz podpięto Moduł Metek NFC (NTAG 424 DNA).
                </span>
                <span className="font-mono text-[10px]">GOTOWE DO SPRZEDAŻY</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {generatedProducts.map((prod, idx) => (
                <div
                  key={prod.id}
                  className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                    prod.enabled ? 'bg-[#0F0D09] border-[#332C1D]' : 'bg-[#0B0A07] border-[#252016] opacity-55'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <img
                      src={prod.aiRenderUrl || prod.sourceImageUrl}
                      alt={prod.name}
                      className="w-12 h-12 rounded-lg object-contain bg-[#15120C] border border-[#332C1D] shrink-0 p-1"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-[#10B981] uppercase">
                          {CATEGORY_LABELS[prod.category]} · {prod.subCategory}
                        </span>
                        <input
                          type="checkbox"
                          checked={prod.enabled}
                          onChange={(e) => {
                            const chk = e.target.checked;
                            setGeneratedProducts((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, enabled: chk } : p))
                            );
                          }}
                          className="accent-[#10B981] cursor-pointer"
                        />
                      </div>
                      <input
                        value={prod.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGeneratedProducts((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, name: val } : p))
                          );
                        }}
                        className="w-full px-2 py-1 rounded bg-[#15120C] border border-[#332C1D] text-[11px] font-semibold text-[#F5EFE0]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={prod.sku}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setGeneratedProducts((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, sku: val } : p))
                        );
                      }}
                      className="px-2 py-1 rounded bg-[#15120C] border border-[#332C1D] font-mono text-[10px] text-[#DFB85B]"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={49}
                        max={9999}
                        value={prod.pricePln}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setGeneratedProducts((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, pricePln: val } : p))
                          );
                        }}
                        className="w-full px-2 py-1 rounded bg-[#15120C] border border-[#332C1D] font-mono text-[10px] text-[#F5EFE0]"
                      />
                      <span className="text-[10px] text-[#9A8F73]">PLN</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#9A8F73]">
                    <span className="truncate flex items-center gap-1">
                      <Nfc className="w-3 h-3 text-[#DFB85B] shrink-0" />
                      {prod.techniqueNote}
                    </span>
                    {onSendGraphicToEditor && (
                      <button
                        type="button"
                        onClick={() => onSendGraphicToEditor(prod.sourceImageUrl, prod.category, prod.name)}
                        className="inline-flex items-center gap-1 text-[#DFB85B] hover:underline shrink-0 cursor-pointer"
                      >
                        <Layers className="w-3 h-3" />
                        Edytor 3D
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#252016] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9A8F73]">
              <span className="inline-flex items-center gap-1.5">
                <Factory className="w-3.5 h-3.5 text-[#10B981]" />
                Wszystkie koszulki, bluzy i czapki z daszkiem zostaną spięte na jednym wspólnym zleceniu dla zintegrowanej szwalni.
              </span>
              <span>Eko szycie na zamówienie · bez nadprodukcji</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

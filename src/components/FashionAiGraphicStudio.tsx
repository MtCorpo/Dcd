import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  Factory,
  FileJson,
  FolderUp,
  Grid,
  ImagePlus,
  Layers,
  LayoutGrid,
  MapPin,
  Move,
  Nfc,
  Paintbrush,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scissors,
  Send,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { ASSETS } from '../data/seedData';
import { uploadLocalGraphicToServer } from '../lib/uploadLocalGraphic';
import type {
  BrandProductionSpec,
  FulfillmentConnector,
  FulfillmentProviderId,
  NfcTagDesign,
  Product,
  ProductCategory,
  Reptile,
} from '../types';
import { CATEGORY_LABELS, FULFILLMENT_LABELS } from '../types';
import {
  CollectionPresentationBoard,
  type GarmentColorOption,
  TACTICAL_COLORWAYS,
} from './CollectionPresentationBoard';
import {
  CollectionMiniMockup1to1,
  type MockupZone,
  StudioProduct3DVisualizer,
} from './StudioProduct3DVisualizer';

export type RealProductMockupType = ProductCategory;
export type PreviewModeTab = 'product' | 'project' | 'catalog';

export interface ActiveStudioGraphicMeta {
  imageUrl: string;
  garmentType: RealProductMockupType;
  garmentColorHex: string;
  placementZone: MockupZone;
  printScalePct: number;
  offsetX: number;
  offsetY: number;
  promptUsed: string;
}

interface FashionAiGraphicStudioProps {
  brandSpec: BrandProductionSpec;
  products: Product[];
  reptiles?: Reptile[];
  fulfillmentConnectors?: FulfillmentConnector[];
  nfcTagDesigns?: NfcTagDesign[];
  onSaveGraphicToProduct: (product: Product, newImageUrl: string) => Promise<void>;
  onCreateProductFromStudio?: (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDispatchFulfillmentOrder?: (
    conn: FulfillmentConnector,
    payloadSummary: string,
    authToken?: string
  ) => Promise<{ ok: boolean; batchRef?: string; blockchainHash?: string; mode?: string; message: string }>;
  onSaveNfcTagDesign?: (
    design: Omit<NfcTagDesign, 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<NfcTagDesign>;
  onGraphicReadyForAssembly?: (meta: ActiveStudioGraphicMeta) => void;
  externalSeedGraphic?: { url: string; category?: ProductCategory; title?: string; nonce: number } | null;
  pushToast: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

interface StrokePath {
  tool: 'brush' | 'eraser';
  color: string;
  size: number;
  points: Array<{ x: number; y: number }>;
}

interface SpotCorrectionMarker {
  id: number;
  xPct: number;
  yPct: number;
  note: string;
}

interface GeneratedVariantItem {
  label: string;
  stylePreset: string;
  imageUrl: string;
  mode: string;
}

interface DetectedCatalogPlushItem {
  id: string;
  label: string;
  colorway: string;
  characterBio: string;
  croppedUrl: string;
  selected: boolean;
}

interface CategoryMockupSpec {
  id: ProductCategory;
  label: string;
  shortLabel: string;
  sizeCm: string;
  defaultPricePln: number;
  defaultMaterials: string;
  supportsZones: boolean;
  defaultVariants: string[];
  badgeNote: string;
  subModels?: string[];
}

interface SavedStudioProjectFile {
  version: 3;
  savedAt: string;
  productType: ProductCategory;
  subModels: Partial<Record<ProductCategory, string>>;
  garmentColorName: string;
  placementZone: MockupZone;
  mockupPrintScale: number;
  mockupOffsetX: number;
  mockupOffsetY: number;
  activeSrc: string;
  overlaySrc: string;
  overlayScalePct: number;
  overlayOffsetX: number;
  overlayOffsetY: number;
  overlayOpacityPct: number;
  scalePct: number;
  rotationDeg: number;
  offsetX: number;
  offsetY: number;
  opacityPct: number;
  contrastPct: number;
  chromaKeyEnabled: boolean;
  chromaThreshold: number;
  tintMode: 'original' | 'gold' | 'ivory' | 'custom';
  customTintHex: string;
  stampText: string;
  stampPosition: 'bottom' | 'top' | 'none';
  stampColor: string;
  stampFont: 'stencil' | 'mono' | 'sans';
  projectTitle: string;
  projectSku: string;
  projectDropName: string;
  projectPricePln: number;
  projectReptileCode: string;
  prompt: string;
}

const GARMENT_COLORS: GarmentColorOption[] = TACTICAL_COLORWAYS;

export const MARKETPLACE_GENERATOR_CATEGORIES: CategoryMockupSpec[] = [
  {
    id: 'koszulki',
    label: CATEGORY_LABELS.koszulki,
    shortLabel: 'T-shirty',
    sizeCm: '26 × 30 cm · Dzianina 280g',
    defaultPricePln: 200,
    defaultMaterials: 'Konopie 55% + Bawełna Organiczna 45% (280 g/m²)',
    supportsZones: true,
    defaultVariants: ['S', 'M', 'L', 'XL'],
    badgeNote: 'Sitodruk wodny / Druk DTF + metka konopna',
    subModels: ['Oversize Boxy', 'Regular Tactical', 'Longsleeve'],
  },
  {
    id: 'bluzy',
    label: CATEGORY_LABELS.bluzy,
    shortLabel: 'Bluzy',
    sizeCm: '28 × 32 cm · Heavyweight 520g',
    defaultPricePln: 380,
    defaultMaterials: 'Konopie 55% + Bawełna Heavyweight 520 g/m²',
    supportsZones: true,
    defaultVariants: ['S', 'M', 'L', 'XL'],
    badgeNote: 'Haft 3D + sitodruk + kieszeń NFC w rękawie',
    subModels: ['Z kapturem (Hoodie)', 'Bez kaptura (Crewneck)', 'Rozpinana (Zip)'],
  },
  {
    id: 'kurtki',
    label: CATEGORY_LABELS.kurtki,
    shortLabel: 'Kurtki',
    sizeCm: 'Kurtka Ripstop / Bomber / Przejściowa',
    defaultPricePln: 480,
    defaultMaterials: 'Ripstop Konopny + Bawełna Woskowana 320 g/m²',
    supportsZones: true,
    defaultVariants: ['S', 'M', 'L', 'XL'],
    badgeNote: 'Zamek sztormowy + naszywka piersiowa i kieszeń NFC',
    subModels: ['Wiatrówka', 'Bomberka', 'Kurtka przejściowa'],
  },
  {
    id: 'spodnie',
    label: CATEGORY_LABELS.spodnie,
    shortLabel: 'Spodnie',
    sizeCm: 'Cargo / Dres / Jeans / Inne',
    defaultPricePln: 349,
    defaultMaterials: 'Twill Konopny 340 g/m² + Wzmocnienia Ripstop',
    supportsZones: false,
    defaultVariants: ['S', 'M', 'L', 'XL'],
    badgeNote: 'Haft na kieszeni udowej + wszywka NFC w pasie',
    subModels: ['Cargo', 'Dresowe', 'Jeans', 'Inne (Chino / Tactical)'],
  },
  {
    id: 'czapki',
    label: CATEGORY_LABELS.czapki,
    shortLabel: 'Czapki',
    sizeCm: '6-Panel / Snapback · Haft Wypukły 3D',
    defaultPricePln: 200,
    defaultMaterials: 'Bawełna Organiczna Twill + Opaska Konopna',
    supportsZones: false,
    defaultVariants: ['One Size (Regulowana)', 'Snapback XL'],
    badgeNote: 'Haft płaski i wypukły 3D z przodu + tag NFC',
    subModels: ['6-Panel Classic', 'Snapback', 'Beanie'],
  },
  {
    id: 'maskotki',
    label: CATEGORY_LABELS.maskotki,
    shortLabel: 'Maskotki',
    sizeCm: '30 / 40 / 200 cm · Sztruks',
    defaultPricePln: 200,
    defaultMaterials: 'Sztruks Konopny + Wypełnienie z Recyklingu',
    supportsZones: false,
    defaultVariants: ['30 cm', '40 cm', '200 cm Kolekcjonerska'],
    badgeNote: 'Haftowany emblemat + wszywka NFC w łapce',
    subModels: ['30 cm Standard', '40 cm Collector', '200 cm Mega Edition'],
  },
  {
    id: 'figurki_3d',
    label: CATEGORY_LABELS.figurki_3d,
    shortLabel: 'Figurki 3D',
    sizeCm: '18 cm · Bio-żywica / Metal',
    defaultPricePln: 290,
    defaultMaterials: 'Bio-żywica kolekcjonerska + baza CNC NFC',
    supportsZones: false,
    defaultVariants: ['Edycja Mat Obsidian', 'Edycja Obsidian Gold'],
    badgeNote: 'Autorski projekt 3D AI ze wzoru + chip NFC w bazie',
    subModels: ['Figurka 3D Real Sculpt', 'Obsidian Gold Collector', 'Diorama z NFC'],
  },
  {
    id: 'militaria',
    label: CATEGORY_LABELS.militaria,
    shortLabel: 'Militaria',
    sizeCm: 'Kompas / Multitool / Latarka',
    defaultPricePln: 189,
    defaultMaterials: 'Aluminium 6061 anodowane + Paracord 550',
    supportsZones: false,
    defaultVariants: ['Zestaw Survival', 'Edycja Taktyczna'],
    badgeNote: 'Grawer laserowy CNC + chip NFC w etui',
  },
  {
    id: 'farby_spraye',
    label: CATEGORY_LABELS.farby_spraye,
    shortLabel: 'Farby & Spraye',
    sizeCm: '400 ml + Markery Street Art',
    defaultPricePln: 69,
    defaultMaterials: 'Pigment niskorozpuszczalnikowy Low-VOC EU',
    supportsZones: false,
    defaultVariants: ['400 ml + 3 Markery', 'Zestaw 2×400 ml'],
    badgeNote: 'Owijka puszki z indywidualnym nadrukiem',
  },
  {
    id: 'akcesoria',
    label: CATEGORY_LABELS.akcesoria,
    shortLabel: 'Akcesoria',
    sizeCm: 'Torba Crossbody / Okulary / Łańcuch',
    defaultPricePln: 169,
    defaultMaterials: 'Cordura 1000D Eco-Recycled + Stal nierdzewna',
    supportsZones: false,
    defaultVariants: ['Obsidian Black', 'Olive Tactical'],
    badgeNote: 'Panel Velcro / naszywka + łańcuch DCD',
  },
  {
    id: 'akcesoria_palacze',
    label: CATEGORY_LABELS.akcesoria_palacze,
    shortLabel: 'Dla Palaczy (18+)',
    sizeCm: 'Zapalniczka / Tacka / Słoik UV',
    defaultPricePln: 159,
    defaultMaterials: 'Stal szczotkowana + Szkło UV + Anodowane CNC',
    supportsZones: false,
    defaultVariants: ['Zestaw Collector 18+', 'Tacka + Zapalniczka'],
    badgeNote: 'Weryfikacja 18+ + grawer laserowy na tacce',
  },
  {
    id: 'upominki',
    label: CATEGORY_LABELS.upominki,
    shortLabel: 'Upominki',
    sizeCm: 'Karabińczyk / Piny / Piersiówka',
    defaultPricePln: 119,
    defaultMaterials: 'Stal 304 matowa + Emalia jubilerska',
    supportsZones: false,
    defaultVariants: ['Pack Collector', 'Edycja Prezentowa NFC'],
    badgeNote: 'Pudełko prezentowe + grawer na piersiówce',
  },
  {
    id: 'phygital',
    label: CATEGORY_LABELS.phygital,
    shortLabel: 'Karty NFC',
    sizeCm: '85.6 × 54 mm · NTAG 424 DNA',
    defaultPricePln: 89,
    defaultMaterials: 'Anodowane aluminium / Eko-konopie + chip NTAG 424',
    supportsZones: false,
    defaultVariants: ['Standard NFC', 'Metal VIP / Założycielska'],
    badgeNote: 'Kryptograficzny paszport produktu DPP',
  },
];

const DEFAULT_SUBMODELS: Partial<Record<ProductCategory, string>> = {
  koszulki: 'Oversize Boxy',
  bluzy: 'Z kapturem (Hoodie)',
  kurtki: 'Bomberka',
  spodnie: 'Cargo',
  czapki: '6-Panel Classic',
  maskotki: '30 cm Standard',
  figurki_3d: 'Figurka 3D Real Sculpt',
};

const STYLE_PRESETS = [
  { id: 'tactical_stencil', label: 'Tactical Stencil' },
  { id: 'embroidery_patch', label: 'Haft 3D / Naszywka' },
  { id: 'hemp_minimal', label: 'Konopny Minimal' },
  { id: 'cyber_croc', label: 'Anatomia Crocodilia' },
] as const;

const PROMPT_INSPIRATIONS = [
  'Krokodyl nilowy w stylu wojskowej naszywki DCD, ostre linie, złoto i piasek',
  'Rozpoznaj wzór ze zdjęcia koszulki i zaprojektuj rzeźbioną figurkę 3D + nadruk',
  'Kolekcja pluszowych misiów DCD 30 / 40 / 200 cm w sztruksie konopnym z metką NFC',
  'Spójna linia streetwear: bluza bez kaptura, spodnie cargo i bomberka z haftem 3D',
];

const CANVAS_SIZE = 480;

// Map each category to its preferred fulfillment provider (grouping core garments onto one single sewing factory!)
function getConsolidatedProviderForCategory(
  cat: ProductCategory,
  connectors: FulfillmentConnector[]
): FulfillmentProviderId {
  // Core apparel (koszulki, bluzy, kurtki, spodnie, czapki, streetwear) is sewn in ONE single consolidated sewing house
  if (
    cat === 'koszulki' ||
    cat === 'bluzy' ||
    cat === 'kurtki' ||
    cat === 'spodnie' ||
    cat === 'czapki' ||
    cat === 'streetwear'
  ) {
    const connectedSewing = connectors.find(
      (c) =>
        (c.providerKey === 'api_streetwear_core' || c.providerKey === 'api_sewing_pod') &&
        c.status === 'connected'
    );
    if (connectedSewing) return connectedSewing.providerKey;
    return 'api_streetwear_core';
  }
  if (cat === 'maskotki') return 'api_sewing_pod';
  if (cat === 'figurki_3d' || cat === 'phygital') return 'api_3d_toys_nfc';
  if (cat === 'militaria') return 'api_militaria_survival';
  if (cat === 'farby_spraye') return 'api_paints_sprays';
  if (cat === 'akcesoria_palacze') return 'api_smoker_accessories';
  return 'api_streetwear_accessories';
}

export const FashionAiGraphicStudio: React.FC<FashionAiGraphicStudioProps> = ({
  brandSpec,
  products,
  reptiles = [],
  fulfillmentConnectors = [],
  nfcTagDesigns = [],
  onSaveGraphicToProduct,
  onCreateProductFromStudio,
  onDispatchFulfillmentOrder,
  onSaveNfcTagDesign,
  onGraphicReadyForAssembly,
  externalSeedGraphic,
  pushToast,
}) => {
  // 1. AI Generation & Pattern Recognition State
  const [genMode, setGenMode] = useState<'image_and_text' | 'text_to_graphic'>('image_and_text');
  const [prompt, setPrompt] = useState(
    'Rozpoznaj wzór ze zdjęcia lub zaprojektuj taktyczny emblemat DCD do nadruku, figurki 3D i kolekcji szwalniczej'
  );
  const [stylePreset, setStylePreset] = useState<string>('tactical_stencil');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:3' | '3:4'>('1:1');
  const [variantsCount, setVariantsCount] = useState<1 | 2 | 3>(3);
  const [generatedVariants, setGeneratedVariants] = useState<GeneratedVariantItem[]>([]);
  const [refImageSrc, setRefImageSrc] = useState<string>(ASSETS.brandLogo);
  const [generatingAi, setGeneratingAi] = useState(false);

  // Visual recognition & realistic AI render state
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [recognizedMotifNote, setRecognizedMotifNote] = useState<string>('');
  const [figurine3dConcept, setFigurine3dConcept] = useState<string>('');
  const [realisticRendersByCat, setRealisticRendersByCat] = useState<Partial<Record<ProductCategory, string>>>({});
  const [renderingRealisticCat, setRenderingRealisticCat] = useState<boolean>(false);

  // Multi-Bear Plush Catalog Sheet Extractor (5-7 bears -> 30 / 40 / 200 cm)
  const [plushCatalogSheetSrc, setPlushCatalogSheetSrc] = useState<string>('');
  const [detectingBears, setDetectingBears] = useState<boolean>(false);
  const [detectedBears, setDetectedBears] = useState<DetectedCatalogPlushItem[]>([]);
  const [activeStandalonePlushUrl, setActiveStandalonePlushUrl] = useState<string>('');
  const [plushSizesEnabled, setPlushSizesEnabled] = useState<{ cm30: boolean; cm40: boolean; cm200: boolean }>({
    cm30: true,
    cm40: true,
    cm200: true,
  });
  const [plushPrices, setPlushPrices] = useState<{ cm30: number; cm40: number; cm200: number }>({
    cm30: 200,
    cm40: 300,
    cm200: 1200,
  });

  // Active graphic source & history
  const [activeSrc, setActiveSrc] = useState<string>(ASSETS.brandLogo);
  const [exportedServerUrl, setExportedServerUrl] = useState<string>(ASSETS.brandLogo);
  const [graphicHistory, setGraphicHistory] = useState<Array<{ label: string; url: string }>>([
    { label: 'Logo DCD', url: ASSETS.brandLogo },
    { label: 'Emblemat Croc', url: ASSETS.heroCroc },
    { label: 'Pluszak Baza', url: ASSETS.plushSheet1 },
    { label: 'Plansza Kolekcji', url: ASSETS.marketplaceCatalogFlatlay },
  ]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [dragOverUpload, setDragOverUpload] = useState(false);

  // 2. Canvas Layer 1 (Base Artwork) transforms & filters
  const [scalePct, setScalePct] = useState<number>(88);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [opacityPct, setOpacityPct] = useState<number>(100);
  const [contrastPct, setContrastPct] = useState<number>(108);
  const [chromaKeyEnabled, setChromaKeyEnabled] = useState<boolean>(false);
  const [chromaThreshold, setChromaThreshold] = useState<number>(38);
  const [tintMode, setTintMode] = useState<'original' | 'gold' | 'ivory' | 'custom'>('original');
  const [customTintHex, setCustomTintHex] = useState<string>(brandSpec.accentColorHex || '#DFB85B');

  // Layer 2 (Secondary Badge / Overlay Layer from disk)
  const [overlaySrc, setOverlaySrc] = useState<string>('');
  const [overlayImg, setOverlayImg] = useState<HTMLImageElement | null>(null);
  const [overlayScalePct, setOverlayScalePct] = useState<number>(36);
  const [overlayOffsetX, setOverlayOffsetX] = useState<number>(110);
  const [overlayOffsetY, setOverlayOffsetY] = useState<number>(-110);
  const [overlayOpacityPct, setOverlayOpacityPct] = useState<number>(95);

  // Layer 3 (Text Stamp)
  const [stampText, setStampText] = useState<string>('DCD // DELTA 01');
  const [stampPosition, setStampPosition] = useState<'bottom' | 'top' | 'none'>('none');
  const [stampColor, setStampColor] = useState<string>('#E4CA86');
  const [stampFont, setStampFont] = useState<'stencil' | 'mono' | 'sans'>('stencil');

  // Editor tools: Move | Point-Based Spot Pin Corrections | Brush | Eraser
  const [editorTool, setEditorTool] = useState<'move' | 'spot_pin' | 'brush' | 'eraser'>('spot_pin');
  const [spotMarkers, setSpotMarkers] = useState<SpotCorrectionMarker[]>([]);
  const [spotEditGlobalPrompt, setSpotEditGlobalPrompt] = useState<string>(
    'Usuń tło i oczyść motyw do wyraźnego nadruku / rzeźby 3D w stylu DCD'
  );
  const [applyingSpotEdit, setApplyingSpotEdit] = useState<boolean>(false);
  const [brushColor, setBrushColor] = useState<string>('#DFB85B');
  const [brushSize, setBrushSize] = useState<number>(10);
  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const activeStrokeRef = useRef<StrokePath | null>(null);
  const [isPointerDrawing, setIsPointerDrawing] = useState(false);

  // Loaded image elements + composed live preview DataURL
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [composedPreviewUrl, setComposedPreviewUrl] = useState<string>(ASSETS.brandLogo);
  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 3. Real Product 360° / 3D, Sub-Model Selectors & 13-Category Wall
  const [productType, setProductType] = useState<RealProductMockupType>('bluzy');
  const [subModels, setSubModels] = useState<Partial<Record<ProductCategory, string>>>(DEFAULT_SUBMODELS);
  const [previewMode, setPreviewMode] = useState<PreviewModeTab>('product');
  const [garmentColor, setGarmentColor] = useState(GARMENT_COLORS[0]);
  const [placementZone, setPlacementZone] = useState<MockupZone>('front_chest');
  const [mockupPrintScale, setMockupPrintScale] = useState<number>(100);
  const [mockupOffsetX, setMockupOffsetX] = useState<number>(0);
  const [mockupOffsetY, setMockupOffsetY] = useState<number>(0);
  const [showTechnicalGuides, setShowTechnicalGuides] = useState<boolean>(true);
  const [isDraggingOnProduct, setIsDraggingOnProduct] = useState<boolean>(false);
  const productDragOriginRef = useRef<{ clientX: number; clientY: number; startX: number; startY: number } | null>(
    null
  );

  const activeCategoryMeta =
    MARKETPLACE_GENERATOR_CATEGORIES.find((c) => c.id === productType) || MARKETPLACE_GENERATOR_CATEGORIES[1];
  const activeSubModel = subModels[productType] || activeCategoryMeta.subModels?.[0] || '';

  const [projectTitle, setProjectTitle] = useState<string>(`DCD Delta · ${activeCategoryMeta.shortLabel}`);
  const [projectDropName, setProjectDropName] = useState<string>('Drop 03 · Delta Tactical');
  const [projectPricePln, setProjectPricePln] = useState<number>(activeCategoryMeta.defaultPricePln);
  const [projectSku, setProjectSku] = useState<string>(`DC-${productType.slice(0, 3).toUpperCase()}-301`);
  const [projectReptileCode, setProjectReptileCode] = useState<string>(reptiles[0]?.code || 'DC-NIL-001');
  const [projectIncludesNfc, setProjectIncludesNfc] = useState<boolean>(true);
  const [projectActiveInShop, setProjectActiveInShop] = useState<boolean>(true);
  const [creatingProduct, setCreatingProduct] = useState<boolean>(false);

  // 4. Integrated Moduł Metek (Label & NFC Chip Designer)
  const [nfcCode, setNfcCode] = useState<string>(`NFC-DCD-${Math.floor(100 + Math.random() * 899)}`);
  const [nfcLabelText, setNfcLabelText] = useState<string>('PRODUCED IN EUROPE & USA // DCD');
  const [nfcChipModel, setNfcChipModel] = useState<NfcTagDesign['chipModel']>('NTAG 424 DNA');
  const [nfcTechnique, setNfcTechnique] = useState<NfcTagDesign['craftTechnique']>('tkana_metka_konopna');
  const [nfcSeamOffsetMm, setNfcSeamOffsetMm] = useState<number>(brandSpec.logoOffsetFromSeamMm || 18);
  const [autoAttachNfcModule, setAutoAttachNfcModule] = useState<boolean>(true);
  const [savingNfcLabel, setSavingNfcLabel] = useState<boolean>(false);

  // 5. Smart Database Workshop Auto-Consolidation
  const [autoOrderCategories, setAutoOrderCategories] = useState<ProductCategory[]>([
    'koszulki',
    'bluzy',
    'kurtki',
    'spodnie',
    'czapki',
  ]);
  const [dispatchingConsolidated, setDispatchingConsolidated] = useState<boolean>(false);
  const [lastDispatchedBatchSummary, setLastDispatchedBatchSummary] = useState<
    Array<{ providerKey: FulfillmentProviderId; factoryName: string; categories: ProductCategory[]; batchRef: string }>
  >([]);

  const handleSelectCategory = (cat: ProductCategory) => {
    setProductType(cat);
    const spec = MARKETPLACE_GENERATOR_CATEGORIES.find((c) => c.id === cat);
    if (spec) {
      const cutLabel = subModels[cat] || spec.subModels?.[0] || '';
      setProjectTitle(cutLabel ? `DCD Delta · ${spec.shortLabel} (${cutLabel.split('(')[0].trim()})` : `DCD Delta · ${spec.shortLabel}`);
      setProjectPricePln(spec.defaultPricePln);
      setProjectSku(`DC-${cat.slice(0, 3).toUpperCase()}-${Math.floor(200 + Math.random() * 699)}`);
      if (!spec.supportsZones) {
        setPlacementZone('front_chest');
      }
    }
  };

  const handleSelectSubModel = (cat: ProductCategory, modelLabel: string) => {
    setSubModels((prev) => ({ ...prev, [cat]: modelLabel }));
    if (cat === productType) {
      const spec = MARKETPLACE_GENERATOR_CATEGORIES.find((c) => c.id === cat);
      if (spec) {
        setProjectTitle(`DCD Delta · ${spec.shortLabel} (${modelLabel.split('(')[0].trim()})`);
      }
      // Clear cached realistic render for this category when cut changes so user sees fresh cut cues or re-renders
      setRealisticRendersByCat((prev) => {
        const next = { ...prev };
        delete next[cat];
        return next;
      });
    }
  };

  // Save / assign state
  const [savingPng, setSavingPng] = useState(false);
  const [targetAssignProductId, setTargetAssignProductId] = useState<string>(products[0]?.id || '');
  const [assigningToProduct, setAssigningToProduct] = useState(false);

  useEffect(() => {
    if (!targetAssignProductId && products[0]?.id) {
      setTargetAssignProductId(products[0].id);
    }
  }, [products, targetAssignProductId]);

  useEffect(() => {
    if (!projectReptileCode && reptiles[0]?.code) {
      setProjectReptileCode(reptiles[0].code);
    }
  }, [reptiles, projectReptileCode]);

  const appliedSeedNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!externalSeedGraphic || externalSeedGraphic.nonce === appliedSeedNonceRef.current) return;
    appliedSeedNonceRef.current = externalSeedGraphic.nonce;
    setActiveSrc(externalSeedGraphic.url);
    setRefImageSrc(externalSeedGraphic.url);
    if (externalSeedGraphic.url.startsWith('/')) {
      setExportedServerUrl(externalSeedGraphic.url);
    }
    if (externalSeedGraphic.category) {
      setProductType(externalSeedGraphic.category);
    }
    if (externalSeedGraphic.title) {
      setProjectTitle(externalSeedGraphic.title.slice(0, 120));
    }
    setStrokes([]);
    setSpotMarkers([]);
  }, [externalSeedGraphic]);

  // Load Layer 1 image safely
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setLoadedImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setLoadedImg(null);
    };
    img.src = activeSrc;
    return () => {
      cancelled = true;
    };
  }, [activeSrc]);

  // Load Layer 2 overlay image safely
  useEffect(() => {
    if (!overlaySrc) {
      setOverlayImg(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setOverlayImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setOverlayImg(null);
    };
    img.src = overlaySrc;
    return () => {
      cancelled = true;
    };
  }, [overlaySrc]);

  // Multi-layer Canvas composition
  const renderComposite = useCallback(() => {
    const canvas = editorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    if (loadedImg) {
      const temp = document.createElement('canvas');
      temp.width = CANVAS_SIZE;
      temp.height = CANVAS_SIZE;
      const tctx = temp.getContext('2d');
      if (tctx) {
        tctx.save();
        tctx.globalAlpha = opacityPct / 100;
        tctx.filter = `contrast(${contrastPct}%)`;
        tctx.translate(CANVAS_SIZE / 2 + offsetX, CANVAS_SIZE / 2 + offsetY);
        tctx.rotate((rotationDeg * Math.PI) / 180);
        const scaleFactor = scalePct / 100;
        const aspect = loadedImg.naturalWidth / Math.max(1, loadedImg.naturalHeight);
        let drawW = CANVAS_SIZE * 0.78 * scaleFactor;
        let drawH = drawW / Math.max(0.1, aspect);
        if (drawH > CANVAS_SIZE * 0.78 * scaleFactor) {
          drawH = CANVAS_SIZE * 0.78 * scaleFactor;
          drawW = drawH * aspect;
        }
        tctx.drawImage(loadedImg, -drawW / 2, -drawH / 2, drawW, drawH);
        tctx.restore();

        if (chromaKeyEnabled) {
          try {
            const imgData = tctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
            const d = imgData.data;
            const thr = chromaThreshold;
            for (let i = 0; i < d.length; i += 4) {
              const maxChannel = Math.max(d[i], d[i + 1], d[i + 2]);
              const minChannel = Math.min(d[i], d[i + 1], d[i + 2]);
              // Support knocking out both near-black studio backgrounds AND near-white photo backgrounds
              const isNearWhite = minChannel >= 255 - thr;
              const isNearBlack = maxChannel <= thr;
              if (isNearBlack || isNearWhite) {
                d[i + 3] = 0;
              }
            }
            tctx.putImageData(imgData, 0, 0);
          } catch {
            // Skip pixel manipulation if cross-origin restricted
          }
        }

        if (tintMode !== 'original') {
          const tintHex =
            tintMode === 'gold'
              ? brandSpec.accentColorHex || '#DFB85B'
              : tintMode === 'ivory'
              ? brandSpec.secondaryColorHex || '#E4CA86'
              : customTintHex;
          tctx.save();
          tctx.globalCompositeOperation = 'source-atop';
          tctx.fillStyle = tintHex;
          tctx.globalAlpha = 0.72;
          tctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
          tctx.restore();
        }

        for (const stroke of strokes) {
          if (stroke.points.length < 1) continue;
          tctx.save();
          tctx.lineCap = 'round';
          tctx.lineJoin = 'round';
          tctx.lineWidth = stroke.size;
          if (stroke.tool === 'eraser') {
            tctx.globalCompositeOperation = 'destination-out';
            tctx.strokeStyle = 'rgba(0,0,0,1)';
          } else {
            tctx.globalCompositeOperation = 'source-over';
            tctx.strokeStyle = stroke.color;
          }
          tctx.beginPath();
          tctx.moveTo(stroke.points[0].x, stroke.points[0].y);
          for (let i = 1; i < stroke.points.length; i += 1) {
            tctx.lineTo(stroke.points[i].x, stroke.points[i].y);
          }
          tctx.stroke();
          tctx.restore();
        }

        ctx.drawImage(temp, 0, 0);
      }
    }

    // Layer 2: Secondary Emblem / Overlay Layer
    if (overlayImg) {
      ctx.save();
      ctx.globalAlpha = overlayOpacityPct / 100;
      const oAspect = overlayImg.naturalWidth / Math.max(1, overlayImg.naturalHeight);
      const maxDim = (CANVAS_SIZE * 0.55 * overlayScalePct) / 100;
      let oW = maxDim;
      let oH = oW / Math.max(0.1, oAspect);
      if (oH > maxDim) {
        oH = maxDim;
        oW = oH * oAspect;
      }
      ctx.drawImage(
        overlayImg,
        CANVAS_SIZE / 2 + overlayOffsetX - oW / 2,
        CANVAS_SIZE / 2 + overlayOffsetY - oH / 2,
        oW,
        oH
      );
      ctx.restore();
    }

    // Layer 3: Optional Text Stamp
    if (stampPosition !== 'none' && stampText.trim()) {
      ctx.save();
      const fontMap = {
        stencil: '700 28px "Big Shoulders Display", "Oswald", sans-serif',
        mono: '700 18px "JetBrains Mono", monospace',
        sans: '700 22px "Plus Jakarta Sans", sans-serif',
      };
      ctx.font = fontMap[stampFont];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const yPos = stampPosition === 'top' ? 42 : CANVAS_SIZE - 40;
      ctx.fillStyle = 'rgba(11, 10, 7, 0.72)';
      const metrics = ctx.measureText(stampText.trim().toUpperCase());
      const boxW = Math.min(CANVAS_SIZE - 32, metrics.width + 28);
      ctx.fillRect(CANVAS_SIZE / 2 - boxW / 2, yPos - 18, boxW, 36);
      ctx.strokeStyle = stampColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(CANVAS_SIZE / 2 - boxW / 2, yPos - 18, boxW, 36);
      ctx.fillStyle = stampColor;
      ctx.fillText(stampText.trim().toUpperCase(), CANVAS_SIZE / 2, yPos + 1);
      ctx.restore();
    }

    try {
      const dataUrl = canvas.toDataURL('image/png');
      setComposedPreviewUrl((prev) => (prev === dataUrl ? prev : dataUrl));
    } catch {
      setComposedPreviewUrl((prev) => (prev === activeSrc ? prev : activeSrc));
    }
  }, [
    loadedImg,
    overlayImg,
    overlayScalePct,
    overlayOffsetX,
    overlayOffsetY,
    overlayOpacityPct,
    opacityPct,
    contrastPct,
    offsetX,
    offsetY,
    rotationDeg,
    scalePct,
    chromaKeyEnabled,
    chromaThreshold,
    tintMode,
    customTintHex,
    brandSpec.accentColorHex,
    brandSpec.secondaryColorHex,
    strokes,
    stampPosition,
    stampText,
    stampColor,
    stampFont,
    activeSrc,
  ]);

  useEffect(() => {
    renderComposite();
  }, [renderComposite]);

  const onGraphicReadyRef = useRef(onGraphicReadyForAssembly);
  onGraphicReadyRef.current = onGraphicReadyForAssembly;
  const lastEmittedAssemblyKeyRef = useRef<string>('');

  useEffect(() => {
    if (!onGraphicReadyRef.current) return;
    const imageUrl = exportedServerUrl || activeSrc;
    const key = [
      imageUrl,
      productType,
      garmentColor.hex,
      placementZone,
      mockupPrintScale,
      mockupOffsetX,
      mockupOffsetY,
      prompt,
    ].join('|');
    if (lastEmittedAssemblyKeyRef.current === key) return;
    lastEmittedAssemblyKeyRef.current = key;

    onGraphicReadyRef.current({
      imageUrl,
      garmentType: productType,
      garmentColorHex: garmentColor.hex,
      placementZone,
      printScalePct: mockupPrintScale,
      offsetX: mockupOffsetX,
      offsetY: mockupOffsetY,
      promptUsed: prompt,
    });
  }, [
    exportedServerUrl,
    activeSrc,
    productType,
    garmentColor.hex,
    placementZone,
    mockupPrintScale,
    mockupOffsetX,
    mockupOffsetY,
    prompt,
  ]);

  // Auto-Consolidation Workshop Plan (computes from database fulfillmentConnectors!)
  const consolidatedWorkshopPlan = useMemo(() => {
    const grouped = new Map<
      FulfillmentProviderId,
      { providerKey: FulfillmentProviderId; factoryName: string; categories: ProductCategory[] }
    >();

    for (const cat of autoOrderCategories) {
      const providerKey = getConsolidatedProviderForCategory(cat, fulfillmentConnectors);
      const matchedConn = fulfillmentConnectors.find((c) => c.providerKey === providerKey);
      const factoryLabel =
        matchedConn?.name || FULFILLMENT_LABELS[providerKey] || 'Zintegrowana Pracownia DCD';

      const existing = grouped.get(providerKey);
      if (existing) {
        existing.categories.push(cat);
      } else {
        grouped.set(providerKey, {
          providerKey,
          factoryName: matchedConn?.partnerFactory ? `${factoryLabel} (${matchedConn.partnerFactory})` : factoryLabel,
          categories: [cat],
        });
      }
    }

    return Array.from(grouped.values());
  }, [autoOrderCategories, fulfillmentConnectors]);

  // Client-side helper to slice detected bears from an uploaded catalog sheet image & persist short URLs
  const sliceDetectedBearsFromSheet = async (
    sheetSrc: string,
    items: Array<{
      label: string;
      colorway: string;
      characterBio: string;
      xPct: number;
      yPct: number;
      wPct: number;
      hPct: number;
    }>
  ) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Nie udało się wczytać arkusza misiów do wycięcia.'));
      img.src = sheetSrc;
    });

    const natW = Math.max(100, img.naturalWidth);
    const natH = Math.max(100, img.naturalHeight);
    const extracted: DetectedCatalogPlushItem[] = [];

    for (let i = 0; i < items.slice(0, 7).length; i += 1) {
      const box = items[i];
      const sx = Math.max(0, Math.round((box.xPct / 100) * natW));
      const sy = Math.max(0, Math.round((box.yPct / 100) * natH));
      const sw = Math.max(40, Math.min(natW - sx, Math.round((box.wPct / 100) * natW)));
      const sh = Math.max(40, Math.min(natH - sy, Math.round((box.hPct / 100) * natH)));

      const c = document.createElement('canvas');
      c.width = 360;
      c.height = 360;
      const ctx = c.getContext('2d');
      let finalUrl = sheetSrc;

      if (ctx) {
        ctx.fillStyle = '#12110E';
        ctx.fillRect(0, 0, 360, 360);
        const scale = Math.min(340 / sw, 340 / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        ctx.drawImage(img, sx, sy, sw, sh, (360 - dw) / 2, (360 - dh) / 2, dw, dh);

        try {
          const dataUrl = c.toDataURL('image/png');
          const saveRes = await fetch('/api/ai/save-slice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageDataUrl: dataUrl,
              sliceName: `plush-bear-${i + 1}`,
            }),
          });
          const saveJson = (await saveRes.json()) as { ok: boolean; imageUrl?: string };
          finalUrl = saveJson.ok && saveJson.imageUrl ? saveJson.imageUrl : dataUrl;
        } catch {
          finalUrl = sheetSrc;
        }
      }

      extracted.push({
        id: `bear-${Date.now()}-${i}`,
        label: box.label,
        colorway: box.colorway,
        characterBio: box.characterBio,
        croppedUrl: finalUrl,
        selected: true,
      });
    }

    setDetectedBears(extracted);
    if (extracted.length > 0) {
      setActiveStandalonePlushUrl(extracted[0].croppedUrl);
    }
  };

  // Run AI Recognition & Auto Product / 3D Figurine Design OR 5-7 Bears Catalog Extraction
  const handleRunAiRecognizeAndDesign = async (
    mode: 'auto_product' | 'figurine_3d' | 'plush_catalog_sheet',
    explicitImageUrl?: string
  ) => {
    const sourceImage =
      explicitImageUrl ||
      (mode === 'plush_catalog_sheet' ? plushCatalogSheetSrc || activeSrc : activeSrc || refImageSrc);

    if (!sourceImage) {
      pushToast('Wgraj obrazek', 'Najpierw wgraj zdjęcie produktu, grafiki lub strony katalogu.', 'warning');
      return;
    }

    if (mode === 'plush_catalog_sheet') {
      setDetectingBears(true);
    } else {
      setAnalyzingPhoto(true);
    }

    try {
      const enabledSizes = [
        plushSizesEnabled.cm30 ? '30 cm' : '',
        plushSizesEnabled.cm40 ? '40 cm' : '',
        plushSizesEnabled.cm200 ? '200 cm' : '',
      ].filter(Boolean);

      const res = await fetch('/api/ai/analyze-catalog-and-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: sourceImage,
          mode,
          targetCategory: mode === 'figurine_3d' ? 'figurki_3d' : productType,
          subModel: activeSubModel,
          plushSizesCm: enabledSizes,
          promptHint: prompt,
          brandColors: {
            primary: brandSpec.primaryColorHex,
            secondary: brandSpec.secondaryColorHex,
            accent: brandSpec.accentColorHex,
          },
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        analysis?: {
          recognizedMotif: string;
          extractedDesignPrompt: string;
          figurine3dConcept: string;
          suggestedProductTitle: string;
          suggestedMaterials: string;
          suggestedPricePln: number;
          detectedCatalogItems: Array<{
            label: string;
            colorway: string;
            characterBio: string;
            xPct: number;
            yPct: number;
            wPct: number;
            hPct: number;
          }>;
        };
        isolatedMotifUrl?: string | null;
        realisticRenderUrl?: string | null;
        message?: string;
      };

      if (!res.ok || !json.ok || !json.analysis) {
        throw new Error(json.message || 'Nie udało się przeanalizować obrazu.');
      }

      setRecognizedMotifNote(json.analysis.recognizedMotif);
      setFigurine3dConcept(json.analysis.figurine3dConcept);
      if (json.analysis.extractedDesignPrompt) {
        setPrompt(json.analysis.extractedDesignPrompt);
      }

      if (mode === 'plush_catalog_sheet') {
        handleSelectCategory('maskotki');
        setPlushCatalogSheetSrc(sourceImage);
        await sliceDetectedBearsFromSheet(sourceImage, json.analysis.detectedCatalogItems || []);
        pushToast(
          `Wykryto ${(json.analysis.detectedCatalogItems || []).length} pluszowych misiów z arkusza`,
          'Możesz zaznaczyć rozmiary 30 / 40 / 200 cm i kliknąć Stwórz.',
          'success'
        );
      } else {
        if (mode === 'figurine_3d') {
          handleSelectCategory('figurki_3d');
        }
        setProjectTitle(json.analysis.suggestedProductTitle.slice(0, 120));
        setProjectPricePln(Math.max(49, Math.round(json.analysis.suggestedPricePln || 249)));

        if (json.isolatedMotifUrl) {
          setActiveSrc(json.isolatedMotifUrl);
          setExportedServerUrl(json.isolatedMotifUrl);
          setGraphicHistory((prev) => [{ label: 'Wzór AI', url: json.isolatedMotifUrl! }, ...prev].slice(0, 14));
        }

        if (json.realisticRenderUrl) {
          const targetCat: ProductCategory = mode === 'figurine_3d' ? 'figurki_3d' : productType;
          setRealisticRendersByCat((prev) => ({ ...prev, [targetCat]: json.realisticRenderUrl! }));
        }

        pushToast(
          mode === 'figurine_3d'
            ? 'AI rozpoznało wzór i zaprojektowało Figurkę 3D'
            : 'AI rozpoznało wzór ze zdjęcia produktu',
          json.analysis.recognizedMotif,
          'success'
        );
      }
    } catch (err) {
      pushToast(
        'Błąd analizy AI obrazu',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setAnalyzingPhoto(false);
      setDetectingBears(false);
    }
  };

  // Generate photorealistic AI render for current category + subModel
  const handleGenerateRealisticMockup = async (overrideCat?: ProductCategory) => {
    const cat = overrideCat || productType;
    const spec = MARKETPLACE_GENERATOR_CATEGORIES.find((c) => c.id === cat) || activeCategoryMeta;
    const cut = subModels[cat] || spec.subModels?.[0] || 'Standard';

    setRenderingRealisticCat(true);
    try {
      const enabledSizes = [
        plushSizesEnabled.cm30 ? '30 cm' : '',
        plushSizesEnabled.cm40 ? '40 cm' : '',
        plushSizesEnabled.cm200 ? '200 cm' : '',
      ].filter(Boolean);

      const res = await fetch('/api/ai/realistic-product-mockup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artworkUrl: composedPreviewUrl || activeSrc,
          category: cat,
          subModel: cut,
          garmentColorName: garmentColor.name,
          garmentColorHex: garmentColor.hex,
          placementZone,
          plushSizesCm: enabledSizes,
          motifSummary: recognizedMotifNote || prompt,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        imageUrl?: string | null;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Błąd renderowania produktu.');
      }
      if (json.imageUrl) {
        setRealisticRendersByCat((prev) => ({ ...prev, [cat]: json.imageUrl! }));
        pushToast('Wygenerowano rzeczywisty render AI', `${spec.shortLabel} (${cut})`, 'success');
      } else {
        pushToast('Podgląd studyjny aktywny', json.message || 'Użyto fotografii studyjnej DCD.', 'info');
      }
    } catch (err) {
      pushToast(
        'Błąd podglądu AI',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setRenderingRealisticCat(false);
    }
  };

  // Apply Point-Based Spot Corrections (Markers + Text Prompt)
  const handleApplySpotEdits = async () => {
    if (spotMarkers.length === 0 && spotEditGlobalPrompt.trim().length < 3) {
      pushToast('Zaznacz punkty lub wpisz poprawkę', 'Kliknij w obrazek, aby postawić znacznik #1, #2...', 'warning');
      return;
    }
    setApplyingSpotEdit(true);
    try {
      const res = await fetch('/api/ai/spot-edit-graphic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: composedPreviewUrl || activeSrc,
          prompt: spotEditGlobalPrompt,
          markers: spotMarkers,
          brandColors: {
            primary: brandSpec.primaryColorHex,
            secondary: brandSpec.secondaryColorHex,
            accent: brandSpec.accentColorHex,
          },
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        imageUrl?: string | null;
        appliedSummary?: string;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.message || 'Nie udało się zastosować poprawek.');
      }

      if (json.imageUrl) {
        setActiveSrc(json.imageUrl);
        setExportedServerUrl(json.imageUrl);
        setStrokes([]);
        setSpotMarkers([]);
        setGraphicHistory((prev) => [{ label: 'Korekta AI', url: json.imageUrl! }, ...prev].slice(0, 14));
        pushToast('Zastosowano poprawki punktowe AI', json.appliedSummary || 'Obraz został zaktualizowany.', 'success');
      } else {
        // Auto-apply clean background key if user requested background cleanup while image API is offline
        if (/tło|tlo|wytnij|usuń|usun/i.test(`${spotEditGlobalPrompt} ${spotMarkers.map((m) => m.note).join(' ')}`)) {
          setChromaKeyEnabled(true);
        }
        pushToast(
          'Zastosowano poprawki punktowe',
          json.message || json.appliedSummary || 'Zaktualizowano edycję w punktach.',
          'info'
        );
      }
    } catch (err) {
      pushToast(
        'Błąd poprawek punktowych',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setApplyingSpotEdit(false);
    }
  };

  // Handle saving full studio project file (.dcd-project.json) to disk
  const handleExportProjectToDisk = () => {
    const payload: SavedStudioProjectFile = {
      version: 3,
      savedAt: new Date().toISOString(),
      productType,
      subModels,
      garmentColorName: garmentColor.name,
      placementZone,
      mockupPrintScale,
      mockupOffsetX,
      mockupOffsetY,
      activeSrc: exportedServerUrl || activeSrc,
      overlaySrc,
      overlayScalePct,
      overlayOffsetX,
      overlayOffsetY,
      overlayOpacityPct,
      scalePct,
      rotationDeg,
      offsetX,
      offsetY,
      opacityPct,
      contrastPct,
      chromaKeyEnabled,
      chromaThreshold,
      tintMode,
      customTintHex,
      stampText,
      stampPosition,
      stampColor,
      stampFont,
      projectTitle,
      projectSku,
      projectDropName,
      projectPricePln,
      projectReptileCode,
      prompt,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(projectSku || 'dcd-projekt').toLowerCase()}.dcd-project.json`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast('Zapisano projekt na dysk', 'Plik .dcd-project.json zawiera warstwy, kroje i podgląd.', 'success');
  };

  // Upload graphic, catalog sheet, or .dcd-project.json from disk
  const handleProjectOrGraphicUpload = async (
    fileList: FileList | null,
    targetMode: 'editor' | 'reference' | 'overlay' | 'plush_sheet'
  ) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    const jsonFile = files.find((f) => f.name.toLowerCase().endsWith('.json') || f.type === 'application/json');
    if (jsonFile) {
      try {
        const rawText = await jsonFile.text();
        const parsed = JSON.parse(rawText) as Partial<SavedStudioProjectFile>;
        if (!parsed.activeSrc) throw new Error('Plik projektu nie zawiera warstwy graficznej.');
        if (parsed.productType && MARKETPLACE_GENERATOR_CATEGORIES.some((c) => c.id === parsed.productType)) {
          setProductType(parsed.productType);
        }
        if (parsed.subModels) setSubModels((prev) => ({ ...prev, ...parsed.subModels }));
        const matchedColor = GARMENT_COLORS.find((c) => c.name === parsed.garmentColorName);
        if (matchedColor) setGarmentColor(matchedColor);
        if (parsed.placementZone) setPlacementZone(parsed.placementZone);
        if (typeof parsed.mockupPrintScale === 'number') setMockupPrintScale(parsed.mockupPrintScale);
        if (typeof parsed.mockupOffsetX === 'number') setMockupOffsetX(parsed.mockupOffsetX);
        if (typeof parsed.mockupOffsetY === 'number') setMockupOffsetY(parsed.mockupOffsetY);
        setActiveSrc(parsed.activeSrc);
        if (parsed.activeSrc.startsWith('/')) setExportedServerUrl(parsed.activeSrc);
        setOverlaySrc(parsed.overlaySrc || '');
        if (typeof parsed.overlayScalePct === 'number') setOverlayScalePct(parsed.overlayScalePct);
        if (typeof parsed.overlayOffsetX === 'number') setOverlayOffsetX(parsed.overlayOffsetX);
        if (typeof parsed.overlayOffsetY === 'number') setOverlayOffsetY(parsed.overlayOffsetY);
        if (typeof parsed.overlayOpacityPct === 'number') setOverlayOpacityPct(parsed.overlayOpacityPct);
        if (typeof parsed.scalePct === 'number') setScalePct(parsed.scalePct);
        if (typeof parsed.rotationDeg === 'number') setRotationDeg(parsed.rotationDeg);
        if (typeof parsed.offsetX === 'number') setOffsetX(parsed.offsetX);
        if (typeof parsed.offsetY === 'number') setOffsetY(parsed.offsetY);
        if (typeof parsed.opacityPct === 'number') setOpacityPct(parsed.opacityPct);
        if (typeof parsed.contrastPct === 'number') setContrastPct(parsed.contrastPct);
        if (typeof parsed.chromaKeyEnabled === 'boolean') setChromaKeyEnabled(parsed.chromaKeyEnabled);
        if (typeof parsed.chromaThreshold === 'number') setChromaThreshold(parsed.chromaThreshold);
        if (parsed.tintMode) setTintMode(parsed.tintMode);
        if (parsed.customTintHex) setCustomTintHex(parsed.customTintHex);
        if (typeof parsed.stampText === 'string') setStampText(parsed.stampText);
        if (parsed.stampPosition) setStampPosition(parsed.stampPosition);
        if (parsed.stampColor) setStampColor(parsed.stampColor);
        if (parsed.stampFont) setStampFont(parsed.stampFont);
        if (parsed.projectTitle) setProjectTitle(parsed.projectTitle);
        if (parsed.projectSku) setProjectSku(parsed.projectSku);
        if (parsed.projectDropName) setProjectDropName(parsed.projectDropName);
        if (typeof parsed.projectPricePln === 'number') setProjectPricePln(parsed.projectPricePln);
        if (typeof parsed.projectReptileCode === 'string') setProjectReptileCode(parsed.projectReptileCode);
        if (parsed.prompt) setPrompt(parsed.prompt);
        setStrokes([]);
        pushToast('Wgrano pełny projekt z dysku', jsonFile.name, 'success');
      } catch (err) {
        pushToast(
          'Błąd pliku projektu',
          err instanceof Error ? err.message : 'Niepoprawny plik .dcd-project.json',
          'error'
        );
      }
      return;
    }

    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      pushToast('Nieprawidłowy plik', 'Wybierz obraz (PNG, JPG, WebP, SVG) lub projekt .json.', 'warning');
      return;
    }

    setUploadingFiles(true);
    try {
      const uploadedItems: Array<{ label: string; url: string }> = [];
      for (const file of imageFiles.slice(0, 8)) {
        const res = await uploadLocalGraphicToServer(file, `disk-${productType}`);
        const finalUrl = res.serverUrl.startsWith('/') ? res.serverUrl : res.dataUrl;
        uploadedItems.push({ label: file.name.slice(0, 20), url: finalUrl });
      }
      if (uploadedItems.length === 0) return;
      const primary = uploadedItems[0];

      if (targetMode === 'overlay') {
        setOverlaySrc(primary.url);
        setGraphicHistory((prev) => [...uploadedItems, ...prev].slice(0, 12));
        pushToast('Dodano warstwę 2 z dysku', primary.label, 'success');
      } else if (targetMode === 'plush_sheet') {
        setPlushCatalogSheetSrc(primary.url);
        setActiveSrc(primary.url);
        if (primary.url.startsWith('/')) setExportedServerUrl(primary.url);
        setGraphicHistory((prev) => [...uploadedItems, ...prev].slice(0, 12));
        await handleRunAiRecognizeAndDesign('plush_catalog_sheet', primary.url);
      } else if (targetMode === 'reference') {
        setRefImageSrc(primary.url);
        setGenMode('image_and_text');
        setGraphicHistory((prev) => [...uploadedItems, ...prev].slice(0, 12));
        pushToast('Wgrano bazę AI z dysku', primary.label, 'success');
      } else {
        setActiveSrc(primary.url);
        setRefImageSrc(primary.url);
        if (primary.url.startsWith('/')) setExportedServerUrl(primary.url);
        setStrokes([]);
        setSpotMarkers([]);
        setGraphicHistory((prev) => [...uploadedItems, ...prev].slice(0, 12));
        pushToast('Wgrano obrazek z dysku', 'Możesz teraz kliknąć „AI Rozpoznaj Wzór” lub zaznaczyć punkty poprawek.', 'success');
      }
    } catch (err) {
      pushToast('Błąd wgrywania pliku', err instanceof Error ? err.message : 'Nie udało się wczytać.', 'error');
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleGenerateGraphicAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 3) return;
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/ai/fashion-graphic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: genMode,
          prompt: prompt.trim(),
          sourceImageDataUrl: genMode === 'image_and_text' ? refImageSrc || activeSrc : undefined,
          garmentTarget: `${activeCategoryMeta.label} (${activeSubModel || productType})`,
          stylePreset,
          aspectRatio,
          variantsCount,
          brandColors: {
            primary: brandSpec.primaryColorHex,
            secondary: brandSpec.secondaryColorHex,
            accent: brandSpec.accentColorHex,
          },
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        mode?: string;
        imageUrl?: string;
        variants?: GeneratedVariantItem[];
        message?: string;
      };
      if (!res.ok || !json.ok || !json.imageUrl) {
        throw new Error(json.message || 'Nie udało się wygenerować wzorów AI.');
      }

      const list: GeneratedVariantItem[] =
        json.variants && json.variants.length > 0
          ? json.variants
          : [
              {
                label: 'Wariant A · Główny Wzór',
                stylePreset,
                imageUrl: json.imageUrl,
                mode: json.mode || 'studio_vector_fallback',
              },
            ];

      setGeneratedVariants(list);
      setActiveSrc(list[0].imageUrl);
      setExportedServerUrl(list[0].imageUrl);
      setStrokes([]);
      setGraphicHistory((prev) =>
        [...list.map((v, i) => ({ label: `AI #${i + 1}`, url: v.imageUrl })), ...prev].slice(0, 14)
      );
      pushToast(
        list.length > 1 ? `Wygenerowano ${list.length} wzory AI` : 'Wygenerowano grafikę AI',
        json.message || 'Kliknij dowolny wzór poniżej.',
        json.mode === 'gemini_image' ? 'success' : 'info'
      );
    } catch (err) {
      pushToast('Błąd generatora AI', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const saveEditedCanvasToServer = async (): Promise<string | null> => {
    const canvas = editorCanvasRef.current;
    if (!canvas) return null;
    setSavingPng(true);
    try {
      const pngDataUrl = canvas.toDataURL('image/png');
      const res = await fetch('/api/ai/save-slice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: pngDataUrl,
          sliceName: `studio-${productType}`,
        }),
      });
      const data = (await res.json()) as { ok: boolean; imageUrl?: string; message?: string };
      if (!res.ok || !data.ok || !data.imageUrl) {
        throw new Error(data.message || 'Nie udało się zapisać grafiki na serwerze.');
      }
      setExportedServerUrl(data.imageUrl);
      setGraphicHistory((prev) => [{ label: 'Edycja PNG', url: data.imageUrl! }, ...prev].slice(0, 14));
      return data.imageUrl;
    } catch (err) {
      pushToast('Błąd zapisu PNG', err instanceof Error ? err.message : 'Nieznany błąd.', 'error');
      return null;
    } finally {
      setSavingPng(false);
    }
  };

  const handleAssignToCatalogProduct = async () => {
    const prod = products.find((p) => p.id === targetAssignProductId);
    if (!prod) return;
    setAssigningToProduct(true);
    try {
      const savedUrl = await saveEditedCanvasToServer();
      if (!savedUrl) return;
      await onSaveGraphicToProduct(prod, savedUrl);
    } finally {
      setAssigningToProduct(false);
    }
  };

  // Create a single realistic product (Stwórz) with sub-models + 30/40/200cm plush pricing + NFC label meta
  const createProductPayloadForCategory = (
    cat: ProductCategory,
    imageUrlForProduct: string,
    overrideTitle?: string,
    overrideDesc?: string
  ): Omit<Product, 'id' | 'createdAt' | 'updatedAt'> => {
    const spec = MARKETPLACE_GENERATOR_CATEGORIES.find((c) => c.id === cat) || activeCategoryMeta;
    const cut = subModels[cat] || spec.subModels?.[0] || spec.shortLabel;
    const provider = getConsolidatedProviderForCategory(cat, fulfillmentConnectors);

    const isPlush = cat === 'maskotki';
    const plushVariants: string[] = [];
    if (isPlush) {
      if (plushSizesEnabled.cm30) plushVariants.push('30 cm');
      if (plushSizesEnabled.cm40) plushVariants.push('40 cm');
      if (plushSizesEnabled.cm200) plushVariants.push('200 cm Kolekcjonerska');
    }

    const basePrice = isPlush
      ? plushSizesEnabled.cm30
        ? plushPrices.cm30
        : plushSizesEnabled.cm40
        ? plushPrices.cm40
        : plushPrices.cm200
      : cat === productType
      ? projectPricePln || spec.defaultPricePln
      : spec.defaultPricePln;

    const finalTitle =
      overrideTitle ||
      (cat === productType
        ? projectTitle.trim().slice(0, 140) || `DCD · ${spec.label}`
        : `${projectDropName} · ${spec.shortLabel} (${cut.split('(')[0].trim()})`);

    const finalSku =
      cat === productType && !overrideTitle
        ? projectSku.trim().toUpperCase().slice(0, 40) || `DC-${cat.slice(0, 3).toUpperCase()}-100`
        : `DC-${cat.slice(0, 3).toUpperCase()}-${Math.floor(200 + Math.random() * 699)}`;

    const safeImageUrl =
      imageUrlForProduct && !imageUrlForProduct.startsWith('data:') && imageUrlForProduct.length <= 290
        ? imageUrlForProduct
        : ASSETS.marketplaceCatalogFlatlay;

    return {
      sku: finalSku,
      name: finalTitle.slice(0, 140),
      category: cat,
      subCategory: cut.slice(0, 80),
      genderAge: 'unisex',
      collection: 'DCD Studio Projekt',
      dropName: projectDropName.trim().slice(0, 80) || 'Drop 03',
      pricePln: Math.max(19, Math.min(50000, Math.round(Number(basePrice)))),
      ...(isPlush
        ? {
            price30cm: Math.max(49, Math.round(plushPrices.cm30)),
            price40cm: Math.max(79, Math.round(plushPrices.cm40)),
            price200cm: Math.max(299, Math.round(plushPrices.cm200)),
          }
        : {}),
      stock: 25,
      variants: isPlush && plushVariants.length > 0 ? plushVariants : spec.defaultVariants,
      imageUrl: safeImageUrl,
      imageCrop: 'none',
      description: (
        overrideDesc ||
        `${spec.badgeNote}. Model: ${cut}. ${
          cat === 'figurki_3d' && figurine3dConcept
            ? figurine3dConcept
            : recognizedMotifNote || prompt.slice(0, 220)
        }`
      ).slice(0, 780),
      presentationCopy: `Kategoria: ${spec.label} (${cut}) · Strefa: ${placementZone} · ${spec.sizeCm}`.slice(0, 580),
      materials: spec.defaultMaterials.slice(0, 235),
      labelMeta: autoAttachNfcModule
        ? `${nfcLabelText} · ${nfcChipModel} · OFFSET ${nfcSeamOffsetMm} MM`.slice(0, 155)
        : `OFFSET ${brandSpec.logoOffsetFromSeamMm} MM · ${stampText}`.slice(0, 155),
      seamSpec: `Ścieg ${brandSpec.stitchSpacingMm} mm · ${brandSpec.printMethod}`.slice(0, 235),
      ecoCertification: brandSpec.ecoCertification.slice(0, 155),
      memcoinTicker: '$DCD',
      memcoinBonusAmount: Math.max(40, Math.round(basePrice * 0.5)),
      patronageSharePct: 12,
      techPack3dSpec:
        cat === 'figurki_3d' && figurine3dConcept
          ? figurine3dConcept.slice(0, 580)
          : `Model: ${cut} · Kolor: ${garmentColor.name} · Metka: ${nfcTechnique} (${nfcSeamOffsetMm}mm)`.slice(0, 580),
      fulfillmentProvider: provider,
      includesPhygitalNfc: projectIncludesNfc || autoAttachNfcModule,
      linkedReptileCode: projectReptileCode || undefined,
      featured: true,
      isActive: projectActiveInShop,
      ...(cat === 'farby_spraye'
        ? { paintColor: garmentColor.name, paintUsage: 'Tkaniny, murale, szablony DCD' }
        : {}),
    };
  };

  const handleCreateSingleProduct = async (overrideCategory?: ProductCategory) => {
    if (!onCreateProductFromStudio) return;
    const cat = overrideCategory || productType;
    setCreatingProduct(true);
    try {
      const savedCanvasUrl = await saveEditedCanvasToServer();
      const chosenImage =
        realisticRendersByCat[cat] ||
        (cat === 'maskotki' && activeStandalonePlushUrl && !activeStandalonePlushUrl.startsWith('data:')
          ? activeStandalonePlushUrl
          : savedCanvasUrl || exportedServerUrl || ASSETS.marketplaceCatalogFlatlay);

      const payload = createProductPayloadForCategory(cat, chosenImage);
      await onCreateProductFromStudio(payload);

      if (autoAttachNfcModule && onSaveNfcTagDesign) {
        const labelConn = fulfillmentConnectors.find((c) => c.providerKey === 'api_3d_toys_nfc');
        await onSaveNfcTagDesign(
          {
            id: '',
            designCode: `${nfcCode}-${payload.sku.slice(-3)}`.slice(0, 44),
            title: `${nfcLabelText} (${payload.name})`.slice(0, 136),
            chipModel: nfcChipModel,
            craftTechnique: nfcTechnique,
            partnerFactory: (labelConn?.partnerFactory || 'Tactical Trim & NFC Foundry').slice(0, 140),
            fulfillmentProvider: 'api_3d_toys_nfc',
            ecoMaterialCert: brandSpec.ecoCertification.slice(0, 150),
            seamOffsetMm: Math.max(1, Math.min(200, Math.round(nfcSeamOffsetMm || 18))),
            lockedBrandColors: `${garmentColor.hex} / ${brandSpec.secondaryColorHex} / ${brandSpec.accentColorHex}`.slice(0, 110),
            status: 'draft',
          },
          true
        );
      }

      pushToast('Stworzono gotowy produkt', `${payload.name} dodany do Marketplace i spięty z metką.`, 'success');
    } catch (err) {
      pushToast('Błąd tworzenia produktu', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setCreatingProduct(false);
    }
  };

  // Publish all 5-7 detected plush bears from the uploaded catalog sheet (with 30/40/200cm sizes)
  const handleCreateAllDetectedBears = async () => {
    if (!onCreateProductFromStudio) return;
    const chosen = detectedBears.filter((b) => b.selected);
    if (chosen.length === 0) {
      pushToast('Zaznacz misie', 'Wybierz co najmniej jednego pluszaka z arkusza.', 'warning');
      return;
    }
    setCreatingProduct(true);
    try {
      for (const bear of chosen) {
        const payload = createProductPayloadForCategory(
          'maskotki',
          bear.croppedUrl,
          bear.label,
          `${bear.characterBio} Kolorystyka: ${bear.colorway}. Rozmiary 30 / 40 / 200 cm.`
        );
        await onCreateProductFromStudio(payload);
      }
      pushToast(
        `Utworzono ${chosen.length} pluszaki w sklepie`,
        'Każdy miś otrzymał warianty 30 cm / 40 cm / 200 cm oraz metkę NFC.',
        'success'
      );
    } catch (err) {
      pushToast('Błąd tworzenia pluszaków', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setCreatingProduct(false);
    }
  };

  // Save NFC Label Design & Dispatch to Label Foundry
  const handleDispatchNfcLabelsOnly = async () => {
    if (!onSaveNfcTagDesign) return;
    setSavingNfcLabel(true);
    try {
      const nfcConn =
        fulfillmentConnectors.find((c) => c.providerKey === 'api_3d_toys_nfc') ||
        fulfillmentConnectors.find((c) => c.providerKey === 'api_streetwear_accessories') ||
        fulfillmentConnectors[0];

      let batchRef: string | undefined;
      let blockchainHash: string | undefined;
      if (nfcConn && onDispatchFulfillmentOrder) {
        const res = await onDispatchFulfillmentOrder(
          nfcConn,
          `[MODUŁ METEK] ${nfcCode} · ${nfcLabelText} · Chip ${nfcChipModel} · Technika ${nfcTechnique} · Offset ${nfcSeamOffsetMm} mm`
        );
        batchRef = res.batchRef;
        blockchainHash = res.blockchainHash;
      }

      await onSaveNfcTagDesign(
        {
          id: '',
          designCode: nfcCode.trim().toUpperCase(),
          title: nfcLabelText.trim(),
          chipModel: nfcChipModel,
          craftTechnique: nfcTechnique,
          partnerFactory: nfcConn?.partnerFactory || 'Tactical Trim & NFC Foundry',
          fulfillmentProvider: nfcConn?.providerKey || 'api_3d_toys_nfc',
          ecoMaterialCert: brandSpec.ecoCertification.slice(0, 150),
          blockchainCertHash: blockchainHash,
          seamOffsetMm: Math.max(1, Math.min(200, Math.round(nfcSeamOffsetMm || 18))),
          lockedBrandColors: `${garmentColor.hex} / ${brandSpec.secondaryColorHex} / ${brandSpec.accentColorHex}`,
          status: batchRef ? 'sent_to_foundry' : 'draft',
          lastOrderRef: batchRef,
        },
        true
      );
      setNfcCode(`NFC-DCD-${Math.floor(100 + Math.random() * 899)}`);
    } finally {
      setSavingNfcLabel(false);
    }
  };

  // Smart Auto-Workshop Consolidation & Single-Order Dispatch!
  const handleSmartAutoConsolidateAndDispatch = async () => {
    if (autoOrderCategories.length === 0) {
      pushToast('Zaznacz kategorie', 'Wybierz co najmniej jedną kategorię do wysłania do szwalni.', 'warning');
      return;
    }

    setDispatchingConsolidated(true);
    try {
      const savedCanvasUrl = await saveEditedCanvasToServer();
      const lotCode = `LOT-${Date.now().toString(36).toUpperCase().slice(-5)}`;
      const resultsSummary: Array<{
        providerKey: FulfillmentProviderId;
        factoryName: string;
        categories: ProductCategory[];
        batchRef: string;
      }> = [];

      // 1. Save NFC Tag Design for the consolidated drop
      if (autoAttachNfcModule && onSaveNfcTagDesign) {
        const nfcConn =
          fulfillmentConnectors.find((c) => c.providerKey === 'api_3d_toys_nfc') || fulfillmentConnectors[0];
        await onSaveNfcTagDesign(
          {
            id: '',
            designCode: `${nfcCode}-${lotCode.slice(-3)}`.slice(0, 44),
            title: `${nfcLabelText} · Seria ${lotCode}`.slice(0, 136),
            chipModel: nfcChipModel,
            craftTechnique: nfcTechnique,
            partnerFactory: nfcConn?.partnerFactory || 'Tactical Trim & NFC Foundry',
            fulfillmentProvider: 'api_3d_toys_nfc',
            ecoMaterialCert: brandSpec.ecoCertification.slice(0, 150),
            seamOffsetMm: Math.max(1, Math.min(200, Math.round(nfcSeamOffsetMm || 18))),
            lockedBrandColors: `${garmentColor.hex} / ${brandSpec.secondaryColorHex} / ${brandSpec.accentColorHex}`.slice(0, 110),
            status: 'sent_to_foundry',
            lastOrderRef: lotCode,
          },
          true
        );
      }

      // 2. Dispatch ONE consolidated order per matched factory in database
      for (const group of consolidatedWorkshopPlan) {
        const conn =
          fulfillmentConnectors.find((c) => c.providerKey === group.providerKey) || fulfillmentConnectors[0];
        const itemsDesc = group.categories
          .map((cat) => {
            const label = CATEGORY_LABELS[cat];
            const cut = subModels[cat] ? `(${subModels[cat]})` : '';
            return `${label} ${cut}`.trim();
          })
          .join(', ');

        let batchRef = `${lotCode}-${group.providerKey.slice(-4).toUpperCase()}`;
        if (conn && onDispatchFulfillmentOrder) {
          const dispatchRes = await onDispatchFulfillmentOrder(
            conn,
            `[ZBIORCZE ZLECENIE ${lotCode}] Szwalnia realizuje razem: ${itemsDesc} | Kolor: ${garmentColor.name} (${garmentColor.hex}) | Ścieg ${brandSpec.stitchSpacingMm}mm · Metka: ${nfcLabelText} (${nfcChipModel}, offset ${nfcSeamOffsetMm}mm)`
          );
          if (dispatchRes.batchRef) batchRef = dispatchRes.batchRef;
        }
        resultsSummary.push({
          providerKey: group.providerKey,
          factoryName: group.factoryName,
          categories: group.categories,
          batchRef,
        });
      }

      // 3. Auto-create products in Marketplace for all included categories
      if (onCreateProductFromStudio) {
        for (const cat of autoOrderCategories) {
          const img =
            realisticRendersByCat[cat] ||
            (cat === 'maskotki' && activeStandalonePlushUrl && !activeStandalonePlushUrl.startsWith('data:')
              ? activeStandalonePlushUrl
              : savedCanvasUrl || exportedServerUrl || ASSETS.marketplaceCatalogFlatlay);
          const payload = createProductPayloadForCategory(cat, img);
          await onCreateProductFromStudio(payload);
        }
      }

      setLastDispatchedBatchSummary(resultsSummary);
      pushToast(
        `Wysłano ${resultsSummary.length} ${resultsSummary.length === 1 ? 'zbiorcze zlecenie' : 'zintegrowane zlecenia'}!`,
        `Utworzono ${autoOrderCategories.length} produktów, zgrano szwalnie oraz Moduł Metek (${nfcChipModel}).`,
        'success'
      );
    } catch (err) {
      pushToast(
        'Błąd automatycznego zlecania',
        err instanceof Error ? err.message : 'Sprawdź połączenie z bazą.',
        'error'
      );
    } finally {
      setDispatchingConsolidated(false);
    }
  };

  const handleDownloadMockupPng = () => {
    const out = document.createElement('canvas');
    out.width = 720;
    out.height = 720;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0B0A07';
    ctx.fillRect(0, 0, 720, 720);

    const art = new Image();
    art.onload = () => {
      const size = (460 * mockupPrintScale) / 100;
      const cx = 360 + mockupOffsetX * 2 - size / 2;
      const cy = 330 + mockupOffsetY * 2 - size / 2;
      ctx.drawImage(art, cx, cy, size, size);
      ctx.fillStyle = '#E4CA86';
      ctx.font = '600 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `DCD · ${activeCategoryMeta.label.toUpperCase()} (${activeSubModel || 'STD'}) · METKA ${nfcSeamOffsetMm}MM`,
        360,
        668
      );
      const link = document.createElement('a');
      link.download = `dcd-projekt-${productType}-${Date.now()}.png`;
      link.href = out.toDataURL('image/png');
      link.click();
      pushToast('Pobrano wizualizację projektu PNG', activeCategoryMeta.label, 'success');
    };
    art.src = realisticRendersByCat[productType] || composedPreviewUrl;
  };

  // Canvas pointer handlers: Spot Correction Pin placement OR Brush/Eraser strokes
  const getEditorCoords = (clientX: number, clientY: number) => {
    const c = editorCanvasRef.current;
    if (!c) return { x: 0, y: 0, xPct: 50, yPct: 50 };
    const r = c.getBoundingClientRect();
    const x = ((clientX - r.left) / Math.max(1, r.width)) * CANVAS_SIZE;
    const y = ((clientY - r.top) / Math.max(1, r.height)) * CANVAS_SIZE;
    return {
      x,
      y,
      xPct: Math.max(2, Math.min(98, ((clientX - r.left) / Math.max(1, r.width)) * 100)),
      yPct: Math.max(2, Math.min(98, ((clientY - r.top) / Math.max(1, r.height)) * 100)),
    };
  };

  const handleCanvasPointerDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getEditorCoords(e.clientX, e.clientY);
    if (editorTool === 'spot_pin') {
      const nextId = spotMarkers.length > 0 ? Math.max(...spotMarkers.map((m) => m.id)) + 1 : 1;
      setSpotMarkers((prev) => [
        ...prev,
        {
          id: nextId,
          xPct: Math.round(pt.xPct),
          yPct: Math.round(pt.yPct),
          note: '',
        },
      ]);
      return;
    }
    if (editorTool === 'move') return;
    const stroke: StrokePath = {
      tool: editorTool,
      color: brushColor,
      size: brushSize,
      points: [{ x: pt.x, y: pt.y }],
    };
    activeStrokeRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
    setIsPointerDrawing(true);
  };

  const handleCanvasPointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPointerDrawing || !activeStrokeRef.current) return;
    const pt = getEditorCoords(e.clientX, e.clientY);
    activeStrokeRef.current.points.push({ x: pt.x, y: pt.y });
    setStrokes((prev) => [...prev.slice(0, -1), { ...activeStrokeRef.current! }]);
  };

  const handleCanvasPointerUp = () => {
    setIsPointerDrawing(false);
    activeStrokeRef.current = null;
  };

  const handlePrintDragStart = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOnProduct(true);
    productDragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: mockupOffsetX,
      startY: mockupOffsetY,
    };
  };

  useEffect(() => {
    if (!isDraggingOnProduct) return;
    const onMove = (ev: MouseEvent) => {
      if (!productDragOriginRef.current) return;
      const dx = Math.round((ev.clientX - productDragOriginRef.current.clientX) * 0.6);
      const dy = Math.round((ev.clientY - productDragOriginRef.current.clientY) * 0.6);
      setMockupOffsetX(Math.max(-65, Math.min(65, productDragOriginRef.current.startX + dx)));
      setMockupOffsetY(Math.max(-65, Math.min(65, productDragOriginRef.current.startY + dy)));
    };
    const onUp = () => {
      setIsDraggingOnProduct(false);
      productDragOriginRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingOnProduct]);

  return (
    <div className="space-y-6">
      {/* SECTION 1: UNIFIED UPLOAD + AI PATTERN RECOGNITION + PLUSH CATALOG EXTRACTOR + VARIANT GENERATOR */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#332C1D] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#DFB85B]">
              Edytor Grafik i Warstw · Automatyczne Generowanie AI Produktów · Rozpoznawanie Wzorów &amp; 3D
            </p>
            <h3 className="text-lg font-semibold text-[#F5EFE0]">
              Wgraj Zdjęcie / Grafikę / Arkusz Katalogowy — AI Zaprojektuje Produkt, Figurkę 3D i Pluszaki
            </h3>
          </div>

          <button
            type="button"
            onClick={handleExportProjectToDisk}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] bg-[#0F0D09] text-[#E4CA86] hover:border-[#DFB85B] whitespace-nowrap cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5" />
            Zapisz projekt (.json)
          </button>
        </div>

        {/* DIRECT UPLOAD + INSTANT AI RECOGNITION ACTION BAR */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverUpload(true);
          }}
          onDragLeave={() => setDragOverUpload(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverUpload(false);
            void handleProjectOrGraphicUpload(e.dataTransfer.files, 'editor');
          }}
          className={`rounded-xl border border-dashed p-4 space-y-4 transition-colors ${
            dragOverUpload ? 'border-[#DFB85B] bg-[#1F1A10]' : 'border-[#4D422B] bg-[#0F0D09]'
          }`}
        >
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#19160E] border border-[#332C1D] flex items-center justify-center shrink-0">
                <FolderUp className="w-5 h-5 text-[#DFB85B]" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#F5EFE0]">
                  Wgraj obrazek, zdjęcie koszulki z nadrukiem lub stronę katalogu z 5–7 miśkami
                </p>
                <p className="text-[#9A8F73]">
                  AI automatycznie rozpoznaje sam wzór ze zdjęcia (bez tła), projektuje realistyczną figurkę 3D / odzież lub wycina pojedyncze pluszaki 30 / 40 / 200 cm.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer whitespace-nowrap">
                <Upload className="w-4 h-4" />
                {uploadingFiles ? 'Wgrywanie...' : 'Wgraj obrazek / projekt'}
                <input
                  type="file"
                  multiple
                  accept="image/*,.json,application/json"
                  disabled={uploadingFiles}
                  onChange={(e) => {
                    void handleProjectOrGraphicUpload(e.target.files, 'editor');
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#10B981]/60 bg-[#0D1A13] text-[#10B981] hover:bg-[#10B981]/20 cursor-pointer whitespace-nowrap font-semibold">
                <Scissors className="w-4 h-4" />
                Wgraj stronę z 5–7 miśkami
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingFiles || detectingBears}
                  onChange={(e) => {
                    void handleProjectOrGraphicUpload(e.target.files, 'plush_sheet');
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* 1-CLICK AI RECOGNITION & AUTO-DESIGN TRIGGERS */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#262116]">
            <button
              type="button"
              disabled={analyzingPhoto}
              onClick={() => void handleRunAiRecognizeAndDesign('auto_product')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C180E] border border-[#DFB85B]/70 text-[#DFB85B] font-semibold hover:bg-[#DFB85B] hover:text-[#0B0A07] disabled:opacity-45 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {analyzingPhoto ? 'AI rozpoznaje wzór...' : 'AI Rozpoznaj Wzór ze Zdjęcia & Wyizoluj'}
            </button>

            <button
              type="button"
              disabled={analyzingPhoto}
              onClick={() => void handleRunAiRecognizeAndDesign('figurine_3d')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#191E16] border border-[#10B981]/60 text-[#10B981] font-semibold hover:bg-[#10B981] hover:text-[#0B0A07] disabled:opacity-45 cursor-pointer transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {analyzingPhoto ? 'Projektowanie Figurki 3D...' : 'AI Zaprojektuj Figurkę 3D ze Wzoru (Real)'}
            </button>

            <button
              type="button"
              disabled={detectingBears}
              onClick={() => void handleRunAiRecognizeAndDesign('plush_catalog_sheet')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#4D422B] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] disabled:opacity-45 cursor-pointer"
            >
              <Scissors className="w-3.5 h-3.5" />
              {detectingBears ? 'Wykrywanie 5–7 misiów...' : 'Wykryj 5–7 Miśków z Aktywnego Obrazka'}
            </button>
          </div>

          {recognizedMotifNote && (
            <div className="p-3 rounded-lg bg-[#131914] border border-[#10B981]/40 text-[11px] space-y-1">
              <div className="font-mono text-[10px] text-[#10B981]">ROZPOZNANY WZÓR AI:</div>
              <p className="text-[#F5EFE0]">{recognizedMotifNote}</p>
              {figurine3dConcept && (
                <p className="text-[#B4AA8C]">
                  <strong className="text-[#DFB85B]">Projekt Figurki 3D:</strong> {figurine3dConcept}
                </p>
              )}
            </div>
          )}
        </div>

        {/* DETECTED 5-7 PLUSH BEARS FROM CATALOG SHEET (30 / 40 / 200 CM) */}
        {detectedBears.length > 0 && (
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#10B981]/50 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252016] pb-3">
              <div>
                <h4 className="text-sm font-semibold text-[#F5EFE0]">
                  Wykryte Pluszaki z Katalogu ({detectedBears.length} modeli) · Rozmiary 30 / 40 / 200 cm
                </h4>
                <p className="text-[11px] text-[#9A8F73]">
                  Kliknij wybranego misia, aby podejrzeć go w studiu 1:1, lub stwórz wszystkie naraz w Marketplace.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {(
                  [
                    { key: 'cm30', label: '30 cm', priceKey: 'cm30' },
                    { key: 'cm40', label: '40 cm', priceKey: 'cm40' },
                    { key: 'cm200', label: '200 cm', priceKey: 'cm200' },
                  ] as const
                ).map((sz) => (
                  <label
                    key={sz.key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#15120C] border border-[#332C1D] text-[#E4CA86] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={plushSizesEnabled[sz.key]}
                      onChange={(e) => setPlushSizesEnabled((p) => ({ ...p, [sz.key]: e.target.checked }))}
                      className="accent-[#DFB85B]"
                    />
                    <span className="font-mono">{sz.label}</span>
                    <input
                      type="number"
                      min={49}
                      max={9999}
                      value={plushPrices[sz.priceKey]}
                      onChange={(e) => setPlushPrices((p) => ({ ...p, [sz.priceKey]: Number(e.target.value) }))}
                      className="w-14 px-1 py-0.5 rounded bg-[#0B0A07] border border-[#332C1D] font-mono text-[10px] text-[#DFB85B]"
                    />
                    <span className="text-[10px] text-[#9A8F73]">PLN</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {detectedBears.map((bear, idx) => {
                const isActive = activeStandalonePlushUrl === bear.croppedUrl;
                return (
                  <div
                    key={bear.id}
                    className={`rounded-xl border p-2.5 space-y-2 transition-colors ${
                      isActive ? 'border-[#DFB85B] bg-[#19160E]' : 'border-[#332C1D] bg-[#15120C]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectCategory('maskotki');
                        setActiveStandalonePlushUrl(bear.croppedUrl);
                        setProjectTitle(bear.label);
                      }}
                      className="w-full aspect-square rounded-lg overflow-hidden bg-[#0B0A07] border border-[#252016] cursor-pointer"
                    >
                      <img src={bear.croppedUrl} alt={bear.label} className="w-full h-full object-contain" />
                    </button>
                    <input
                      value={bear.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDetectedBears((prev) => prev.map((b, i) => (i === idx ? { ...b, label: val } : b)));
                      }}
                      className="w-full px-2 py-1 rounded bg-[#0B0A07] border border-[#332C1D] text-[11px] font-semibold text-[#F5EFE0]"
                    />
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="text-[#9A8F73] truncate">{bear.colorway}</span>
                      <input
                        type="checkbox"
                        checked={bear.selected}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setDetectedBears((prev) => prev.map((b, i) => (i === idx ? { ...b, selected: checked } : b)));
                        }}
                        className="accent-[#10B981]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={creatingProduct}
                onClick={() => void handleCreateAllDetectedBears()}
                className="inline-flex items-center gap-2 px-4 py-2 font-semibold rounded-lg bg-[#10B981] text-[#0B0A07] hover:bg-[#34D399] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {creatingProduct
                  ? 'Tworzenie pluszaków...'
                  : `Stwórz zaznaczone pluszaki (${detectedBears.filter((b) => b.selected).length}) w 30/40/200 cm`}
              </button>
            </div>
          </div>
        )}

        {/* AI PROMPT & 2-3 VARIANTS GENERATOR */}
        <form onSubmit={(e) => void handleGenerateGraphicAi(e)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Tryb AI</label>
              <select
                value={genMode}
                onChange={(e) => setGenMode(e.target.value as 'image_and_text' | 'text_to_graphic')}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                <option value="image_and_text">Z wgranego obrazka + opis</option>
                <option value="text_to_graphic">Tylko z opisu tekstowego</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Styl wzoru AI</label>
              <select
                value={stylePreset}
                onChange={(e) => setStylePreset(e.target.value)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                {STYLE_PRESETS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Proporcje</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as '1:1' | '4:3' | '3:4')}
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                <option value="1:1">1:1 (Emblemat)</option>
                <option value="4:3">4:3 (Poziomy)</option>
                <option value="3:4">3:4 (Pionowy)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Warianty AI do wyboru</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
                {([1, 2, 3] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setVariantsCount(cnt)}
                    className={`py-1.5 rounded font-mono text-[11px] cursor-pointer ${
                      variantsCount === cnt
                        ? 'bg-[#DFB85B] text-[#0B0A07] font-bold'
                        : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <textarea
            rows={2}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Opisz wzór, przekształcenie lub produkt do zaprojektowania przez AI..."
            className="w-full px-3.5 py-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] leading-relaxed"
          />

          <div className="flex flex-wrap gap-1.5">
            {PROMPT_INSPIRATIONS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setPrompt(idea)}
                className="px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D] text-[11px] text-[#B4AA8C] hover:text-[#DFB85B] hover:border-[#4D422B] cursor-pointer text-left"
              >
                {idea}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              disabled={generatingAi}
              className="inline-flex items-center gap-2 px-5 py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {generatingAi
                ? `Generowanie ${variantsCount} wzorów AI...`
                : `Generuj ${variantsCount} ${variantsCount === 1 ? 'wzór AI' : 'wzory AI'} do wyboru`}
            </button>

            {graphicHistory.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1">
                <span className="text-[11px] text-[#9A8F73] shrink-0">Ostatnie:</span>
                {graphicHistory.map((item, idx) => (
                  <button
                    key={`${item.url.slice(0, 40)}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveSrc(item.url);
                      if (item.url.startsWith('/')) setExportedServerUrl(item.url);
                      setStrokes([]);
                      setSpotMarkers([]);
                    }}
                    title={item.label}
                    className={`w-9 h-9 rounded-lg overflow-hidden border shrink-0 cursor-pointer ${
                      activeSrc === item.url ? 'border-[#DFB85B] ring-1 ring-[#DFB85B]' : 'border-[#332C1D]'
                    }`}
                  >
                    <img src={item.url} alt={item.label} className="w-full h-full object-cover bg-[#0B0A07]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>

        {generatedVariants.length > 0 && (
          <div className="pt-3 border-t border-[#332C1D] grid grid-cols-1 sm:grid-cols-3 gap-3">
            {generatedVariants.map((variant, idx) => {
              const isSelected = activeSrc === variant.imageUrl;
              return (
                <button
                  key={`${variant.imageUrl}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveSrc(variant.imageUrl);
                    setExportedServerUrl(variant.imageUrl);
                    setStrokes([]);
                    setSpotMarkers([]);
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-[#1C180E] border-[#DFB85B] ring-1 ring-[#DFB85B]'
                      : 'bg-[#0F0D09] border-[#332C1D] hover:border-[#DFB85B]/60'
                  }`}
                >
                  <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#332C1D] bg-[#0B0A07] shrink-0">
                    <img src={variant.imageUrl} alt={variant.label} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold text-[#F5EFE0] truncate">{variant.label}</div>
                    <div className={`text-[11px] font-medium ${isSelected ? 'text-[#DFB85B]' : 'text-[#10B981]'}`}>
                      {isSelected ? 'Aktywny' : 'Wybierz wzór'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: EDYTOR GRAFIK, WARSTW I PUNKTOWYCH POPRAWEK (LEFT) + PODGLĄD RZECZYWISTY & STWÓRZ (RIGHT) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: MULTI-LAYER GRAPHIC EDITOR + POINT-BASED SPOT CORRECTION MARKERS */}
        <div className="xl:col-span-6 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#DFB85B]" />
              <div>
                <h3 className="text-base font-semibold text-[#F5EFE0]">
                  Edytor Grafik, Warstw i Poprawek Punktowych
                </h3>
                <p className="text-[#9A8F73]">
                  Kliknij na obrazek w trybie „Znacznik poprawek”, wpisz co poprawić w tym miejscu i uruchom AI.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditorTool('spot_pin')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${
                  editorTool === 'spot_pin'
                    ? 'bg-[#10B981] text-[#0B0A07] font-semibold'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                Znacznik poprawek
              </button>
              <button
                type="button"
                onClick={() => setEditorTool('move')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${
                  editorTool === 'move'
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                Podgląd
              </button>
              <button
                type="button"
                onClick={() => setEditorTool('brush')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${
                  editorTool === 'brush'
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                Pędzel
              </button>
              <button
                type="button"
                onClick={() => setEditorTool('eraser')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md cursor-pointer ${
                  editorTool === 'eraser'
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                Gumka
              </button>
            </div>
          </div>

          {/* Interactive Editor Canvas with Spot-Correction Numbered Pin Overlay */}
          <div className="relative rounded-xl border border-[#332C1D] p-3 flex items-center justify-center bg-[radial-gradient(#262218_1px,transparent_1px)] [background-size:14px_14px] bg-[#0B0A07]">
            <div className="relative w-full max-w-[360px] aspect-square">
              <canvas
                ref={editorCanvasRef}
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                onMouseDown={handleCanvasPointerDown}
                onMouseMove={handleCanvasPointerMove}
                onMouseUp={handleCanvasPointerUp}
                onMouseLeave={handleCanvasPointerUp}
                className={`w-full h-full rounded-lg border border-[#332C1D]/70 ${
                  editorTool === 'move' ? 'cursor-default' : 'cursor-crosshair'
                }`}
              />

              {/* Visual Numbered Pin Markers */}
              {spotMarkers.map((pin) => (
                <div
                  key={pin.id}
                  title={`Punkt #${pin.id}: ${pin.note || 'Wpisz poprawkę poniżej'}`}
                  style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#10B981] text-[#0B0A07] font-mono text-[11px] font-bold flex items-center justify-center ring-2 ring-[#0B0A07] shadow-lg pointer-events-none"
                >
                  {pin.id}
                </div>
              ))}
            </div>

            {strokes.length > 0 && (
              <button
                type="button"
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#15120C] border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                Cofnij
              </button>
            )}
          </div>

          {/* Spot-Correction Text Panel */}
          <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#10B981]/40 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#10B981] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Edytor z tekstu z punktowym znacznikiem poprawek ({spotMarkers.length})
              </span>
              {spotMarkers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSpotMarkers([])}
                  className="text-[11px] text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer"
                >
                  Wyczyść punkty
                </button>
              )}
            </div>

            {spotMarkers.length > 0 && (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {spotMarkers.map((pin) => (
                  <div key={pin.id} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#10B981] text-[#0B0A07] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                      {pin.id}
                    </span>
                    <span className="font-mono text-[10px] text-[#9A8F73] shrink-0 tabular-nums">
                      ({pin.xPct}%,{pin.yPct}%)
                    </span>
                    <input
                      value={pin.note}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSpotMarkers((prev) => prev.map((m) => (m.id === pin.id ? { ...m, note: val } : m)));
                      }}
                      placeholder={`Co poprawić w punkcie #${pin.id}? np. usuń tło / złoty haft...`}
                      className="flex-1 px-2.5 py-1 rounded bg-[#15120C] border border-[#332C1D] text-[#F5EFE0]"
                    />
                    <button
                      type="button"
                      onClick={() => setSpotMarkers((prev) => prev.filter((m) => m.id !== pin.id))}
                      className="p-1 text-[#9A8F73] hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={spotEditGlobalPrompt}
                onChange={(e) => setSpotEditGlobalPrompt(e.target.value)}
                placeholder="Ogólna korekta tekstowa AI np. wytnij tło koszulki i zostaw sam złoty herb..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#15120C] border border-[#332C1D] text-[#F5EFE0]"
              />
              <button
                type="button"
                disabled={applyingSpotEdit}
                onClick={() => void handleApplySpotEdits()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#10B981] text-[#0B0A07] font-semibold hover:bg-[#34D399] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {applyingSpotEdit ? 'Poprawianie AI...' : 'Zastosuj poprawki AI'}
              </button>
            </div>
          </div>

          {(editorTool === 'brush' || editorTool === 'eraser') && (
            <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
              {editorTool === 'brush' && (
                <label className="inline-flex items-center gap-2 text-[#D6CAA8]">
                  Kolor pędzla:
                  <input
                    type="color"
                    value={brushColor}
                    onChange={(e) => setBrushColor(e.target.value)}
                    className="w-7 h-7 rounded bg-transparent border border-[#332C1D] cursor-pointer"
                  />
                </label>
              )}
              <label className="inline-flex items-center gap-2 text-[#D6CAA8] flex-1">
                Rozmiar ({brushSize} px):
                <input
                  type="range"
                  min={2}
                  max={36}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full accent-[#DFB85B]"
                />
              </label>
            </div>
          )}

          {/* Layer 1 Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Skala warstwy 1</span>
                <span className="font-mono text-[#DFB85B] tabular-nums">{scalePct}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={160}
                value={scalePct}
                onChange={(e) => setScalePct(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Obrót</span>
                <span className="font-mono text-[#DFB85B] tabular-nums">{rotationDeg}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={rotationDeg}
                onChange={(e) => setRotationDeg(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Kontrast</span>
                <span className="font-mono text-[#DFB85B] tabular-nums">{contrastPct}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={160}
                value={contrastPct}
                onChange={(e) => setContrastPct(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Oś X</span>
                <span className="font-mono text-[#DFB85B] tabular-nums">{offsetX}px</span>
              </div>
              <input
                type="range"
                min={-120}
                max={120}
                value={offsetX}
                onChange={(e) => setOffsetX(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Oś Y</span>
                <span className="font-mono text-[#DFB85B] tabular-nums">{offsetY}px</span>
              </div>
              <input
                type="range"
                min={-120}
                max={120}
                value={offsetY}
                onChange={(e) => setOffsetY(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[#B4AA8C]">
                <span>Krycie</span>
                <span className="font-mono text-[#DFB85B] tabular-nums">{opacityPct}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={100}
                value={opacityPct}
                onChange={(e) => setOpacityPct(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </div>
          </div>

          {/* Layer 2 + Background Removal + Stamp */}
          <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#E4CA86] font-semibold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Warstwa 2: Dodatkowy emblemat / naszywka
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#15120C] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] cursor-pointer">
                  <Upload className="w-3 h-3" />
                  Dodaj z dysku
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleProjectOrGraphicUpload(e.target.files, 'overlay');
                      e.target.value = '';
                    }}
                  />
                </label>
                {!overlaySrc ? (
                  <button
                    type="button"
                    onClick={() => setOverlaySrc(ASSETS.brandLogo)}
                    className="px-2.5 py-1 rounded border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                  >
                    Logo DCD
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOverlaySrc('')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-500/40 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Usuń
                  </button>
                )}
              </div>
            </div>

            {overlaySrc && (
              <div className="grid grid-cols-4 gap-2">
                <label className="text-[10px] text-[#9A8F73]">
                  Skala ({overlayScalePct}%)
                  <input
                    type="range"
                    min={15}
                    max={90}
                    value={overlayScalePct}
                    onChange={(e) => setOverlayScalePct(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </label>
                <label className="text-[10px] text-[#9A8F73]">
                  X ({overlayOffsetX})
                  <input
                    type="range"
                    min={-160}
                    max={160}
                    value={overlayOffsetX}
                    onChange={(e) => setOverlayOffsetX(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </label>
                <label className="text-[10px] text-[#9A8F73]">
                  Y ({overlayOffsetY})
                  <input
                    type="range"
                    min={-160}
                    max={160}
                    value={overlayOffsetY}
                    onChange={(e) => setOverlayOffsetY(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </label>
                <label className="text-[10px] text-[#9A8F73]">
                  Krycie ({overlayOpacityPct}%)
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={overlayOpacityPct}
                    onChange={(e) => setOverlayOpacityPct(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-2 text-[#F5EFE0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={chromaKeyEnabled}
                  onChange={(e) => setChromaKeyEnabled(e.target.checked)}
                />
                <span>Wytnij tło (białe / czarne)</span>
              </label>
              {chromaKeyEnabled && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#9A8F73]">Próg:</span>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    value={chromaThreshold}
                    onChange={(e) => setChromaThreshold(Number(e.target.value))}
                    className="flex-1 accent-[#DFB85B]"
                  />
                  <span className="font-mono text-[11px] text-[#DFB85B] tabular-nums">{chromaThreshold}</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Barwienie z palety</label>
              <div className="flex items-center gap-1.5">
                <select
                  value={tintMode}
                  onChange={(e) => setTintMode(e.target.value as typeof tintMode)}
                  className="flex-1 px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                >
                  <option value="original">Oryginał</option>
                  <option value="gold">Złoto ({brandSpec.accentColorHex})</option>
                  <option value="ivory">Piasek ({brandSpec.secondaryColorHex})</option>
                  <option value="custom">Własny HEX</option>
                </select>
                {tintMode === 'custom' && (
                  <input
                    type="color"
                    value={customTintHex}
                    onChange={(e) => setCustomTintHex(e.target.value)}
                    className="w-8 h-8 rounded bg-transparent border border-[#332C1D] cursor-pointer"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-2">
            <div className="flex items-center gap-1.5 text-[#E4CA86] font-semibold">
              <TypeIcon className="w-3.5 h-3.5" />
              <span>Warstwa 3: Napis / Stempel kolekcji</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                value={stampText}
                onChange={(e) => setStampText(e.target.value)}
                placeholder="np. DCD // DELTA 01"
                className="sm:col-span-5 px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
              <select
                value={stampPosition}
                onChange={(e) => setStampPosition(e.target.value as 'bottom' | 'top' | 'none')}
                className="sm:col-span-3 px-2 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#D6CAA8]"
              >
                <option value="none">Ukryty (czysty wzór)</option>
                <option value="bottom">Dół</option>
                <option value="top">Góra</option>
              </select>
              <select
                value={stampFont}
                onChange={(e) => setStampFont(e.target.value as 'stencil' | 'mono' | 'sans')}
                className="sm:col-span-2 px-2 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#D6CAA8]"
              >
                <option value="stencil">Stencil</option>
                <option value="mono">Mono</option>
                <option value="sans">Sans</option>
              </select>
              <input
                type="color"
                value={stampColor}
                onChange={(e) => setStampColor(e.target.value)}
                className="sm:col-span-2 w-full h-8 p-0.5 bg-[#15120C] border border-[#332C1D] rounded cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                setScalePct(88);
                setRotationDeg(0);
                setOffsetX(0);
                setOffsetY(0);
                setOpacityPct(100);
                setContrastPct(108);
                setTintMode('original');
                setOverlaySrc('');
                setStrokes([]);
                setSpotMarkers([]);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resetuj warstwy
            </button>

            <button
              type="button"
              disabled={savingPng}
              onClick={() => void saveEditedCanvasToServer()}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {savingPng ? 'Zapisywanie PNG...' : 'Zapisz warstwę PNG'}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: REALISTIC PRODUCT PREVIEW + SUB-MODEL CUTS + "STWÓRZ" */}
        <div className="xl:col-span-6 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-4">
            <div>
              <h3 className="text-base font-semibold text-[#F5EFE0]">
                Podgląd Rzeczywisty Produktu &amp; Dobór Modelu
              </h3>
              <p className="text-[#9A8F73]">
                Realistyczna prezentacja 3D / 1:1, wybór kroju (np. bez kaptura, cargo, bomberka) i przycisk Stwórz.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
              <button
                type="button"
                onClick={() => setPreviewMode('product')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                  previewMode === 'product'
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#D6CAA8] hover:text-[#F5EFE0]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Produkt 3D
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('project')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                  previewMode === 'project'
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#D6CAA8] hover:text-[#F5EFE0]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Gotowy Projekt
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('catalog')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                  previewMode === 'catalog'
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#D6CAA8] hover:text-[#F5EFE0]'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                Kolekcja ({MARKETPLACE_GENERATOR_CATEGORIES.length})
              </button>
            </div>
          </div>

          {/* 13 Separated Marketplace Categories */}
          <div className="flex flex-wrap gap-1.5">
            {MARKETPLACE_GENERATOR_CATEGORIES.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectCategory(tab.id)}
                className={`px-2.5 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  productType === tab.id
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
                }`}
              >
                {tab.shortLabel}
              </button>
            ))}
          </div>

          {/* Sub-Model / Cut Selectors (Hood/Crewneck, Cargo/Sweats/Jeans, Windbreaker/Bomber/Transitional, 30/40/200cm) */}
          {activeCategoryMeta.subModels && activeCategoryMeta.subModels.length > 0 && (
            <div className="p-3 rounded-xl bg-[#0F0D09] border border-[#4D422B] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#DFB85B]">
                  Wybór modelu / kroju ({activeCategoryMeta.shortLabel}):
                </span>
                <span className="text-[11px] text-[#10B981] font-medium">{activeSubModel}</span>
              </div>

              {productType === 'maskotki' ? (
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { key: 'cm30', label: '30 cm', price: plushPrices.cm30 },
                      { key: 'cm40', label: '40 cm', price: plushPrices.cm40 },
                      { key: 'cm200', label: '200 cm Kolekcjonerska', price: plushPrices.cm200 },
                    ] as const
                  ).map((sz) => (
                    <label
                      key={sz.key}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer ${
                        plushSizesEnabled[sz.key]
                          ? 'border-[#DFB85B] bg-[#1C180E] text-[#F5EFE0]'
                          : 'border-[#332C1D] bg-[#15120C] text-[#9A8F73]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={plushSizesEnabled[sz.key]}
                        onChange={(e) => setPlushSizesEnabled((p) => ({ ...p, [sz.key]: e.target.checked }))}
                        className="accent-[#DFB85B]"
                      />
                      <span className="font-medium">{sz.label}</span>
                      <span className="font-mono text-[10px] text-[#DFB85B]">{sz.price} PLN</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeCategoryMeta.subModels.map((modelLabel) => {
                    const selected = activeSubModel === modelLabel;
                    return (
                      <button
                        key={modelLabel}
                        type="button"
                        onClick={() => handleSelectSubModel(productType, modelLabel)}
                        className={`px-3 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#10B981] border-[#10B981] text-[#0B0A07] font-semibold'
                            : 'bg-[#15120C] border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]'
                        }`}
                      >
                        {modelLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Fabric Color, Placement Zone & Realistic AI Render Action */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[#9A8F73]">Kolor:</span>
              {GARMENT_COLORS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  title={c.name}
                  onClick={() => setGarmentColor(c)}
                  className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                    garmentColor.hex === c.hex ? 'border-[#DFB85B] scale-110' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <span className="font-mono text-[10px] text-[#D6CAA8] ml-1">{garmentColor.name}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {activeCategoryMeta.supportsZones && (
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'front_chest', label: 'Przód' },
                      { id: 'back_full', label: 'Plecy' },
                      { id: 'sleeve_nfc', label: 'NFC' },
                    ] as const
                  ).map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setPlacementZone(z.id)}
                      className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                        placementZone === z.id
                          ? 'bg-[#1F241B] text-[#DFB85B] border border-[#DFB85B]/60'
                          : 'text-[#9A8F73] hover:text-[#F5EFE0]'
                      }`}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={renderingRealisticCat}
                onClick={() => void handleGenerateRealisticMockup()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1C180E] border border-[#DFB85B]/60 text-[11px] font-semibold text-[#DFB85B] hover:bg-[#DFB85B] hover:text-[#0B0A07] cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                {renderingRealisticCat ? 'Render AI...' : 'Render Rzeczywisty AI'}
              </button>
            </div>
          </div>

          {previewMode === 'product' && (
            <>
              <StudioProduct3DVisualizer
                productType={productType}
                subModel={activeSubModel}
                categoryLabel={activeCategoryMeta.label}
                sizeCmLabel={activeCategoryMeta.sizeCm}
                placementZone={placementZone}
                fabricHex={garmentColor.hex}
                isLightFabric={garmentColor.isLight}
                accentHex={brandSpec.accentColorHex}
                showTechnicalGuides={showTechnicalGuides}
                seamOffsetMm={nfcSeamOffsetMm}
                stitchSpacingMm={brandSpec.stitchSpacingMm}
                composedPreviewUrl={composedPreviewUrl}
                realisticRenderUrl={realisticRendersByCat[productType] || null}
                standalonePlushUrl={productType === 'maskotki' ? activeStandalonePlushUrl || null : null}
                mockupPrintScale={mockupPrintScale}
                mockupOffsetX={mockupOffsetX}
                mockupOffsetY={mockupOffsetY}
                onPrintDragStart={handlePrintDragStart}
              />

              {/* Print Size & Offset + Quick STWÓRZ Bar */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[#B4AA8C]">
                    <span>Skala nadruku</span>
                    <span className="font-mono text-[#DFB85B] tabular-nums">{mockupPrintScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={145}
                    value={mockupPrintScale}
                    onChange={(e) => setMockupPrintScale(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[#B4AA8C]">
                    <span>Oś X</span>
                    <span className="font-mono text-[#DFB85B] tabular-nums">{mockupOffsetX}</span>
                  </div>
                  <input
                    type="range"
                    min={-65}
                    max={65}
                    value={mockupOffsetX}
                    onChange={(e) => setMockupOffsetX(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[#B4AA8C]">
                    <span>Oś Y</span>
                    <span className="font-mono text-[#DFB85B] tabular-nums">{mockupOffsetY}</span>
                  </div>
                  <input
                    type="range"
                    min={-65}
                    max={65}
                    value={mockupOffsetY}
                    onChange={(e) => setMockupOffsetY(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </div>
              </div>
            </>
          )}

          {previewMode === 'project' && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-6 bg-[#16181A] border border-[#4D422B] rounded-xl overflow-hidden">
                <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#101113]">
                  <div className="space-y-1">
                    <CollectionMiniMockup1to1
                      productType={productType}
                      subModel={activeSubModel}
                      fabricHex={garmentColor.hex}
                      isLightFabric={garmentColor.isLight}
                      accentHex={brandSpec.accentColorHex}
                      composedPreviewUrl={composedPreviewUrl}
                      realisticRenderUrl={realisticRendersByCat[productType] || null}
                      standalonePlushUrl={productType === 'maskotki' ? activeStandalonePlushUrl || null : null}
                      isBackView={false}
                    />
                    <div className="text-center font-mono text-[9px] text-[#9A8F73]">PRZÓD</div>
                  </div>
                  <div className="space-y-1">
                    <CollectionMiniMockup1to1
                      productType={productType}
                      subModel={activeSubModel}
                      fabricHex={garmentColor.hex}
                      isLightFabric={garmentColor.isLight}
                      accentHex={brandSpec.accentColorHex}
                      composedPreviewUrl={composedPreviewUrl}
                      realisticRenderUrl={realisticRendersByCat[productType] || null}
                      standalonePlushUrl={productType === 'maskotki' ? activeStandalonePlushUrl || null : null}
                      isBackView={true}
                    />
                    <div className="text-center font-mono text-[9px] text-[#9A8F73]">TYŁ</div>
                  </div>
                </div>

                <div className="p-4 space-y-2 border-t border-[#332C1D]">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#9A8F73]">
                    <span className="truncate">
                      {activeCategoryMeta.label} {activeSubModel ? `· ${activeSubModel}` : ''}
                    </span>
                    <span className="font-mono text-[#DFB85B] shrink-0">{projectSku}</span>
                  </div>
                  <h4 className="text-sm font-semibold text-[#F5EFE0] leading-snug">{projectTitle}</h4>
                  <p className="text-[11px] text-[#B4AA8C] line-clamp-2">
                    {activeCategoryMeta.badgeNote} · {activeCategoryMeta.defaultMaterials}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-[#9A8F73] pt-0.5">
                    <span>Eko szycie na zamówienie</span>
                    {autoAttachNfcModule && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#10B981] inline-flex items-center gap-1">
                          <Nfc className="w-3 h-3" />
                          {nfcChipModel}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="pt-2 border-t border-[#1E1A11] flex items-center justify-between">
                    <span className="font-mono text-base font-bold text-[#F5EFE0] tabular-nums">
                      {projectPricePln} PLN
                    </span>
                    <span className="font-mono text-[11px] text-[#DFB85B] tabular-nums">
                      +{Math.max(40, Math.round((projectPricePln || 150) * 0.5))} $DCD · 12% gad
                    </span>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4">
                <p className="font-semibold text-[#E4CA86]">Parametry Gotowego Produktu</p>
                <input
                  maxLength={140}
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="Nazwa produktu"
                  className="w-full px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    maxLength={40}
                    value={projectSku}
                    onChange={(e) => setProjectSku(e.target.value.toUpperCase())}
                    placeholder="SKU"
                    className="w-full px-2.5 py-1.5 font-mono bg-[#15120C] border border-[#332C1D] rounded text-[#DFB85B]"
                  />
                  <input
                    type="number"
                    min={19}
                    max={50000}
                    value={projectPricePln}
                    onChange={(e) => setProjectPricePln(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 font-mono bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                  />
                </div>
                <input
                  maxLength={80}
                  value={projectDropName}
                  onChange={(e) => setProjectDropName(e.target.value)}
                  placeholder="Seria / Drop"
                  className="w-full px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                />
                {reptiles.length > 0 && (
                  <select
                    value={projectReptileCode}
                    onChange={(e) => setProjectReptileCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                  >
                    <option value="">Bez przypisanego gada</option>
                    {reptiles.map((r) => (
                      <option key={r.id} value={r.code}>
                        {r.code} · {r.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="inline-flex items-center gap-1.5 text-[#D6CAA8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projectIncludesNfc}
                      onChange={(e) => setProjectIncludesNfc(e.target.checked)}
                      className="accent-[#DFB85B]"
                    />
                    Chip NFC / DPP
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[#D6CAA8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projectActiveInShop}
                      onChange={(e) => setProjectActiveInShop(e.target.checked)}
                      className="accent-[#DFB85B]"
                    />
                    Aktywny w sklepie
                  </label>
                </div>
              </div>
            </div>
          )}

          {previewMode === 'catalog' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {MARKETPLACE_GENERATOR_CATEGORIES.map((cat) => {
                const selected = productType === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      handleSelectCategory(cat.id);
                      setPreviewMode('product');
                    }}
                    className={`p-2.5 rounded-xl border transition-colors text-left space-y-1.5 cursor-pointer ${
                      selected
                        ? 'border-[#DFB85B] bg-[#19160E]'
                        : 'border-[#332C1D] bg-[#0F0D09] hover:border-[#4D422B]'
                    }`}
                  >
                    <CollectionMiniMockup1to1
                      productType={cat.id}
                      subModel={subModels[cat.id]}
                      fabricHex={garmentColor.hex}
                      isLightFabric={garmentColor.isLight}
                      accentHex={brandSpec.accentColorHex}
                      composedPreviewUrl={composedPreviewUrl}
                      realisticRenderUrl={realisticRendersByCat[cat.id] || null}
                    />
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[11px] text-[#F5EFE0] truncate">{cat.shortLabel}</span>
                      <span className="font-mono text-[10px] text-[#DFB85B] shrink-0 tabular-nums">
                        {cat.defaultPricePln} PLN
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* MAIN "STWÓRZ" + TECHNICAL GUIDES + ASSIGN TO EXISTING */}
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#10B981]/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTechnicalGuides((v) => !v)}
                  className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                    showTechnicalGuides
                      ? 'border-[#10B981]/60 bg-[#0D1A13] text-[#10B981]'
                      : 'border-[#332C1D] bg-[#15120C] text-[#9A8F73]'
                  }`}
                >
                  Siatka &amp; NFC
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMockupPng}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Pobierz PNG
                </button>
              </div>

              {onCreateProductFromStudio && (
                <button
                  type="button"
                  disabled={creatingProduct}
                  onClick={() => void handleCreateSingleProduct()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 font-semibold rounded-xl bg-[#10B981] text-[#0B0A07] hover:bg-[#34D399] disabled:opacity-45 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {creatingProduct ? 'Tworzenie...' : `Stwórz (${activeCategoryMeta.shortLabel})`}
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#252016]">
              <select
                value={targetAssignProductId}
                onChange={(e) => setTargetAssignProductId(e.target.value)}
                className="flex-1 px-3 py-1.5 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                {products.length === 0 ? (
                  <option value="">Brak produktów w katalogu</option>
                ) : (
                  products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name} ({CATEGORY_LABELS[p.category]})
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={assigningToProduct || !targetAssignProductId}
                onClick={() => void handleAssignToCatalogProduct()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 font-semibold rounded-lg border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {assigningToProduct ? 'Zapisywanie...' : 'Nadpisz wybrany produkt'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: PODGLĄD GOTOWEGO PROJEKTU — OFFICIAL SHOWCASE BOARDS + 13 CATEGORIES */}
      <CollectionPresentationBoard
        activeCategory={productType}
        activeCategoryLabel={activeCategoryMeta.label}
        activeSubModel={activeSubModel}
        activeColor={garmentColor}
        projectTitle={projectTitle}
        projectDropName={projectDropName}
        projectPricePln={projectPricePln}
        projectSku={projectSku}
        accentHex={brandSpec.accentColorHex}
        composedPreviewUrl={composedPreviewUrl}
        realisticRendersByCat={realisticRendersByCat}
        standalonePlushUrl={activeStandalonePlushUrl || null}
        plushPrices={plushPrices}
        nfcLabelText={nfcLabelText}
        nfcChipModel={nfcChipModel}
        nfcSeamOffsetMm={nfcSeamOffsetMm}
        stampText={stampText}
        onSelectColor={setGarmentColor}
        onSelectCategoryAndCut={(cat, cut) => {
          handleSelectCategory(cat);
          if (cut) handleSelectSubModel(cat, cut);
          setPreviewMode('product');
        }}
        onCreateCategory={onCreateProductFromStudio ? (cat) => void handleCreateSingleProduct(cat) : undefined}
      />

      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#10B981]">
              Wszystkie {MARKETPLACE_GENERATOR_CATEGORIES.length} Kategorii Marketplace · Szybki Podgląd 1:1 &amp; Tworzenie Produktu
            </p>
            <h3 className="text-lg font-semibold text-[#F5EFE0]">
              Siatka Produkcyjna Każdej Kategorii z Twoim Wzorem
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#B4AA8C]">
            Baza: {garmentColor.name} · Aktywna metka: {nfcChipModel}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {MARKETPLACE_GENERATOR_CATEGORIES.map((cat) => {
            const isActive = productType === cat.id;
            const cut = subModels[cat.id] || cat.subModels?.[0];
            return (
              <div
                key={cat.id}
                className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2.5 transition-colors ${
                  isActive ? 'bg-[#1B170D] border-[#DFB85B]' : 'bg-[#0F0D09] border-[#332C1D]'
                }`}
              >
                <div className="space-y-2">
                  <CollectionMiniMockup1to1
                    productType={cat.id}
                    subModel={cut}
                    fabricHex={garmentColor.hex}
                    isLightFabric={garmentColor.isLight}
                    accentHex={brandSpec.accentColorHex}
                    composedPreviewUrl={composedPreviewUrl}
                    realisticRenderUrl={realisticRendersByCat[cat.id] || null}
                    standalonePlushUrl={cat.id === 'maskotki' ? activeStandalonePlushUrl || null : null}
                  />
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[12px] text-[#F5EFE0] truncate">{cat.shortLabel}</div>
                    {cut && <div className="text-[10px] text-[#10B981] truncate">{cut}</div>}
                    <div className="font-mono text-[11px] font-bold text-[#DFB85B] tabular-nums">
                      {cat.defaultPricePln} PLN
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectCategory(cat.id);
                      setPreviewMode('product');
                    }}
                    className="flex-1 py-1.5 px-2 rounded bg-[#15120C] border border-[#332C1D] text-[10px] font-medium text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                  >
                    Podgląd
                  </button>
                  {onCreateProductFromStudio && (
                    <button
                      type="button"
                      disabled={creatingProduct}
                      onClick={() => void handleCreateSingleProduct(cat.id)}
                      className="py-1.5 px-2 rounded bg-[#10B981]/15 border border-[#10B981]/40 text-[10px] font-semibold text-[#10B981] hover:bg-[#10B981] hover:text-[#0B0A07] cursor-pointer"
                    >
                      Stwórz
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 4: INTEGRATED MODUŁ METEK + AUTOMATYZACJA SZWALNI (JEDNO ZBIORCZE ZLECENIE) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* MODUŁ METEK */}
        <div className="xl:col-span-5 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-[#332C1D] pb-3">
            <Tag className="w-4 h-4 text-[#DFB85B]" />
            <div>
              <h3 className="text-base font-semibold text-[#F5EFE0]">
                Moduł Metek Tkanych &amp; Chipów NFC
              </h3>
              <p className="text-[#9A8F73]">
                Automatycznie dopinany do każdego stworzonego produktu i zlecenia szwalniczego.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Kod serii metki</label>
              <input
                value={nfcCode}
                onChange={(e) => setNfcCode(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#DFB85B]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Odstęp od szwu (mm)</label>
              <input
                type="number"
                min={1}
                max={200}
                value={nfcSeamOffsetMm}
                onChange={(e) => setNfcSeamOffsetMm(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[#B4AA8C]">Napis na metce / haften konopny</label>
              <input
                value={nfcLabelText}
                onChange={(e) => setNfcLabelText(e.target.value)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Chip NFC</label>
              <select
                value={nfcChipModel}
                onChange={(e) => setNfcChipModel(e.target.value as NfcTagDesign['chipModel'])}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                <option value="NTAG 424 DNA">NTAG 424 DNA</option>
                <option value="NTAG 216">NTAG 216</option>
                <option value="MIFARE Ultralight">MIFARE Ultralight</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Technika wykonania</label>
              <select
                value={nfcTechnique}
                onChange={(e) => setNfcTechnique(e.target.value as NfcTagDesign['craftTechnique'])}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                <option value="tkana_metka_konopna">Tkana metka konopna</option>
                <option value="tloczenie_3d">Tłoczenie 3D</option>
                <option value="grawer_laserowy">Grawer laserowy</option>
                <option value="odlew_mosiezny">Odlew mosiężny</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-[#D6CAA8] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={autoAttachNfcModule}
              onChange={(e) => setAutoAttachNfcModule(e.target.checked)}
              className="accent-[#10B981]"
            />
            <span>Automatycznie wszyj tę metkę + NFC przy każdym przycisku „Stwórz”</span>
          </label>

          <button
            type="button"
            disabled={savingNfcLabel}
            onClick={() => void handleDispatchNfcLabelsOnly()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DFB85B] text-[#DFB85B] font-semibold hover:bg-[#DFB85B] hover:text-[#0B0A07] cursor-pointer transition-colors"
          >
            <Nfc className="w-4 h-4" />
            {savingNfcLabel ? 'Wysyłanie do pracowni metek...' : 'Zapisz i wyślij specyfikację samych metek NFC'}
          </button>

          {nfcTagDesigns.length > 0 && (
            <div className="pt-2 border-t border-[#252016] space-y-1.5 max-h-28 overflow-y-auto">
              {nfcTagDesigns.slice(0, 3).map((d) => (
                <div key={d.id} className="flex items-center justify-between text-[10px] text-[#9A8F73]">
                  <span className="font-mono text-[#E4CA86] truncate">{d.designCode} · {d.chipModel}</span>
                  <span className="text-[#10B981] shrink-0">{d.lastOrderRef || d.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AUTOMATYZACJA BAZY SZWALNI & JEDNO ZBIORCZE ZLECENIE */}
        <div className="xl:col-span-7 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-[#332C1D] pb-3">
            <Factory className="w-4 h-4 text-[#10B981]" />
            <div>
              <h3 className="text-base font-semibold text-[#F5EFE0]">
                Automatyczny Dobór Szwalni z Bazy · 1 Zbiorcze Zlecenie
              </h3>
              <p className="text-[#9A8F73]">
                System przegląda bazę producentów i grupuje odzież (bluzy, koszulki, spodnie, kurtki, czapki) na jednym wspólnym zleceniu dla jednej szwalni, integrując pozostałych wykonawców automatycznie.
              </p>
            </div>
          </div>

          {/* Toggle categories included in the automated factory consolidation */}
          <div className="space-y-1.5">
            <span className="text-[#B4AA8C] font-medium">Wybierz produkty do włączenia w automatyczną produkcję:</span>
            <div className="flex flex-wrap gap-1.5">
              {MARKETPLACE_GENERATOR_CATEGORIES.map((cat) => {
                const included = autoOrderCategories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setAutoOrderCategories((prev) =>
                        prev.includes(cat.id) ? prev.filter((c) => c !== cat.id) : [...prev, cat.id]
                      )
                    }
                    className={`px-2.5 py-1 rounded-md border text-[11px] cursor-pointer transition-colors ${
                      included
                        ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981] font-semibold'
                        : 'bg-[#0F0D09] border-[#332C1D] text-[#9A8F73]'
                    }`}
                  >
                    {included ? '✓ ' : ''}
                    {cat.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Consolidation Preview */}
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase text-[#DFB85B]">
              Wykryty plan z bazy producentów ({consolidatedWorkshopPlan.length}{' '}
              {consolidatedWorkshopPlan.length === 1 ? 'zbiorcze zlecenie' : 'zintegrowane zlecenia'}):
            </div>
            {consolidatedWorkshopPlan.map((group) => (
              <div
                key={group.providerKey}
                className="p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[#F5EFE0]">{group.factoryName}</div>
                  <div className="text-[11px] text-[#E4CA86]">
                    Szyje / realizuje razem:{' '}
                    {group.categories
                      .map((c) => {
                        const meta = MARKETPLACE_GENERATOR_CATEGORIES.find((m) => m.id === c);
                        const cut = subModels[c];
                        return cut ? `${meta?.shortLabel} (${cut.split('(')[0].trim()})` : meta?.shortLabel;
                      })
                      .join(', ')}
                  </div>
                </div>
                <span className="font-mono text-[10px] px-2 py-1 rounded bg-[#15120C] border border-[#10B981]/40 text-[#10B981] shrink-0">
                  1 ZLECENIE ZBIORCZE
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={dispatchingConsolidated || autoOrderCategories.length === 0}
            onClick={() => void handleSmartAutoConsolidateAndDispatch()}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 font-semibold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {dispatchingConsolidated
              ? 'Konsolidacja i wysyłka zleceń do szwalni...'
              : `Stwórz ${autoOrderCategories.length} produktów i wyślij automatycznie (${consolidatedWorkshopPlan.length} ${
                  consolidatedWorkshopPlan.length === 1 ? 'zbiorcze zlecenie' : 'zlecenia'
                } + metki)`}
          </button>

          {lastDispatchedBatchSummary.length > 0 && (
            <div className="p-3 rounded-xl bg-[#0D1A13] border border-[#10B981]/50 space-y-1 text-[11px]">
              <div className="font-mono text-[10px] text-[#10B981]">WYSŁANO ZLECENIA PRODUKCYJNE:</div>
              {lastDispatchedBatchSummary.map((row) => (
                <div key={row.providerKey} className="text-[#F5EFE0]">
                  • <strong>{row.factoryName}</strong> → Ref:{' '}
                  <span className="font-mono text-[#DFB85B]">{row.batchRef}</span> (
                  {row.categories.map((c) => CATEGORY_LABELS[c]).join(', ')})
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Fingerprint,
  Leaf,
  MapPin,
  Nfc,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { resolveProductVariantPrice, useApp } from '../context/AppContext';
import { normalizeNfcUid } from '../lib/cryptoDpp';
import type { GenderAgeGroup, PhygitalCard, Product, ProductCategory } from '../types';
import {
  ACTIVE_MARKETPLACE_CATEGORIES,
  CATEGORY_LABELS,
  FULFILLMENT_LABELS,
  GENDER_AGE_LABELS,
} from '../types';
import { SafeImage } from './SafeImage';
import { DCD_BRAND_STANDARD } from '../data/seedData';
import { catLabel, formatPrice, T, useMarketPrefs } from '../lib/marketPrefs';
import { CROCODILE_SPECIES_GALLERY } from '../data/crocodileSpeciesGallery';

const ALL_CATEGORIES: ProductCategory[] = ACTIVE_MARKETPLACE_CATEGORIES;

const AGE_18_STORAGE_KEY = 'dcd_age_18_verified';

const PAIRING_ITEM_OPTIONS = [
  { id: 'hoodie', label: 'Bluza streetwearowa' },
  { id: 'tee', label: 'Koszulka oversize' },
  { id: 'card', label: 'Karta kolekcjonerska' },
  { id: 'gadget', label: 'Gadżet kolekcjonerski / Figurka 3D' },
  { id: 'accessories', label: 'Akcesoria / Czapka' },
] as const;

type PairingItemType = (typeof PAIRING_ITEM_OPTIONS)[number]['id'];

export const MarketplaceView: React.FC = () => {
  const {
    user,
    signInWithGoogle,
    products,
    addToCart,
    cartCount,
    setCartOpen,
    jumpToReptileOnMap,
    claimPhygitalCard,
    unclaimedPhygitalCards,
    myPhygitalCards,
    setView,
    pushToast,
  } = useApp();

  const { lang, currency } = useMarketPrefs();
  const t = T[lang];
  const [category, setCategory] = useState<'all' | ProductCategory>('all');
  const [subFilter, setSubFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | GenderAgeGroup>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [paintColorFilter, setPaintColorFilter] = useState<string>('all');
  const [paintUsageFilter, setPaintUsageFilter] = useState<string>('all');
  const [dropFilter, setDropFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [pdpActiveImage, setPdpActiveImage] = useState<string>('');
  const [cardVariants, setCardVariants] = useState<Record<string, string>>({});
  const [visibleCount, setVisibleCount] = useState(48);

  // Phygital NFC / DPP pairing panel state
  const pairSectionRef = useRef<HTMLDivElement | null>(null);
  const [pairOpen, setPairOpen] = useState(false);
  const [pairItemType, setPairItemType] = useState<PairingItemType>('hoodie');
  const [pairNfcInput, setPairNfcInput] = useState('');
  const [pairBusy, setPairBusy] = useState(false);
  const [pairError, setPairError] = useState('');
  const [pairedCard, setPairedCard] = useState<PhygitalCard | null>(null);
  const webNfcAvailable = typeof window !== 'undefined' && 'NDEFReader' in window;

  const inferPairingItemType = (product: Product): PairingItemType => {
    const hay = `${product.name} ${product.subCategory || ''} ${CATEGORY_LABELS[product.category]}`.toLowerCase();
    if (hay.includes('bluza') || hay.includes('hoodie') || hay.includes('kurtka')) return 'hoodie';
    if (hay.includes('koszulk') || hay.includes('t-shirt') || hay.includes('tee')) return 'tee';
    if (hay.includes('kart') || product.category === 'phygital') return 'card';
    if (
      product.category === 'figurki_3d' ||
      product.category === 'maskotki' ||
      product.category === 'upominki' ||
      hay.includes('figurk') ||
      hay.includes('maskotk') ||
      hay.includes('gadżet')
    ) {
      return 'gadget';
    }
    return 'accessories';
  };

  const handlePairSubmit = async (rawUid: string) => {
    setPairError('');
    setPairedCard(null);
    if (!user) {
      setPairError('Zaloguj się przez Google, aby przypisać fizyczny produkt NFC / DPP do swojego konta.');
      return;
    }
    const clean = normalizeNfcUid(rawUid);
    if (!clean) {
      setPairError('Podaj kod UID chipu NFC lub numer seryjny DPP (np. NFC-DC-2026-001).');
      return;
    }
    const itemLabel = PAIRING_ITEM_OPTIONS.find((o) => o.id === pairItemType)?.label || 'Produkt Phygital';
    setPairBusy(true);
    try {
      const card = await claimPhygitalCard(clean);
      setPairedCard(card);
      setPairNfcInput('');
      pushToast('Zakup Phygital sparowany', `${itemLabel} → ${card.serialNumber} (DPP)`, 'success');
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Nie udało się sparować chipu NFC.');
    } finally {
      setPairBusy(false);
    }
  };

  const handleScanWebNfc = async () => {
    setPairError('');
    if (!user) {
      setPairError('Najpierw zaloguj się przez Google, aby aktywować chip NFC.');
      return;
    }
    if (!webNfcAvailable) {
      setPairError('Skaner Web NFC działa w Chrome na Androidzie. Wpisz kod UID z metki lub karty ręcznie.');
      return;
    }
    try {
      setPairBusy(true);
      const NdefCtor = (window as unknown as {
        NDEFReader: new () => {
          scan: () => Promise<void>;
          addEventListener: (
            t: 'reading' | 'readingerror',
            cb: (ev: { serialNumber?: string; message?: { records?: Array<{ recordType: string; data?: DataView }> } }) => void
          ) => void;
        };
      }).NDEFReader;
      const reader = new NdefCtor();
      await reader.scan();
      reader.addEventListener('reading', (ev) => {
        let extracted = ev.serialNumber || '';
        const textRec = ev.message?.records?.find((r) => r.recordType === 'text' && r.data);
        if (textRec?.data) {
          extracted = new TextDecoder().decode(textRec.data.buffer);
        }
        if (extracted) {
          void handlePairSubmit(extracted);
        } else {
          setPairBusy(false);
          setPairError('Nie udało się odczytać identyfikatora z tagu NFC.');
        }
      });
      reader.addEventListener('readingerror', () => {
        setPairBusy(false);
        setPairError('Błąd odczytu NFC — zbliż metkę lub kartę ponownie.');
      });
    } catch (err) {
      setPairBusy(false);
      setPairError(err instanceof Error ? err.message : 'Brak dostępu do czytnika Web NFC.');
    }
  };

  const openPairingFromProduct = (product: Product) => {
    setPairItemType(inferPairingItemType(product));
    setSelectedProduct(null);
    setPairOpen(true);
    setPairError('');
    setTimeout(() => {
      pairSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  // 18+ Age Gate state for Akcesoria dla Palaczy
  const [ageVerified, setAgeVerified] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.sessionStorage.getItem(AGE_18_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [ageGateOpen, setAgeGateOpen] = useState(false);

  const activeProducts = useMemo(() => products.filter((p) => p.isActive), [products]);

  const drops = useMemo(
    () => Array.from(new Set(activeProducts.map((p) => p.dropName))).sort((a, b) => a.localeCompare(b, 'pl')),
    [activeProducts]
  );

  const collections = useMemo(
    () =>
      Array.from(new Set(activeProducts.map((p) => p.collection).filter(Boolean) as string[])).sort((a, b) =>
        a.localeCompare(b, 'pl')
      ),
    [activeProducts]
  );

  const paintColors = useMemo(
    () =>
      Array.from(
        new Set(
          activeProducts
            .filter((p) => p.category === 'farby_spraye' && p.paintColor)
            .map((p) => p.paintColor as string)
        )
      ),
    [activeProducts]
  );

  const paintUsages = useMemo(
    () =>
      Array.from(
        new Set(
          activeProducts
            .filter((p) => p.category === 'farby_spraye' && p.paintUsage)
            .map((p) => p.paintUsage as string)
        )
      ),
    [activeProducts]
  );

  const handleSelectCategory = (nextCat: 'all' | ProductCategory) => {
    setSubFilter('all');
    if (nextCat === 'akcesoria_palacze' && !ageVerified) {
      setAgeGateOpen(true);
      return;
    }
    setCategory(nextCat);
    if (nextCat !== 'farby_spraye') {
      setPaintColorFilter('all');
      setPaintUsageFilter('all');
    }
  };

  const confirmAge18 = () => {
    setAgeVerified(true);
    setAgeGateOpen(false);
    setCategory('akcesoria_palacze');
    try {
      window.sessionStorage.setItem(AGE_18_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage failure
    }
  };

  const declineAge18 = () => {
    setAgeGateOpen(false);
    setCategory('all');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (subFilter !== 'all' && p.subCategory !== subFilter) return false;
      if (category === 'all' && p.category === 'akcesoria_palacze' && !ageVerified) return false;
      if (genderFilter !== 'all' && (p.genderAge || 'unisex') !== genderFilter) return false;
      if (collectionFilter !== 'all' && p.collection !== collectionFilter) return false;
      if (dropFilter !== 'all' && p.dropName !== dropFilter) return false;
      if (category === 'farby_spraye') {
        if (paintColorFilter !== 'all' && p.paintColor !== paintColorFilter) return false;
        if (paintUsageFilter !== 'all' && p.paintUsage !== paintUsageFilter) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.dropName} ${p.collection || ''} ${p.description} ${p.materials} ${CATEGORY_LABELS[p.category]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.pricePln - b.pricePln);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.pricePln - a.pricePln);
    // Kolejność kategorii: kurtki, czapki, bluzy, koszulki, spodnie, akcesoria,
    // potem maskotki, figurki i reszta; w kategorii polecane pierwsze.
    const order = new Map(ALL_CATEGORIES.map((c, i) => [c, i]));
    return [...list].sort(
      (a, b) =>
        (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) ||
        Number(b.featured) - Number(a.featured)
    );
  }, [
    activeProducts,
    category,
    subFilter,
    ageVerified,
    genderFilter,
    collectionFilter,
    dropFilter,
    paintColorFilter,
    paintUsageFilter,
    search,
    sortBy,
  ]);

  const openPdp = (product: Product) => {
    setSelectedProduct(product);
    setSelectedVariant(cardVariants[product.id] || product.variants[0] || 'Standard');
    setPdpActiveImage(product.imageUrl);
  };

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#332C1D] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs font-medium text-[#E4CA86] tracking-[0.06em] uppercase">
            DCD · DILLOCROCODILLO · PRODUCED IN EUROPE &amp; USA · STREET TACTICAL SYSTEM
          </p>
          <h1 className="font-stencil text-3xl sm:text-4xl uppercase tracking-[0.025em] text-[#F5EFE0]">
            Marketplace
          </h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            {activeProducts.length > 0
              ? 'Marketplace Dillo Crocodillo: kolekcje limited edition, odzież wyłącznie na zamówienie bez nadprodukcji i magazynów. Koszulki nadruk/sitodruk 200–300 zł, koszulki haftowane 300–400 zł (wybrane modele od 280 zł, bawełna organiczna), bluzy 260–500 zł, czapki i czapki zimowe 190–250 zł, kurtki 450–700 zł, pluszaki 30 cm 200–250 zł / 40 cm 300–350 zł / 200 cm 1200–1500 zł, figurki i trofea odmian 3D 240–280 zł. Koszyk demo, płatności nieaktywne (docelowo Stripe).'
              : `Kategorie katalogowe Marketplace DCD. Artykuły zostały wyczyszczone — dostępnych jest ${ALL_CATEGORIES.length} osobnych kategorii gotowych pod nowe dropy i wdrożenia.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setPairOpen((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pairOpen
                ? 'bg-[#191E15] border-[#10B981] text-[#10B981]'
                : 'bg-[#15120C] border-[#DFB85B]/60 text-[#DFB85B] hover:border-[#DFB85B]'
            }`}
          >
            <Nfc className="w-4 h-4" />
            Sparuj NFC / DPP
          </button>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            {t.cartDemo} ({cartCount})
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-[#100E09] border border-[#DFB85B]/40 p-4 flex flex-col sm:flex-row items-center gap-4">
        <SafeImage src={DCD_BRAND_STANDARD.mainLogoImage} alt="Główne logo DilloCrocodillo — napis z koroną" className="w-full sm:w-56 aspect-square object-contain bg-[#0B0A07] p-2 rounded-lg border border-[#4D422B]" />
        <div className="space-y-1 text-sm text-[#D6CAA8]">
          <p className="font-semibold text-[#F5EFE0]">{DCD_BRAND_STANDARD.mainLogo}</p>
          <p>{DCD_BRAND_STANDARD.labelStandard}. {DCD_BRAND_STANDARD.rule}</p>
          <p className="pt-2 font-mono text-[11px] uppercase tracking-wider text-[#DFB85B]">{t.brandPreview}</p>
          <p className="text-xs">{t.logoVariants}</p>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {DCD_BRAND_STANDARD.logoVariantImages.map((src, i) => (
              <SafeImage key={i} src={src} alt={`Wariant logo DilloCrocodillo ${i + 1}`} className="w-full aspect-square object-contain bg-black rounded border border-[#332C1D]" />
            ))}
          </div>
          <SafeImage src={DCD_BRAND_STANDARD.hangtagBoardImage} alt="Zawieszki papierowe i metki EST. 2025 DilloCrocodillo" className="w-full h-auto object-contain bg-black rounded border border-[#332C1D]" />
          <p className="text-xs">{t.hangtags}</p>
          <p className="text-xs text-[#9A8F73]">{t.rateDemo} {t.descPl}</p>
          <SafeImage src={DCD_BRAND_STANDARD.labelBoardImage} alt="Plansza metek DilloCrocodillo: napis z białą koroną, głowa krokodyla z koroną, napis ze złotą koroną, srebrna głowa ze złotą koroną" className="w-full h-auto object-contain bg-[#0B0A07] rounded border border-[#332C1D]" />
          <div className="flex flex-wrap gap-2 pt-1">{DCD_BRAND_STANDARD.labelImages.map((src,i)=>(<SafeImage key={i} src={src} alt={`Metka standard DCD ${i+1}`} className="h-16 w-36 object-contain bg-[#0B0A07] p-1.5 rounded border border-[#332C1D]" />))}{DCD_BRAND_STANDARD.hangtagImages.map((src,i)=>(<SafeImage key={`z${i}`} src={src} alt={`Zawieszka brandu DCD ${i+1}`} className="h-16 w-24 object-contain bg-[#0B0A07] p-1.5 rounded border border-[#332C1D]" />))}</div>
        </div>
      </div>

      {/* Sekcja informacyjna: krokodyle i gatunki (edukacja, zdjęcia wolne licencje) */}
      <div className="rounded-xl bg-[#100E09] border border-[#332C1D] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#DFB85B]">Dillo Crocodillo · gatunki</p>
            <h2 className="font-stencil text-xl sm:text-2xl uppercase tracking-[0.025em] text-[#F5EFE0]">Krokodyle — galeria gatunków</h2>
            <p className="text-sm text-[#B4AA8C] leading-relaxed">
              Informacja edukacyjna o krokodylach, aligatorach, kajmanach i gawialach. Zdjęcia archiwalne z Wikimedia Commons
              (domena publiczna i wolne licencje), przy każdym gatunku źródło i licencja. Pełna encyklopedia, ogrody
              zoologiczne i okazy są w Atlasie ZOO &amp; Gatunki.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('atlas')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
          >
            Atlas ZOO &amp; Gatunki
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {CROCODILE_SPECIES_GALLERY.map((sp) => (
            <article key={sp.id} className="rounded-xl overflow-hidden bg-[#15120C] border border-[#332C1D]">
              <SafeImage src={sp.imageUrl} alt={`${sp.namePl} (${sp.latin})`} className="w-full aspect-[6/5] object-cover" />
              <div className="p-3.5 space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#9A8F73]">{sp.family} · IUCN {sp.iucn} · {sp.region}</p>
                <h3 className="text-sm font-semibold text-[#F5EFE0]">{sp.namePl}</h3>
                <p className="text-xs italic text-[#E4CA86]">{sp.latin}</p>
                <p className="text-xs text-[#B4AA8C] leading-relaxed">{sp.descriptionPl}</p>
                <p className="text-[10px] text-[#9A8F73]">
                  Zdjęcie: {sp.author}, {sp.license} ·{' '}
                  <a href={sp.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#F5EFE0]">Wikimedia Commons</a>
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Phygital NFC & DPP Pairing Bar */}
      <div
        ref={pairSectionRef}
        className="rounded-xl bg-[#15120C] border border-[#332C1D] overflow-hidden"
      >
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#100E09]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#1E1A11] border border-[#DFB85B]/40 flex items-center justify-center text-[#DFB85B] shrink-0">
              <Fingerprint className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F5EFE0]">
                Sparuj fizyczny zakup Phygital (Tag NFC / Paszport DPP)
              </p>
              <p className="text-[11px] text-[#9A8F73]">
                Połącz swoją bluzę streetwearową, koszulkę lub kartę kolekcjonerską z cyfrowym identyfikatorem w aplikacji
                {user ? ` · Twoje aktywne paszporty: ${myPhygitalCards.length}` : ''}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPairOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-xs font-medium text-[#E4CA86] hover:border-[#DFB85B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {pairOpen ? 'Zwiń panel' : 'Aktywuj tag NFC'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pairOpen && (
          <div className="p-5 border-t border-[#332C1D] space-y-4 text-xs">
            <div className="space-y-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#9A8F73]">
                1. Wybierz rodzaj fizycznego produktu
              </span>
              <div className="flex flex-wrap gap-2">
                {PAIRING_ITEM_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPairItemType(opt.id)}
                    className={`px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
                      pairItemType === opt.id
                        ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                        : 'bg-[#0F0D09] text-[#D6CAA8] border-[#332C1D] hover:border-[#4D422B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={pairBusy}
                onClick={() => void handleScanWebNfc()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E1A11] border border-[#DFB85B]/60 text-[#DFB85B] font-semibold hover:bg-[#332C1D] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                {webNfcAvailable ? 'Skanuj chip NFC' : 'Web NFC (Android)'}
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handlePairSubmit(pairNfcInput);
                }}
                className="flex-1 flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  maxLength={64}
                  value={pairNfcInput}
                  onChange={(e) => setPairNfcInput(e.target.value.toUpperCase())}
                  placeholder="Wpisz UID tagu NFC lub numer DPP (np. NFC-DC-2026-001)"
                  className="flex-1 px-3 py-2.5 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder:text-[#8C8266] focus:border-[#DFB85B]"
                />
                <button
                  type="submit"
                  disabled={pairBusy || (!user && !pairNfcInput.trim())}
                  className="px-4 py-2.5 rounded-lg bg-[#10B981] text-[#05120C] font-semibold hover:bg-[#34D399] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {pairBusy ? 'Weryfikacja...' : 'Sparuj z kontem (DPP)'}
                </button>
              </form>
            </div>

            {!user && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#0F0D09] border border-[#4D422B] px-3.5 py-2.5">
                <span className="text-[#D6CAA8]">
                  Parowanie tagu NFC z cyfrowym paszportem DPP wymaga zalogowanego konta.
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-3 py-1.5 rounded-md bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                >
                  Zaloguj się przez Google
                </button>
              </div>
            )}

            {pairError && (
              <p className="text-red-300 bg-red-950/30 border border-red-900/50 rounded-lg px-3 py-2">
                {pairError}
              </p>
            )}

            {pairedCard && (
              <div className="rounded-lg bg-[#101913] border border-[#10B981]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[#10B981] font-semibold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Sparowano: {pairedCard.title}</span>
                  </div>
                  <p className="font-mono text-[11px] text-[#E4CA86]">
                    {pairedCard.serialNumber} · {PAIRING_ITEM_OPTIONS.find((o) => o.id === pairItemType)?.label}
                  </p>
                  {pairedCard.dppHash && (
                    <p className="font-mono text-[10px] text-[#9A8F73] truncate max-w-md">
                      DPP SHA-256: {pairedCard.dppHash.slice(0, 32)}…
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView('phygital')}
                    className="px-3.5 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                  >
                    Otwórz Paszport DPP
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('client')}
                    className="px-3.5 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
                  >
                    Panel Klienta
                  </button>
                </div>
              </div>
            )}

            {user && unclaimedPhygitalCards.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1E1A11]">
                <span className="text-[11px] text-[#9A8F73]">Dostępne tagi do testu parowania:</span>
                {unclaimedPhygitalCards.slice(0, 3).map((tag) => (
                  <button
                    key={tag.nfcUid}
                    type="button"
                    disabled={pairBusy}
                    onClick={() => void handlePairSubmit(tag.nfcUid)}
                    className="px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D] font-mono text-[11px] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                  >
                    + {tag.nfcUid}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Multi-level Filters & Search */}
      <div className="space-y-4">
        {/* Collection category tiles with client thumbnails */}
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#E4CA86] mb-2">
            Kategorie kolekcji Dillo Crocodillo · {collections.length} kolekcji · {activeProducts.length} produktów demo
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5" role="group" aria-label="Kategorie kolekcji">
            <button
              type="button"
              onClick={() => setCollectionFilter('all')}
              className={`text-left rounded-xl border overflow-hidden cursor-pointer transition-colors ${
                collectionFilter === 'all' ? 'border-[#DFB85B] bg-[#191E15]' : 'border-[#332C1D] bg-[#15120C] hover:border-[#4D422B]'
              }`}
            >
              <div className="aspect-[6/5] bg-[#0F0D09]">
                <SafeImage src={activeProducts[0]?.imageUrl} alt="Wszystkie kolekcje Dillo Crocodillo" className="w-full h-full object-cover" />
              </div>
              <div className="p-2.5 text-xs font-semibold text-[#F5EFE0]">Wszystkie kolekcje ({activeProducts.length})</div>
            </button>
            {collections.map((col) => {
              const inCol = activeProducts.filter((p) => p.collection === col);
              return (
                <button
                  key={col}
                  type="button"
                  onClick={() => setCollectionFilter(collectionFilter === col ? 'all' : col)}
                  className={`text-left rounded-xl border overflow-hidden cursor-pointer transition-colors ${
                    collectionFilter === col ? 'border-[#DFB85B] bg-[#191E15]' : 'border-[#332C1D] bg-[#15120C] hover:border-[#4D422B]'
                  }`}
                >
                  <div className="aspect-[6/5] bg-[#0F0D09]">
                    <SafeImage src={inCol[0]?.imageUrl} alt={`Kolekcja ${col} — miniaturka produktu`} fallbackLabel={col} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-2.5 text-xs font-semibold text-[#F5EFE0]">{col} ({inCol.length})</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Kategorie produktów">
          <button
            type="button"
            onClick={() => handleSelectCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === 'all'
                ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                : 'bg-[#15120C] text-[#B4AA8C] border-[#332C1D] hover:text-[#F5EFE0]'
            }`}
          >
            {t.all} ({activeProducts.length})
          </button>
          {ALL_CATEGORIES.map((cat) => {
            const count = activeProducts.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                    : 'bg-[#15120C] text-[#B4AA8C] border-[#332C1D] hover:text-[#F5EFE0]'
                }`}
              >
                {catLabel(lang, cat, CATEGORY_LABELS[cat])} ({count})
              </button>
            );
          })}
        </div>

        {/* Podkategorie: czapki zimowe osobno, wykonanie koszulek, figurki */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Podkategorie produktów">
          {(
            [
              { sub: 'czapki zimowe', cat: 'czapki' as ProductCategory, label: t.winterCaps },
              { sub: 'czapki snapback / trucker', cat: 'czapki' as ProductCategory, label: t.capsSnap },
              { sub: 'koszulki nadruk / sitodruk', cat: 'koszulki' as ProductCategory, label: t.teesPrint },
              { sub: 'koszulki haftowane', cat: 'koszulki' as ProductCategory, label: t.teesEmb },
              { sub: 'figurki i trofea odmian 3D', cat: 'figurki_3d' as ProductCategory, label: t.figurines },
            ] as const
          ).map((item) => {
            const count = activeProducts.filter((p) => p.subCategory === item.sub).length;
            const active = subFilter === item.sub;
            return (
              <button
                key={item.sub}
                type="button"
                onClick={() => {
                  if (active) {
                    setSubFilter('all');
                  } else {
                    setSubFilter(item.sub);
                    setCategory(item.cat);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                    : 'bg-[#15120C] text-[#B4AA8C] border-[#332C1D] hover:text-[#F5EFE0]'
                }`}
              >
                {item.label} ({count})
              </button>
            );
          })}
          {subFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setSubFilter('all')}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#4D422B] text-[#E4CA86] hover:text-[#F5EFE0] cursor-pointer"
            >
              {t.clearSub}
            </button>
          )}
        </div>

        {/* Gender/Age Variants + Collection + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Wariant płci i wieku">
            {(
              [
                { id: 'all', label: 'Wszystkie linie' },
                { id: 'men', label: GENDER_AGE_LABELS.men },
                { id: 'women', label: GENDER_AGE_LABELS.women },
                { id: 'kids', label: GENDER_AGE_LABELS.kids },
                { id: 'unisex', label: GENDER_AGE_LABELS.unisex },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGenderFilter(g.id)}
                className={`px-2.5 py-1.5 text-[11px] font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  genderFilter === g.id
                    ? 'bg-[#1E1A11] border-[#DFB85B] text-[#DFB85B]'
                    : 'bg-[#15120C] border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="w-4 h-4 text-[#8C8266] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.search}
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder:text-[#8C8266] focus:border-[#DFB85B]"
              />
            </div>

            <select
              aria-label="Filtruj kolekcję"
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] cursor-pointer"
            >
              <option value="all">Wszystkie kolekcje</option>
              {collections.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtruj drop"
              value={dropFilter}
              onChange={(e) => setDropFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] cursor-pointer"
            >
              <option value="all">Wszystkie dropy</option>
              {drops.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Sortowanie"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
              className="px-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] cursor-pointer"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="price_asc">{t.sortAsc}</option>
              <option value="price_desc">{t.sortDesc}</option>
            </select>
          </div>
        </div>

        {/* Dedicated Paint Color & Usage Filters when Farby & Spraye selected */}
        {category === 'farby_spraye' && (
          <div className="p-3.5 rounded-xl bg-[#15120C] border border-[#332C1D] flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono text-[#E4CA86]">// FILTR FARB I SPRAYÓW:</span>
            <select
              aria-label="Kolor farby"
              value={paintColorFilter}
              onChange={(e) => setPaintColorFilter(e.target.value)}
              className="px-3 py-1.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            >
              <option value="all">Wszystkie kolory</option>
              {paintColors.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
            <select
              aria-label="Zastosowanie farby"
              value={paintUsageFilter}
              onChange={(e) => setPaintUsageFilter(e.target.value)}
              className="px-3 py-1.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            >
              <option value="all">Wszystkie zastosowania</option>
              {paintUsages.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Product Grid or Clean Catalog Categories Overview */}
      {activeProducts.length === 0 ? (
        <div className="space-y-5">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#E4CA86]">
                Katalog wyczyszczony · {ALL_CATEGORIES.length} osobnych kategorii
              </p>
              <h2 className="text-lg font-semibold text-[#F5EFE0]">
                {category === 'all'
                  ? 'Wszystkie kategorie katalogowe Marketplace'
                  : `Wybrana kategoria: ${CATEGORY_LABELS[category]}`}
              </h2>
              <p className="text-xs text-[#B4AA8C]">
                Obecnie w katalogu nie ma opublikowanych artykułów. Wszystkie kategorie pozostały aktywne i gotowe na nowe produkty.
              </p>
            </div>
            {category !== 'all' && (
              <button
                type="button"
                onClick={() => setCategory('all')}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#332C1D] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Pokaż wszystkie kategorie
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {(category === 'all' ? ALL_CATEGORIES : [category]).map((cat, idx) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleSelectCategory(cat)}
                className={`text-left p-5 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                  category === cat
                    ? 'bg-[#191E15] border-[#DFB85B]'
                    : 'bg-[#15120C] border-[#332C1D] hover:border-[#4D422B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#E4CA86]">
                  <span>// KAT-{String(idx + 1).padStart(2, '0')}</span>
                  <span className="text-[#9A8F73]">0 artykułów</span>
                </div>
                <div className="text-base font-semibold text-[#F5EFE0]">{CATEGORY_LABELS[cat]}</div>
                <div className="text-[11px] text-[#9A8F73]">
                  {cat === 'akcesoria_palacze'
                    ? 'Kategoria 18+ · gotowa pod nowe pozycje kolekcjonerskie'
                    : 'Kategoria katalogowa gotowa pod nowe dropy'}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-12 text-center space-y-3">
          <p className="text-sm text-[#F5EFE0]">Brak produktów w wybranej kombinacji filtrów.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setGenderFilter('all');
              setCollectionFilter('all');
              setDropFilter('all');
              setSearch('');
            }}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#332C1D] cursor-pointer"
          >
            Resetuj filtry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.slice(0, visibleCount).map((product) => {
            const activeVar = cardVariants[product.id] || product.variants[0] || 'Standard';
            const displayPrice = resolveProductVariantPrice(product, activeVar);
            const madeToOrder = product.dropName.includes('Limited Edition') || product.description.includes('na zamówienie');
            const outOfStock = !madeToOrder && product.stock <= 0;
            const lowStock = product.stock > 0 && product.stock <= 10;

            return (
              <article
                key={product.id}
                className="group bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#4D422B]"
              >
                <button
                  type="button"
                  onClick={() => openPdp(product)}
                  className="relative block w-full aspect-[6/5] bg-[#0F0D09] overflow-hidden text-left cursor-pointer"
                >
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.name}
                    cropQuadrant={product.imageCrop || 'none'}
                    className="w-full h-full object-cover"
                  />
                  {product.category === 'czapki' && (
                    <img
                      src={DCD_BRAND_STANDARD.logoVariantImages[product.sku.charCodeAt(product.sku.length - 1) % DCD_BRAND_STANDARD.logoVariantImages.length]}
                      alt="Wariant logo DilloCrocodillo na czapce"
                      className="absolute bottom-2.5 right-2.5 h-12 w-12 object-contain bg-black/85 rounded-full border border-[#DFB85B]/60 pointer-events-none"
                    />
                  )}
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#9A8F73]">
                      <span className="truncate font-mono text-[11px]">
                        {catLabel(lang, product.category, CATEGORY_LABELS[product.category])} · {product.collection || product.dropName}
                      </span>
                      <span className="font-mono text-[11px] shrink-0">
                        {madeToOrder ? 'Limited · na zamówienie' : outOfStock ? 'Brak' : lowStock ? `Ost. ${product.stock}` : 'Magazyn OK'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPdp(product)}
                      className="text-left text-base font-semibold text-[#F5EFE0] hover:text-[#DFB85B] transition-colors leading-snug cursor-pointer"
                    >
                      {product.name}
                    </button>
                    <p className="text-xs text-[#9A8F73] line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>
                    {product.ecoCertification && (
                      <p className="inline-flex items-center gap-1 text-[10px] font-mono text-[#10B981]">
                        <Leaf className="w-3 h-3 shrink-0" />
                        {product.ecoCertification}
                      </p>
                    )}
                  </div>

                  {/* Interactive Variant Switcher */}
                  <div className="space-y-3">
                    {product.variants.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {product.variants.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setCardVariants((prev) => ({ ...prev, [product.id]: v }))}
                            className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                              activeVar === v
                                ? 'bg-[#332C1D] border-[#DFB85B] text-[#F5EFE0]'
                                : 'border-[#332C1D] text-[#9A8F73] hover:text-[#F5EFE0]'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="pt-3 border-t border-[#332C1D] flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono text-base font-semibold text-[#F5EFE0] tabular-nums">
                          {product.pricePln > 0 ? formatPrice(displayPrice, currency) : 'Cena do decyzji Mikro · demo'}
                        </div>
                        {product.subCategory && (
                          <div className="text-[10px] font-mono text-[#9A8F73]">{product.subCategory}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPdp(product)}
                          className="px-3 py-2 text-xs font-medium text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                        >
                          {t.spec}
                        </button>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => {
                            addToCart(product, activeVar, 1);
                            setCartOpen(true);
                          }}
                          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {outOfStock ? 'Wyprzedany' : t.addDemo}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {filtered.length > visibleCount && (
        <div className="text-center pt-2">
          <button type="button" onClick={() => setVisibleCount((c) => c + 48)} className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer">
            {t.showMore} ({visibleCount} / {filtered.length})
          </button>
        </div>
      )}

      {/* 18+ Mandatory Age Verification Gate Modal */}
      {ageGateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#15120C] border border-amber-500/50 rounded-2xl p-6 space-y-5">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-7 h-7 text-amber-400 shrink-0" />
              <div className="space-y-1">
                <p className="font-mono text-[11px] text-amber-300 uppercase tracking-[0.08em]">
                  // BRAMKA WERYFIKACJI WIEKU 18+
                </p>
                <h2 className="text-xl font-semibold text-[#F5EFE0]">
                  Kategoria przeznaczona wyłącznie dla osób pełnoletnich
                </h2>
              </div>
            </div>
            <p className="text-xs text-[#D6CAA8] leading-relaxed">
              Sekcja <strong>Akcesoria dla Palaczy</strong> zawiera kolekcjonerskie akcesoria (etui, tacki metalowe,
              młynki i zapalniczki kolekcjonerskie) przeznaczone wyłącznie dla osób mających ukończone 18 lat.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={declineAge18}
                className="px-4 py-2.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
              >
                Wróć do sklepu
              </button>
              <button
                type="button"
                onClick={confirmAge18}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Potwierdzam, mam ukończone 18 lat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Detail Modal (PDP) with Technical Tech-Pack, Eco/Blockchain Certs & Gallery Switcher */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="max-w-4xl w-full bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:col-span-6 bg-[#0F0D09] flex flex-col justify-between min-h-[260px]">
              <div className="relative w-full aspect-[6/5]">
                <SafeImage
                  src={pdpActiveImage || selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  cropQuadrant={
                    pdpActiveImage && pdpActiveImage !== selectedProduct.imageUrl
                      ? 'none'
                      : selectedProduct.imageCrop || 'none'
                  }
                  className="w-full h-full object-cover"
                />
              </div>
              {selectedProduct.gallery && selectedProduct.gallery.length > 1 && (
                <div className="p-3 bg-[#0B0A07] border-t border-[#332C1D] flex items-center gap-2">
                  {selectedProduct.gallery.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setPdpActiveImage(imgUrl)}
                      className={`w-20 aspect-[6/5] rounded overflow-hidden border cursor-pointer ${
                        (pdpActiveImage || selectedProduct.imageUrl) === imgUrl
                          ? 'border-[#DFB85B]'
                          : 'border-[#332C1D] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage src={imgUrl} alt={`Wariant ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between overflow-y-auto space-y-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="text-xs text-[#E4CA86] font-mono">
                    // DCD · {catLabel(lang, selectedProduct.category, CATEGORY_LABELS[selectedProduct.category])} · {selectedProduct.sku}
                  </div>
                  <button
                    type="button"
                    aria-label="Zamknij szczegóły produktu"
                    onClick={() => setSelectedProduct(null)}
                    className="p-1.5 rounded-lg text-[#9A8F73] hover:text-[#F5EFE0] hover:bg-[#1E1A11] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <h2 className="text-2xl font-semibold text-[#F5EFE0] leading-tight">
                    {selectedProduct.name}
                  </h2>
                  <p className="text-xs text-[#B4AA8C] mt-1">
                    {selectedProduct.collection || selectedProduct.dropName} ·{' '}
                    <span className="font-mono">{selectedProduct.labelMeta || 'PRODUCED IN EUROPE & USA'}</span>
                  </p>
                </div>

                <div className="flex items-baseline justify-between border-y border-[#332C1D] py-3">
                  <span className="font-mono text-2xl font-semibold text-[#F5EFE0] tabular-nums">
                    {selectedProduct.pricePln > 0
                      ? formatPrice(resolveProductVariantPrice(selectedProduct, selectedVariant || selectedProduct.variants[0] || 'Standard'), currency)
                      : 'Cena do decyzji Mikro · demo'}
                  </span>
                  <span className="text-xs text-[#B4AA8C] tabular-nums">
                    {'Limited edition · produkcja na zamówienie, bez magazynów · płatności nieaktywne'}
                  </span>
                </div>

                <p className="text-sm text-[#D6CAA8] leading-relaxed">{selectedProduct.description}</p>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#B4AA8C]">Wybierz rozmiar / wariant</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.variants.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          selectedVariant === v
                            ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                            : 'bg-[#0F0D09] border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 text-xs text-[#B4AA8C]">
                  <div>
                    <strong className="text-[#F5EFE0] font-medium">Materiały:</strong> {selectedProduct.materials}
                  </div>
                  {selectedProduct.seamSpec && (
                    <div>
                      <strong className="text-[#F5EFE0] font-medium">Szwy i wykonanie:</strong>{' '}
                      {selectedProduct.seamSpec}
                    </div>
                  )}
                  {selectedProduct.techPack3dSpec && (
                    <div>
                      <strong className="text-[#F5EFE0] font-medium">Projekcja 3D Tech-Pack:</strong>{' '}
                      {selectedProduct.techPack3dSpec}
                    </div>
                  )}
                  {selectedProduct.ecoCertification && (
                    <div className="flex items-center gap-2 text-[#10B981]">
                      <Leaf className="w-3.5 h-3.5 shrink-0" />
                      <span>Certyfikat ekologiczny: {selectedProduct.ecoCertification}</span>
                    </div>
                  )}
                  {selectedProduct.blockchainCertHash && (
                    <div className="font-mono text-[10px] text-[#9A8F73] break-all">
                      Certyfikat Blockchain Szwalni: {selectedProduct.blockchainCertHash}
                    </div>
                  )}
                  {selectedProduct.memcoinBonusAmount && (
                    <div className="flex items-center gap-2 text-[#D4AF37]">
                      <Coins className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Token powitalny: +{selectedProduct.memcoinBonusAmount} $DCD
                      </span>
                    </div>
                  )}
                  {selectedProduct.fulfillmentProvider && (
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#E4CA86]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>API Dostawcy: {FULFILLMENT_LABELS[selectedProduct.fulfillmentProvider]}</span>
                    </div>
                  )}
                  <div className="rounded-lg bg-[#15120C] border border-[#332C1D] p-3 text-[#D6CAA8]">
                    Specyfikacja zamówienia do szwalni: metki i logo brandu DilloCrocodillo są częścią
                    zamówienia; standardowy tag NFC, sztuka idzie prosto do klienta.
                  </div>
                  {selectedProduct.includesPhygitalNfc && (
                    <div className="rounded-lg bg-[#19160E] border border-[#4D422B] p-3 flex flex-wrap items-center justify-between gap-2 text-[#DFB85B]">
                      <div className="flex items-center gap-2 min-w-0">
                        <Nfc className="w-4 h-4 shrink-0" />
                        <span>W zestawie chip NFC aktywujący cyfrowy paszport // DPP.</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPairingFromProduct(selectedProduct)}
                        className="px-2.5 py-1 rounded bg-[#DFB85B] text-[#0B0A07] text-[11px] font-semibold hover:bg-[#ECC972] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Sparuj swój zakup
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  addToCart(selectedProduct, selectedVariant || selectedProduct.variants[0] || 'Standard', 1);
                  setSelectedProduct(null);
                  setCartOpen(true);
                }}
                className="w-full py-3 px-5 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors cursor-pointer"
              >
                {t.addDemo}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Fingerprint,
  Layers,
  Leaf,
  MapPin,
  Nfc,
  Printer,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS, PHYGITAL_MATERIAL_OPTIONS } from '../data/seedData';
import { downloadDppCertificate, normalizeNfcUid } from '../lib/cryptoDpp';
import { resolveCommunityNickname } from '../lib/communityIdentity';
import type { PhygitalCard, PhygitalMaterialOption, Product } from '../types';
import { PHYGITAL_STATUS_LABELS } from '../types';
import { SafeImage } from './SafeImage';
import { BrandLogo } from './BrandLogo';

interface WebNdefReadingEvent {
  serialNumber?: string;
  message?: {
    records?: Array<{
      recordType: string;
      data?: DataView;
    }>;
  };
}

interface WebNdefReader {
  scan: () => Promise<void>;
  addEventListener: (type: 'reading' | 'readingerror', listener: (ev: WebNdefReadingEvent) => void) => void;
}

const FINISH_VARIANTS: Record<PhygitalMaterialOption['materialGroup'], Array<{ label: string; pricePln: number }>> = {
  cyfrowa_ekopapier: [
    { label: 'Karta Cyfrowa DPP (Eko-Link + QR)', pricePln: 19 },
    { label: 'Eko-Papier Konopny 400g + Tag NFC', pricePln: 49 },
  ],
  eko_tworzywo: [
    { label: 'Bio-Żywica Konopna Standard (NTAG 216)', pricePln: 149 },
    { label: 'Bio-Żywica Konopna + Grawer Laserowy', pricePln: 349 },
  ],
  metal_karbon_imitacja: [
    { label: 'Karbon + Wege Imitacja Łuski Gadów (NTAG 424)', pricePln: 490 },
    { label: 'Edycja Taktyczna Karbon/Stal + Wege Imitacja Skóry', pricePln: 1490 },
  ],
  metale_szlachetne_vip: [
    { label: 'Srebro 925 + Pakiet Kodowy VIP / ZOO Pass', pricePln: 14500 },
    { label: 'Złoto 585 (Unikat 1/1) + Funkcja Kodowa & Wyprawa', pricePln: 39000 },
  ],
};

export const PhygitalView: React.FC = () => {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    phygitalCards,
    myPhygitalCards,
    unclaimedPhygitalCards,
    products,
    reptiles,
    claimPhygitalCard,
    jumpToReptileOnMap,
    verifyTokenId,
    clearVerifyToken,
    addToCart,
    setCartOpen,
    pushToast,
    setView,
  } = useApp();

  const [manualUid, setManualUid] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<string>('');
  const [scanError, setScanError] = useState<string>('');
  // Never force an unclaimed card into activation by default — let user browse gallery or select own card
  const [activePassport, setActivePassport] = useState<PhygitalCard | null>(
    () => myPhygitalCards[0] ?? phygitalCards[0] ?? null
  );
  const [copiedHash, setCopiedHash] = useState(false);
  const [justActivatedCard, setJustActivatedCard] = useState<PhygitalCard | null>(null);
  const [openDrawers, setOpenDrawers] = useState<{ specs: boolean; crypto: boolean; vip: boolean }>({
    specs: false,
    crypto: false,
    vip: false,
  });
  const marketplaceSliderRef = useRef<HTMLDivElement | null>(null);

  const toggleDrawer = (key: 'specs' | 'crypto' | 'vip') => {
    setOpenDrawers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const scrollMarketplaceCards = (dir: -1 | 1) => {
    marketplaceSliderRef.current?.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  const marketplaceCardProducts = useMemo(
    () => products.filter((p) => p.isActive && (p.category === 'phygital' || p.includesPhygitalNfc)),
    [products]
  );

  // Material & Personalization Configurator State (19 PLN - 39 000 PLN)
  const [selectedMatId, setSelectedMatId] = useState<string>(PHYGITAL_MATERIAL_OPTIONS[2].id);
  const [selectedFinishIdx, setSelectedFinishIdx] = useState<number>(0);
  const [customEngraving, setCustomEngraving] = useState('');
  const [customVipCodeFeature, setCustomVipCodeFeature] = useState('Klucz Dostępu do Kamer ZOO & Wyprawy');
  const [selectedReptileCode, setSelectedReptileCode] = useState<string>(reptiles[0]?.code || 'DC-NIL-001');

  const selectedMaterial = useMemo(
    () => PHYGITAL_MATERIAL_OPTIONS.find((m) => m.id === selectedMatId) || PHYGITAL_MATERIAL_OPTIONS[0],
    [selectedMatId]
  );

  const availableFinishes = useMemo(
    () => FINISH_VARIANTS[selectedMaterial.materialGroup],
    [selectedMaterial.materialGroup]
  );

  const selectedFinish = availableFinishes[selectedFinishIdx] || availableFinishes[0];

  React.useEffect(() => {
    setSelectedFinishIdx(0);
  }, [selectedMatId]);

  React.useEffect(() => {
    if (!verifyTokenId) return;
    const upper = verifyTokenId.toUpperCase();
    const matched = phygitalCards.find(
      (c) => c.nfcUid.toUpperCase() === upper || c.serialNumber.toUpperCase().includes(upper)
    );
    if (matched) {
      setActivePassport(matched);
      setManualUid(matched.nfcUid);
      setScanStatus(`Weryfikacja bezpośrednia URL (/verify/${upper}) · Odnaleziono certyfikat ${matched.serialNumber}.`);
    } else {
      setManualUid(upper);
    }
  }, [verifyTokenId, phygitalCards]);

  const webNfcSupported = useMemo(
    () => typeof window !== 'undefined' && 'NDEFReader' in window,
    []
  );

  const runActivation = async (rawUid: string) => {
    const clean = normalizeNfcUid(rawUid);
    if (!clean) {
      setScanError('Wpisz lub zeskanuj kod UID tagu NFC (np. NFC-DC-2026-001).');
      return;
    }
    setScanError('');
    setScanning(true);
    setScanStatus(`Odczyt tagu ${clean} · weryfikacja podpisu SHA-256 DPP...`);

    try {
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      const claimed = await claimPhygitalCard(clean);
      setActivePassport(claimed);
      setJustActivatedCard(claimed);
      setOpenDrawers({ specs: true, crypto: true, vip: true });
      setManualUid('');
      setScanStatus(`Autentyczność potwierdzona · Paszport ${claimed.serialNumber} dodany do kolekcji i treści VIP odblokowane.`);
      pushToast('Paszport DPP aktywowany', `${claimed.title} (${claimed.serialNumber})`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nie udało się zweryfikować tagu NFC.';
      setScanError(msg);
      setScanStatus('');
    } finally {
      setScanning(false);
    }
  };

  const startWebNfcScan = async () => {
    setScanError('');
    if (!webNfcSupported) {
      setScanError(
        'Twoja przeglądarka nie obsługuje natywnego Web NFC (dostępne w Chrome na Androidzie). Użyj pola kodu UID lub testowego tagu poniżej.'
      );
      return;
    }
    try {
      setScanning(true);
      setScanStatus('Zbliż kartę metalową Phygital lub metkę NFC do tylnej części telefonu...');
      const NdefCtor = (window as unknown as { NDEFReader: new () => WebNdefReader }).NDEFReader;
      const reader = new NdefCtor();
      await reader.scan();
      reader.addEventListener('reading', (event) => {
        let extracted = event.serialNumber || '';
        const textRecord = event.message?.records?.find((r) => r.recordType === 'text' && r.data);
        if (textRecord?.data) {
          extracted = new TextDecoder().decode(textRecord.data.buffer);
        }
        if (extracted) {
          void runActivation(extracted);
        } else {
          setScanning(false);
          setScanError('Nie udało się odczytać identyfikatora UID z tagu NFC.');
        }
      });
      reader.addEventListener('readingerror', () => {
        setScanning(false);
        setScanError('Błąd odczytu chipu NFC. Spróbuj zbliżyć kartę ponownie.');
      });
    } catch (err) {
      setScanning(false);
      setScanError(err instanceof Error ? err.message : 'Odmówiono dostępu do czytnika NFC.');
    }
  };

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      pushToast('Kopiowanie niedostępne', 'Zaznacz i skopiuj podpis ręcznie.', 'warning');
    }
  };

  const handleAddConfiguredCardToCart = () => {
    const cleanEngraving = customEngraving.trim() || 'Edycja Indywidualna DCD';
    const skuCode = `DC-PHY-${selectedMaterial.materialGroup.toUpperCase().slice(0, 4)}-${selectedFinish.pricePln}`;
    const variantLabel = `${selectedFinish.label} · Grawer: "${cleanEngraving}" · ${customVipCodeFeature}`;

    const customProduct: Product = {
      id: `custom-phygital-${selectedMaterial.id}-${selectedFinish.pricePln}`,
      sku: skuCode,
      name: `Karta Phygital NFC (${selectedFinish.label})`,
      category: 'phygital',
      genderAge: 'unisex',
      collection: 'DCD Phygital Custom Lab',
      dropName: 'Personalizacja & DPP',
      pricePln: selectedFinish.pricePln,
      stock: 50,
      variants: [variantLabel],
      imageUrl: ASSETS.phygitalCard,
      description: `${selectedMaterial.description} Personalizacja: ${cleanEngraving}. Funkcja kodowa: ${customVipCodeFeature}.`,
      materials: `${selectedMaterial.label} (${selectedMaterial.ecoTag})`,
      ecoCertification: selectedMaterial.ecoTag,
      patronageSharePct: 15,
      memcoinTicker: '$DCD',
      memcoinBonusAmount: Math.max(50, Math.round(selectedFinish.pricePln / 10)),
      includesPhygitalNfc: true,
      linkedReptileCode: selectedReptileCode,
      featured: true,
      isActive: true,
    };

    addToCart(customProduct, variantLabel, 1);
    setCartOpen(true);
  };

  const displayCard = activePassport ?? phygitalCards[0] ?? null;

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#332C1D] pb-6 no-print">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#E4CA86]">
            Standard Digital Product Passport (DPP) · Chip NFC NTAG 424 DNA · DCD / MTC Grupa
          </p>
          <h1 className="font-stencil text-3xl sm:text-4xl uppercase tracking-[0.025em] text-[#F5EFE0]">
            Karty Phygital NFC · Galeria &amp; Konfigurator Materiałów
          </h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Przeglądaj galerię edycji kolekcjonerskich, skonfiguruj własną kartę od 19 PLN (cyfrowa / eko-papier konopny)
            po metale szlachetne z funkcją kodową VIP, albo zeskanuj fizyczny tag NFC, aby potwierdzić autentyczność.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#B4AA8C] tabular-nums">
          <span>
            Twoja kolekcja: <strong className="text-[#F5EFE0]">{myPhygitalCards.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Edycje w galerii: <strong className="text-[#DFB85B]">{phygitalCards.length}</strong>
          </span>
        </div>
      </div>

      {verifyTokenId && (
        <div className="p-4 rounded-xl bg-[#161B14] border border-[#10B981]/60 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
          <div className="flex items-center gap-2 text-[#10B981] font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Tryb weryfikacji publicznej QR / NFC (<span className="font-mono">/verify/{verifyTokenId}</span>)
            </span>
          </div>
          <button
            type="button"
            onClick={clearVerifyToken}
            className="inline-flex items-center gap-1 text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Wyczyść parametr
          </button>
        </div>
      )}

      {/* NEW: PHYGITAL GALLERY & MATERIAL CONFIGURATOR (19 PLN - 39 000 PLN) */}
      <div className="space-y-8 no-print">
        {/* Browsable Phygital Cards Gallery (never forces activation) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#F5EFE0] inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#DFB85B]" />
              Galeria dostępnych kart i paszportów Phygital ({phygitalCards.length})
            </h2>
            <span className="text-xs text-[#9A8F73]">Kliknij dowolną kartę, aby obejrzeć jej specyfikację DPP</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {phygitalCards.map((card) => {
              const isSelected = displayCard?.nfcUid === card.nfcUid;
              return (
                <button
                  key={card.nfcUid}
                  type="button"
                  onClick={() => setActivePassport(card)}
                  className={`text-left rounded-xl border p-4 transition-colors flex gap-3.5 items-center cursor-pointer ${
                    isSelected
                      ? 'bg-[#181D15] border-[#DFB85B]'
                      : 'bg-[#15120C] border-[#332C1D] hover:border-[#4D422B]'
                  }`}
                >
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#0B0A07] border border-[#332C1D] shrink-0">
                    <SafeImage src={card.imageUrl} alt={card.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-[#DFB85B] truncate">{card.serialNumber}</span>
                      <span className={card.status === 'active' ? 'text-[#10B981]' : 'text-[#E4CA86]'}>
                        {card.edition}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#F5EFE0] truncate">{card.title}</p>
                    <p className="text-[11px] text-[#9A8F73] truncate">{card.materialSpec}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Material & Personalization Configurator */}
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#332C1D] pb-4">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#DFB85B] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                KONFIGURATOR KART PHYGITAL DCD · OD 19 PLN DO UNIKATÓW JUBILERSKICH 39 000 PLN
              </p>
              <h2 className="text-xl font-semibold text-[#F5EFE0]">
                Wybierz materiał, eko-wykończenie i personalizację funkcji kodowej
              </h2>
            </div>
            <div className="text-right font-mono tabular-nums">
              <span className="text-[10px] text-[#9A8F73] block">CENA SKONFIGUROWANEJ KARTY</span>
              <span className="text-2xl font-bold text-[#DFB85B]">
                {selectedFinish.pricePln.toLocaleString('pl-PL')} PLN
              </span>
            </div>
          </div>

          {/* 4 Material Tiers */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {PHYGITAL_MATERIAL_OPTIONS.map((opt) => {
              const active = opt.id === selectedMatId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedMatId(opt.id)}
                  className={`text-left rounded-xl p-4 border transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#191F15] border-[#DFB85B]'
                      : 'bg-[#0F0D09] border-[#332C1D] hover:border-[#4D422B]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#DFB85B]">{opt.priceRangeLabel}</span>
                      {opt.materialGroup === 'metale_szlachetne_vip' && (
                        <Crown className="w-4 h-4 text-[#D4AF37] shrink-0" />
                      )}
                    </div>
                    <h3 className="text-xs font-semibold text-[#F5EFE0] leading-snug">{opt.label}</h3>
                    <p className="text-[11px] text-[#9A8F73] leading-relaxed">{opt.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#10B981]">
                    <Leaf className="w-3 h-3 shrink-0" />
                    {opt.ecoTag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Finish Sub-Variant & Personalization Fields */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end text-xs">
            <div className="lg:col-span-4 space-y-1.5">
              <label className="text-[#B4AA8C]">Wariant wykończenia i cena</label>
              <select
                value={selectedFinishIdx}
                onChange={(e) => setSelectedFinishIdx(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              >
                {availableFinishes.map((fin, idx) => (
                  <option key={fin.label} value={idx}>
                    {fin.label} — {fin.pricePln.toLocaleString('pl-PL')} PLN
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 space-y-1.5">
              <label className="text-[#B4AA8C]">Grawer / Dedykacja na karcie</label>
              <input
                type="text"
                maxLength={60}
                value={customEngraving}
                onChange={(e) => setCustomEngraving(e.target.value)}
                placeholder="np. Jan Kowalski · 1/1"
                className="w-full px-3 py-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
            </div>

            <div className="lg:col-span-3 space-y-1.5">
              <label className="text-[#B4AA8C]">Funkcja kodowa / Patronat gada</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedReptileCode}
                  onChange={(e) => setSelectedReptileCode(e.target.value)}
                  className="px-2.5 py-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
                >
                  {reptiles.map((r) => (
                    <option key={r.id} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={50}
                  value={customVipCodeFeature}
                  onChange={(e) => setCustomVipCodeFeature(e.target.value)}
                  placeholder="Funkcja VIP"
                  className="px-2.5 py-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={handleAddConfiguredCardToCart}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Do koszyka
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Scanner Left / Live DPP Passport Viewer Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: NFC Scanner & Activation Flow */}
        <div className="lg:col-span-5 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-7 space-y-6 no-print">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#F5EFE0]">Skaner tagu NFC</h2>
            <span className="text-xs font-mono text-[#9A8F73]">
              {webNfcSupported ? 'Web NFC dostępne' : 'Tryb UID / symulacja'}
            </span>
          </div>

          <div className="relative rounded-xl bg-[#0F0D09] border border-[#332C1D] p-7 flex flex-col items-center justify-center text-center space-y-4 overflow-hidden">
            <div className="relative flex items-center justify-center w-20 h-20">
              {scanning && (
                <>
                  <span className="absolute inset-0 rounded-full border border-[#DFB85B] nfc-ring" />
                  <span
                    className="absolute inset-0 rounded-full border border-[#DFB85B]/60 nfc-ring"
                    style={{ animationDelay: '0.6s' }}
                  />
                </>
              )}
              <div
                className={`w-16 h-16 rounded-full border flex items-center justify-center transition-colors ${
                  scanning
                    ? 'bg-[#DFB85B]/15 border-[#DFB85B] text-[#DFB85B]'
                    : 'bg-[#1E1A11] border-[#4D422B] text-[#D6CAA8]'
                }`}
              >
                <Nfc className="w-7 h-7" />
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F5EFE0]">
                {scanning ? 'Skanowanie chipu NFC...' : 'Zbliż kartę NFC lub wpisz kod UID'}
              </p>
              <p className="text-xs text-[#9A8F73] max-w-xs leading-relaxed">
                {webNfcSupported
                  ? 'Naciśnij przycisk poniżej i przyłóż kartę DilloCrocodillo do anteny telefonu.'
                  : 'Natywne Web NFC działa w przeglądarce Chrome na Androidzie. Na komputerze i iOS wpisz kod UID z certyfikatu lub przetestuj wolny tag.'}
              </p>
            </div>

            <button
              type="button"
              disabled={scanning}
              onClick={() => void startWebNfcScan()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] bg-[#181C15] text-[#F5EFE0] hover:border-[#DFB85B] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#DFB85B]" />
              {webNfcSupported ? 'Uruchom czytnik Web NFC' : 'Sprawdź czytnik Web NFC'}
            </button>
          </div>

          {!user && (
            <div className="p-4 rounded-xl bg-[#181C15] border border-[#4D422B] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <span className="text-[#D6CAA8]">
                Zaloguj się, aby przypisać paszport DPP do swojego konta.
              </span>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-3.5 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Zaloguj przez Google
              </button>
            </div>
          )}

          {/* Manual UID Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runActivation(manualUid);
            }}
            className="space-y-2.5"
          >
            <label htmlFor="nfc-uid-input" className="text-xs font-medium text-[#B4AA8C]">
              Aktywacja ręczna kodem UID z karty / metki
            </label>
            <div className="flex gap-2">
              <input
                id="nfc-uid-input"
                type="text"
                maxLength={64}
                value={manualUid}
                onChange={(e) => setManualUid(e.target.value.toUpperCase())}
                placeholder="np. NFC-DC-2026-001"
                className="flex-1 px-3 py-2.5 text-xs font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder:text-[#8C8266] focus:border-[#DFB85B]"
              />
              <button
                type="submit"
                disabled={scanning || !manualUid.trim()}
                className="px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Aktywuj
              </button>
            </div>
          </form>

          {scanStatus && (
            <div className="p-3 rounded-lg bg-[#191E16] border border-[#DFB85B]/40 text-xs text-[#E0F66A] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{scanStatus}</span>
            </div>
          )}

          {scanError && (
            <div className="p-3 rounded-lg bg-red-950/30 border border-red-900/50 text-xs text-red-300">
              {scanError}
            </div>
          )}

          {justActivatedCard && (
            <div className="p-4 rounded-xl bg-[#102016] border border-[#10B981]/60 space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <Crown className="w-4 h-4 text-[#DFB85B] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#F5EFE0]">
                    Karta zarejestrowana · Strefa Ekskluzywna VIP odblokowana
                  </p>
                  <p className="text-[#B4AA8C] leading-relaxed">
                    Paszport <span className="font-mono text-[#10B981]">{justActivatedCard.serialNumber}</span> jest teraz
                    przypisany do Twojego profilu. Odblokowano rabat -15% na bilety w Cyfrowym Ogrodzie ZOO, prywatne raporty
                    karmienia oraz certyfikat DPP.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setView('client')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                >
                  Otwórz Strefę VIP w Panelu Klienta
                </button>
                <button
                  type="button"
                  onClick={() => setView('atlas')}
                  className="px-3.5 py-1.5 rounded-lg border border-[#10B981]/60 text-[#10B981] hover:bg-[#162D20] cursor-pointer"
                >
                  Cyfrowy Ogród ZOO (-15%)
                </button>
              </div>
            </div>
          )}

          {/* Quick Test Unclaimed Tags Tray */}
          <div className="pt-4 border-t border-[#332C1D] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#F5EFE0]">Pula tagów gotowych do testu</span>
              <span className="text-[#9A8F73] tabular-nums">{unclaimedPhygitalCards.length} dostępnych</span>
            </div>
            {unclaimedPhygitalCards.length === 0 ? (
              <p className="text-xs text-[#9A8F73]">
                Wszystkie karty w puli zostały aktywowane. Możesz skonfigurować nową kartę powyżej lub przeglądać swoją kolekcję.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {unclaimedPhygitalCards.slice(0, 6).map((card) => (
                  <div
                    key={card.nfcUid}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0F0D09] border border-[#332C1D] hover:border-[#4D422B] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setActivePassport(card)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-mono text-[#DFB85B] truncate">{card.nfcUid}</div>
                      <div className="text-xs text-[#D6CAA8] truncate">{card.title}</div>
                      <div className="text-[11px] text-[#8C8266]">
                        {card.serialNumber} · {card.edition}
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={scanning}
                      onClick={() => void runActivation(card.nfcUid)}
                      className="px-3 py-1.5 text-[11px] font-semibold rounded-md bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#DFB85B] hover:text-[#0B0A07] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Zeskanuj
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Digital Product Passport (DPP) Interactive Card */}
        <div className="lg:col-span-7 space-y-6">
          {displayCard ? (
            <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden">
              {/* Grafika karty */}
              <div className="relative h-64 sm:h-72 bg-[#0B0A07] border-b border-[#332C1D] overflow-hidden">
                <SafeImage
                  src={displayCard.imageUrl}
                  alt={displayCard.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A07] via-[#0B0A07]/45 to-transparent" />
                <div className="absolute top-5 left-6 right-6 flex items-center justify-between text-xs font-mono text-[#F5EFE0]">
                  <span className="inline-flex items-center gap-2 text-[#E4CA86] font-semibold">
                    <BrandLogo variant="emblem" className="w-7 h-6" />
                    <span>DCD · DILLOCROCODILLO · DPP</span>
                  </span>
                  <span
                    className={
                      displayCard.status === 'active'
                        ? 'text-[#DFB85B]'
                        : displayCard.status === 'revoked'
                        ? 'text-red-400'
                        : 'text-amber-300'
                    }
                  >
                    {PHYGITAL_STATUS_LABELS[displayCard.status]}
                  </span>
                </div>
                <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#D6CAA8]">
                      {displayCard.serialNumber} · Edycja {displayCard.edition} · {displayCard.dropName}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-semibold text-[#F5EFE0] mt-1">
                      {displayCard.title}
                    </h2>
                  </div>
                  <div className="font-mono text-xs text-[#DFB85B] bg-black/65 px-3 py-1.5 rounded-md border border-[#4D422B] self-start sm:self-auto">
                    {displayCard.nfcUid}
                  </div>
                </div>
              </div>

              {/* Podgląd suwakowy kart z Marketplace bezpośrednio pod grafiką karty */}
              <div className="p-5 sm:p-6 bg-[#0F0D09] border-b border-[#332C1D] space-y-3 no-print">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#E4CA86]">
                      Podgląd suwakowy kart z Marketplace
                    </h3>
                    <button
                      type="button"
                      onClick={() => setView('marketplace')}
                      className="text-[11px] font-medium text-[#DFB85B] hover:underline cursor-pointer"
                    >
                      Przejdź do sklepu
                    </button>
                  </div>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => scrollMarketplaceCards(-1)}
                      aria-label="Poprzednie karty z Marketplace"
                      className="p-1.5 rounded-md border border-[#332C1D] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollMarketplaceCards(1)}
                      aria-label="Następne karty z Marketplace"
                      className="p-1.5 rounded-md border border-[#332C1D] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  ref={marketplaceSliderRef}
                  className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5"
                >
                  {marketplaceCardProducts.length > 0
                    ? marketplaceCardProducts.map((item) => (
                        <div
                          key={item.id}
                          className="snap-start shrink-0 w-[215px] rounded-xl bg-[#15120C] border border-[#332C1D] overflow-hidden flex flex-col justify-between"
                        >
                          <button
                            type="button"
                            onClick={() => setView('marketplace')}
                            className="block w-full aspect-[16/10] bg-[#0B0A07] overflow-hidden cursor-pointer"
                          >
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              cropQuadrant={item.imageCrop || 'none'}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          <div className="p-3 space-y-2">
                            <p className="text-xs font-semibold text-[#F5EFE0] truncate">{item.name}</p>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs text-[#DFB85B] tabular-nums">
                                {item.pricePln} PLN
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  addToCart(item, item.variants[0] || 'Standard', 1);
                                  setCartOpen(true);
                                }}
                                className="px-2.5 py-1 text-[11px] font-semibold rounded bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#DFB85B] hover:text-[#0B0A07] transition-colors cursor-pointer"
                              >
                                Do koszyka
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    : PHYGITAL_MATERIAL_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedMatId(opt.id)}
                          className={`snap-start shrink-0 w-[215px] text-left rounded-xl border transition-colors overflow-hidden flex flex-col justify-between cursor-pointer ${
                            selectedMatId === opt.id
                              ? 'bg-[#1E1A11] border-[#DFB85B]'
                              : 'bg-[#15120C] border-[#332C1D] hover:border-[#4D422B]'
                          }`}
                        >
                          <div className="w-full aspect-[16/10] bg-[#0B0A07] overflow-hidden">
                            <SafeImage
                              src={ASSETS.phygitalCard}
                              alt={opt.label}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-mono text-[10px] text-[#DFB85B]">{opt.priceRangeLabel}</p>
                              <span className="text-[10px] text-[#9A8F73]">Marketplace</span>
                            </div>
                            <p className="text-xs font-semibold text-[#F5EFE0] line-clamp-2">{opt.label}</p>
                          </div>
                        </button>
                      ))}
                </div>
              </div>

              {/* Informacje o karcie rozsuwane szufladkowo */}
              <div className="p-6 sm:p-8 space-y-3">
                <div className="flex items-center justify-between gap-3 pb-2">
                  <h3 className="text-sm font-semibold text-[#F5EFE0]">
                    Informacje o karcie (rozsuwane szufladkowo)
                  </h3>
                  <span className="text-[11px] text-[#9A8F73]">Kliknij szufladkę, aby rozwinąć</span>
                </div>

                {/* Szufladka 1: Specyfikacja, partia i certyfikat EKO */}
                <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleDrawer('specs')}
                    aria-expanded={openDrawers.specs}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#1E1A11] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Layers className="w-4 h-4 text-[#DFB85B] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5EFE0]">
                          Specyfikacja, partia i certyfikat EKO
                        </p>
                        <p className="text-[11px] text-[#9A8F73] truncate">
                          {displayCard.productName} · {displayCard.originBatch}
                        </p>
                      </div>
                    </div>
                    {openDrawers.specs ? (
                      <ChevronUp className="w-4 h-4 text-[#DFB85B] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#9A8F73] shrink-0" />
                    )}
                  </button>

                  {openDrawers.specs && (
                    <div className="px-4 pb-4 pt-3 border-t border-[#332C1D]">
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-xs">
                        <div className="pb-3 border-b border-[#1E1A11]">
                          <dt className="text-[#9A8F73]">Powiązany produkt</dt>
                          <dd className="text-[#F5EFE0] font-medium mt-1">
                            {displayCard.productName}{' '}
                            <span className="font-mono text-[#9A8F73]">({displayCard.productSku})</span>
                          </dd>
                        </div>
                        <div className="pb-3 border-b border-[#1E1A11]">
                          <dt className="text-[#9A8F73]">Partia i pochodzenie</dt>
                          <dd className="text-[#F5EFE0] mt-1">{displayCard.originBatch}</dd>
                        </div>
                        <div className="pb-3 border-b border-[#1E1A11]">
                          <dt className="text-[#9A8F73]">Specyfikacja materiałowa</dt>
                          <dd className="text-[#F5EFE0] mt-1">{displayCard.materialSpec}</dd>
                        </div>
                        <div className="pb-3 border-b border-[#1E1A11]">
                          <dt className="text-[#9A8F73]">Historia transferów</dt>
                          <dd className="text-[#F5EFE0] font-mono tabular-nums mt-1">
                            {displayCard.transferCount} rejestracji własności
                          </dd>
                        </div>
                        {displayCard.hempEcoCertCode && (
                          <div className="pb-2 sm:col-span-2">
                            <dt className="text-[#9A8F73] inline-flex items-center gap-1">
                              <Leaf className="w-3 h-3 text-[#10B981]" /> Certyfikat Eko / Konopny
                            </dt>
                            <dd className="text-[#10B981] font-mono mt-1">{displayCard.hempEcoCertCode}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}
                </div>

                {/* Szufladka 2: Status weryfikacji, podpis SHA-256 i blockchain */}
                <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleDrawer('crypto')}
                    aria-expanded={openDrawers.crypto}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#1E1A11] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Fingerprint className="w-4 h-4 text-[#DFB85B] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5EFE0]">
                          Weryfikacja oryginalności, podpis SHA-256 i eksport DPP
                        </p>
                        <p className="text-[11px] text-[#9A8F73] truncate">
                          {PHYGITAL_STATUS_LABELS[displayCard.status]} · JSON / Druk / SHA-256
                        </p>
                      </div>
                    </div>
                    {openDrawers.crypto ? (
                      <ChevronUp className="w-4 h-4 text-[#DFB85B] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#9A8F73] shrink-0" />
                    )}
                  </button>

                  {openDrawers.crypto && (
                    <div className="px-4 pb-4 pt-3 border-t border-[#332C1D] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <ShieldCheck
                            className={`w-5 h-5 shrink-0 ${
                              displayCard.status === 'active'
                                ? 'text-[#DFB85B]'
                                : displayCard.status === 'revoked'
                                ? 'text-red-400'
                                : 'text-amber-400'
                            }`}
                          />
                          <div>
                            <p className="text-xs font-semibold text-[#F5EFE0]">
                              {displayCard.status === 'active'
                                ? 'Zweryfikowany oryginał · Przypisany właścicielowi'
                                : displayCard.status === 'revoked'
                                ? 'Certyfikat unieważniony przez administratora'
                                : 'Oryginalny tag NFC gotowy do pierwszej aktywacji'}
                            </p>
                            <p className="text-[11px] text-[#9A8F73]">
                              {displayCard.status === 'active'
                                ? `Właściciel: ${
                                    !user
                                      ? 'Zweryfikowany kolekcjoner DCD (ukryty dla gości)'
                                      : displayCard.ownerId === user.uid || isAdmin
                                      ? displayCard.ownerName
                                      : resolveCommunityNickname(
                                          displayCard.ownerName,
                                          displayCard.ownerId || displayCard.id
                                        )
                                  } · Aktywacja: ${
                                    displayCard.claimedAt
                                      ? new Date(displayCard.claimedAt).toLocaleString('pl-PL')
                                      : '—'
                                  }`
                                : 'Po zeskanowaniu paszport zostanie trwale przypisany do konta klienta.'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 no-print">
                          <button
                            type="button"
                            onClick={() => downloadDppCertificate(displayCard)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] hover:border-[#4D422B] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            JSON
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] hover:border-[#4D422B] cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Drukuj
                          </button>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#15120C] border border-[#332C1D] space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#B4AA8C] font-medium">
                            Podpis kryptograficzny DPP (SHA-256)
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyHash(displayCard.dppHash)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#DFB85B] hover:underline no-print cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedHash ? 'Skopiowano' : 'Kopiuj'}
                          </button>
                        </div>
                        <p className="font-mono text-[11px] text-[#D6CAA8] break-all select-all">
                          {displayCard.dppHash}
                        </p>
                        {displayCard.blockchainTwinHash && (
                          <p className="font-mono text-[10px] text-[#9A8F73] break-all pt-1 border-t border-[#1E1A11]">
                            Digital Twin Blockchain / Szwalnia: {displayCard.blockchainTwinHash}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Szufladka 3: Tokenizacja $DCD, VIP Token-Gate i patronat gada */}
                <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleDrawer('vip')}
                    aria-expanded={openDrawers.vip}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#1E1A11] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Coins className="w-4 h-4 text-[#DFB85B] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5EFE0]">
                          Tokenizacja $DCD, VIP Token-Gate i patronat gada
                        </p>
                        <p className="text-[11px] text-[#9A8F73] truncate">
                          {displayCard.memcoinAllocation ? `+${displayCard.memcoinAllocation} $DCD` : 'Program Opiekuna'} ·{' '}
                          {displayCard.linkedReptileName || displayCard.linkedReptileCode || 'Ochrona Crocodilia'}
                        </p>
                      </div>
                    </div>
                    {openDrawers.vip ? (
                      <ChevronUp className="w-4 h-4 text-[#DFB85B] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#9A8F73] shrink-0" />
                    )}
                  </button>

                  {openDrawers.vip && (
                    <div className="px-4 pb-4 pt-3 border-t border-[#332C1D] space-y-4">
                      {displayCard.memcoinAllocation && (
                        <div className="flex items-center justify-between gap-3 text-xs p-3 rounded-lg bg-[#15120C] border border-[#332C1D]">
                          <span className="text-[#9A8F73]">Bonus tokenizacji przy karcie:</span>
                          <span className="text-[#DFB85B] font-mono font-semibold">
                            +{displayCard.memcoinAllocation} $DCD
                          </span>
                        </div>
                      )}

                      {displayCard.status === 'active' && (
                        <div className="p-3.5 rounded-xl bg-[#141A13] border border-[#10B981]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <span className="text-[#10B981] font-medium">
                            Odblokowano dostęp VIP Token-Gate: prywatne raporty karmienia i kamery ZOO.
                          </span>
                          <button
                            type="button"
                            onClick={() => setView('atlas')}
                            className="inline-flex items-center gap-1 text-[#DFB85B] hover:underline cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Otwórz Atlas ZOO
                          </button>
                        </div>
                      )}

                      {displayCard.linkedReptileCode && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="text-xs">
                            <span className="text-[#9A8F73]">Patronat nad osobnikiem: </span>
                            <span className="text-[#F5EFE0] font-medium">
                              {displayCard.linkedReptileName || displayCard.linkedReptileCode}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => jumpToReptileOnMap(displayCard.linkedReptileCode)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E1A11] text-[#DFB85B] hover:bg-[#332C1D] transition-colors whitespace-nowrap shrink-0 no-print cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Lokalizuj na mapie live
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-12 text-center text-sm text-[#9A8F73]">
              Wybierz kartę z galerii lub zeskanuj tag NFC, aby wyświetlić jej paszport produktu.
            </div>
          )}

          {myPhygitalCards.length > 0 && (
            <div className="space-y-3 no-print">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#F5EFE0]">
                  Twoje aktywowane paszporty DPP ({myPhygitalCards.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setView('client')}
                  className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
                >
                  Otwórz w Panelu Klienta
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myPhygitalCards.map((card) => (
                  <button
                    key={card.nfcUid}
                    type="button"
                    onClick={() => setActivePassport(card)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      displayCard?.nfcUid === card.nfcUid
                        ? 'bg-[#1E1A11] border-[#DFB85B]'
                        : 'bg-[#15120C] border-[#332C1D] hover:border-[#4D422B]'
                    }`}
                  >
                    <div className="text-[11px] font-mono text-[#DFB85B]">
                      {card.serialNumber} · {card.nfcUid}
                    </div>
                    <div className="text-sm font-semibold text-[#F5EFE0] mt-1 truncate">{card.title}</div>
                    <div className="text-xs text-[#9A8F73] mt-0.5 truncate">{card.dropName}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

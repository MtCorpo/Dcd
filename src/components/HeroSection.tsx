import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Nfc,
  Shield,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { resolveProductVariantPrice, useApp } from '../context/AppContext';
import { ASSETS, PHYGITAL_MATERIAL_OPTIONS } from '../data/seedData';
import { ACTIVE_MARKETPLACE_CATEGORIES, CATEGORY_LABELS } from '../types';
import { HomeLiveMapsSection } from './HomeLiveMapsSection';
import { SafeImage } from './SafeImage';
import { formatPrice, T, useMarketPrefs } from '../lib/marketPrefs';

export const HeroSection: React.FC = () => {
  const { setView, products, siteConfig, addToCart, setCartOpen } = useApp();
  const { lang, currency } = useMarketPrefs();
  const t = T[lang];
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const cardMarketplaceSliderRef = useRef<HTMLDivElement | null>(null);
  const [openCardDrawers, setOpenCardDrawers] = useState<{
    nfc: boolean;
    telemetry: boolean;
    dpp: boolean;
  }>({
    nfc: false,
    telemetry: false,
    dpp: false,
  });

  const categoryOrder = new Map(ACTIVE_MARKETPLACE_CATEGORIES.map((c, i) => [c, i]));
  const activeProducts = products
    .filter((p) => p.isActive)
    .sort(
      (a, b) =>
        (categoryOrder.get(a.category) ?? 99) - (categoryOrder.get(b.category) ?? 99) ||
        Number(b.featured) - Number(a.featured)
    );
  const marketplaceCardProducts = useMemo(
    () => activeProducts.filter((p) => p.category === 'phygital' || p.includesPhygitalNfc),
    [activeProducts]
  );

  const scrollSlider = (direction: -1 | 1) => {
    if (!sliderRef.current) return;
    sliderRef.current.scrollBy({
      left: direction * 360,
      behavior: 'smooth',
    });
  };

  const scrollCardMarketplaceSlider = (direction: -1 | 1) => {
    cardMarketplaceSliderRef.current?.scrollBy({
      left: direction * 260,
      behavior: 'smooth',
    });
  };

  const toggleCardDrawer = (key: 'nfc' | 'telemetry' | 'dpp') => {
    setOpenCardDrawers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const heroHeightClass =
    siteConfig.heroHeightMode === 'compact'
      ? 'min-h-[400px] lg:min-h-[460px]'
      : siteConfig.heroHeightMode === 'tall'
      ? 'min-h-[580px] lg:min-h-[680px]'
      : 'min-h-[500px] lg:min-h-[580px]';

  const cardRoundClass =
    siteConfig.cardRadiusPx <= 8
      ? 'rounded-lg'
      : siteConfig.cardRadiusPx <= 14
      ? 'rounded-xl'
      : 'rounded-2xl';

  return (
    <div className="space-y-24 pb-20">
      {/* 1. Full-Bleed Hero with configurable live backdrop */}
      <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-6 space-y-6">
        <div
          className={`relative ${cardRoundClass} overflow-hidden border border-[#332C1D] bg-[#0B0A07] ${heroHeightClass} flex items-end`}
        >
          <SafeImage
            src={siteConfig.heroImageUrl || ASSETS.brandLogo}
            alt="DCD DilloCrocodillo — Oficjalny Portal o Krokodylach"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B0A07]/95 via-[#0B0A07]/55 to-[#0B0A07]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B0A07]/90 via-[#0B0A07]/45 to-transparent"
          />

          <div className="relative z-10 max-w-2xl p-7 sm:p-11 lg:p-14 space-y-5">
            <h1 className="font-stencil uppercase text-[2.2rem] sm:text-5xl lg:text-[3.4rem] tracking-[0.025em] leading-[1.04] text-[#F5EFE0] drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)]">
              {siteConfig.heroTitle}
            </h1>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setView('map')}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-bold tracking-[0.04em] uppercase rounded-lg bg-[var(--color-accent)] text-[#0B0A07] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crosshair className="w-4 h-4" />
                {siteConfig.heroPrimaryCtaLabel}
              </button>
              <button
                type="button"
                onClick={() => setView('marketplace')}
                className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold tracking-[0.04em] uppercase rounded-lg border border-[#4D422B] bg-[#0F0D09]/85 text-[#F5EFE0] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {siteConfig.heroSecondaryCtaLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setView('about')}
                className="inline-flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold tracking-[0.04em] uppercase rounded-lg border border-[#E4CA86]/45 bg-[#0F0D09]/85 text-[#E4CA86] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                O nas &amp; NFC
              </button>
            </div>
          </div>
        </div>

        {/* 3-tier vertical live maps: Online members (10-20 km blur) -> Random pseudonym preview -> Chipped crocodiles (10-20 km blur) */}
        <HomeLiveMapsSection />
      </section>

      {/* 2. Marketplace DCD — Horizontal Slider Preview */}
      <section className="max-w-[1360px] mx-auto px-5 sm:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#332C1D] pb-5">
          <h2 className="font-stencil text-2xl sm:text-3xl tracking-[0.03em] uppercase text-[#F5EFE0]">
            {siteConfig.marketplaceTitle}
          </h2>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollSlider(-1)}
                aria-label="Przewiń artykuły w lewo"
                className="p-2 rounded-lg border border-[#332C1D] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollSlider(1)}
                aria-label="Przewiń artykuły w prawo"
                className="p-2 rounded-lg border border-[#332C1D] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setView('marketplace')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#DFB85B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.goShop}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={sliderRef}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3"
        >
          {activeProducts.length === 0
            ? ACTIVE_MARKETPLACE_CATEGORIES.map((cat, idx) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setView('marketplace')}
                  className="snap-start shrink-0 w-[240px] sm:w-[270px] text-left p-5 rounded-xl bg-[#15120C] border border-[#332C1D] hover:border-[#DFB85B] transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1.5">
                    <p className="font-mono text-[10px] text-[#E4CA86]">
                      KAT-{String(idx + 1).padStart(2, '0')}
                    </p>
                    <p className="text-sm font-semibold text-[#F5EFE0]">{CATEGORY_LABELS[cat]}</p>
                  </div>
                  <div className="pt-3 border-t border-[#332C1D] flex items-center justify-between text-[11px] text-[#9A8F73]">
                    <span>0 artykułów</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#DFB85B]" />
                  </div>
                </button>
              ))
            : activeProducts.map((product) => (
                <article
                  key={product.id}
                  className="snap-start shrink-0 w-[280px] sm:w-[320px] lg:w-[340px] group bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#4D422B]"
                >
                  <button
                    type="button"
                    onClick={() => setView('marketplace')}
                    className="block w-full aspect-[6/5] bg-[#0F0D09] overflow-hidden text-left cursor-pointer"
                  >
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.name}
                      cropQuadrant={product.imageCrop || 'none'}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-xs text-[#9A8F73] flex items-center gap-2">
                        <span>{CATEGORY_LABELS[product.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.dropName}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#F5EFE0] leading-snug">
                        {product.name}
                      </h3>
                      {product.includesPhygitalNfc && (
                        <p className="text-xs text-[#DFB85B]">Zawiera tag NFC i paszport DPP</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#332C1D] flex items-center justify-between gap-3">
                      <span className="font-mono text-base font-semibold text-[#F5EFE0] tabular-nums">
                        {formatPrice(resolveProductVariantPrice(product, product.variants[0] || 'Standard'), currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(product, product.variants[0] || 'Standard', 1);
                          setCartOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#DFB85B] hover:text-[#0B0A07] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {t.addToCart}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
        </div>
      </section>

      {/* 3. Karty DCD: Grafika z kartą na górze -> Podgląd suwakowy kart z Marketplace -> Zeskanuj tag NFC + rozsuwane szufladki */}
      <section className="max-w-[1360px] mx-auto px-5 sm:px-8">
        <div className={`bg-[#15120C] border border-[#332C1D] ${cardRoundClass} overflow-hidden`}>
          {/* 3A. Grafika z kartą nad napisem Zeskanuj tag NFC */}
          <div className="relative h-64 sm:h-80 lg:h-[380px] bg-[#0B0A07] border-b border-[#332C1D] overflow-hidden">
            <SafeImage
              src={ASSETS.phygitalCard}
              alt="Metalowa karta kolekcjonerska Phygital NFC DCD DilloCrocodillo"
              className="w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B0A07]/65 via-transparent to-transparent pointer-events-none"
            />
          </div>

          {/* 3B. Podgląd suwakowy kart z Marketplace bezpośrednio pod grafiką karty */}
          <div className="p-6 sm:p-8 bg-[#0F0D09] border-b border-[#332C1D] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#E4CA86]">
                  Podgląd suwakowy kart z Marketplace
                </h3>
                <button
                  type="button"
                  onClick={() => setView('marketplace')}
                  className="text-xs font-medium text-[#DFB85B] hover:underline cursor-pointer"
                >
                  {t.goShop}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollCardMarketplaceSlider(-1)}
                  aria-label="Poprzednie karty z Marketplace"
                  className="p-1.5 rounded-md border border-[#332C1D] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCardMarketplaceSlider(1)}
                  aria-label="Następne karty z Marketplace"
                  className="p-1.5 rounded-md border border-[#332C1D] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div
              ref={cardMarketplaceSliderRef}
              className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5"
            >
              {marketplaceCardProducts.length > 0
                ? marketplaceCardProducts.map((item) => (
                    <div
                      key={item.id}
                      className="snap-start shrink-0 w-[230px] sm:w-[250px] rounded-xl bg-[#15120C] border border-[#332C1D] overflow-hidden flex flex-col justify-between"
                    >
                      <button
                        type="button"
                        onClick={() => setView('marketplace')}
                        className="block w-full aspect-[6/5] bg-[#0B0A07] overflow-hidden cursor-pointer"
                      >
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          cropQuadrant={item.imageCrop || 'none'}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <div className="p-3.5 space-y-2">
                        <p className="text-xs font-semibold text-[#F5EFE0] truncate">{item.name}</p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-[#DFB85B] tabular-nums">
                            {formatPrice(resolveProductVariantPrice(item, item.variants[0] || 'Standard'), currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              addToCart(item, item.variants[0] || 'Standard', 1);
                              setCartOpen(true);
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#DFB85B] hover:text-[#0B0A07] transition-colors cursor-pointer"
                          >
                            {t.cart}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                : PHYGITAL_MATERIAL_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setView('marketplace')}
                      className="snap-start shrink-0 w-[230px] sm:w-[250px] text-left rounded-xl bg-[#15120C] border border-[#332C1D] hover:border-[#DFB85B] transition-colors overflow-hidden flex flex-col justify-between cursor-pointer"
                    >
                      <div className="w-full aspect-[6/5] bg-[#0B0A07] overflow-hidden">
                        <SafeImage
                          src={ASSETS.phygitalCard}
                          alt={opt.label}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 space-y-1.5">
                        <p className="font-mono text-[10px] text-[#DFB85B]">{opt.priceRangeLabel}</p>
                        <p className="text-xs font-semibold text-[#F5EFE0] line-clamp-2">{opt.label}</p>
                      </div>
                    </button>
                  ))}
            </div>
          </div>

          {/* 3C. Napis Zeskanuj tag NFC + rozsuwane szufladki z informacjami o karcie */}
          <div className="p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#E4CA86]">Karty DCD · Technologia Phygital &amp; DPP</p>
                <h2 className="font-stencil text-2xl sm:text-4xl tracking-[0.025em] uppercase text-[#F5EFE0] leading-[1.08]">
                  {siteConfig.phygitalHeading}
                </h2>
                <p className="text-sm text-[#B4AA8C] leading-relaxed">
                  {siteConfig.phygitalSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => setView('phygital')}
                  className="px-5 py-2.5 text-sm font-bold tracking-[0.03em] uppercase rounded-lg bg-[var(--color-accent)] text-[#0B0A07] hover:brightness-110 transition-all cursor-pointer"
                >
                  Otwórz Karty DCD
                </button>
                <button
                  type="button"
                  onClick={() => setView('gallery')}
                  className="text-sm font-medium text-[#D6CAA8] hover:text-[#F5EFE0] underline underline-offset-4 cursor-pointer"
                >
                  Przejdź do galerii live
                </button>
              </div>
            </div>

            {/* Rozsuwane szufladki z informacjami o karcie */}
            <div className="lg:col-span-6 space-y-2.5">
              <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleCardDrawer('nfc')}
                  aria-expanded={openCardDrawers.nfc}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-xs font-semibold text-[#F5EFE0] hover:bg-[#1E1A11] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Nfc className="w-4 h-4 text-[#DFB85B] shrink-0" />
                    <span>Web NFC &amp; weryfikacja UID</span>
                  </span>
                  {openCardDrawers.nfc ? (
                    <ChevronUp className="w-4 h-4 text-[#DFB85B] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#9A8F73] shrink-0" />
                  )}
                </button>
                {openCardDrawers.nfc && (
                  <div className="px-4 pb-3.5 pt-1 text-xs text-[#B4AA8C] leading-relaxed border-t border-[#332C1D]/60">
                    Każda karta Phygital DCD posiada chip NFC NTAG 424 / 216 z podpisem SHA-256. Możesz odczytać ją smartfonem przez Web NFC lub aktywować kodem UID z certyfikatu.
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleCardDrawer('telemetry')}
                  aria-expanded={openCardDrawers.telemetry}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-xs font-semibold text-[#F5EFE0] hover:bg-[#1E1A11] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Odpowiedzialna telemetria i lokalizacja</span>
                  </span>
                  {openCardDrawers.telemetry ? (
                    <ChevronUp className="w-4 h-4 text-[#DFB85B] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#9A8F73] shrink-0" />
                  )}
                </button>
                {openCardDrawers.telemetry && (
                  <div className="px-4 pb-3.5 pt-1 text-xs text-[#B4AA8C] leading-relaxed border-t border-[#332C1D]/60">
                    Karta NFC łączy produkt z cyfrowym paszportem DPP. Dzikie gady in-situ chroni opóźnienie publikacji i blur ±25 km. Funkcja cyfrowego opiekuna jest obecnie niedostępna.
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleCardDrawer('dpp')}
                  aria-expanded={openCardDrawers.dpp}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-xs font-semibold text-[#F5EFE0] hover:bg-[#1E1A11] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#DFB85B] shrink-0" />
                    <span>Certyfikat EKO, warianty i tokenizacja $DCD</span>
                  </span>
                  {openCardDrawers.dpp ? (
                    <ChevronUp className="w-4 h-4 text-[#DFB85B] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#9A8F73] shrink-0" />
                  )}
                </button>
                {openCardDrawers.dpp && (
                  <div className="px-4 pb-3.5 pt-1 text-xs text-[#B4AA8C] leading-relaxed border-t border-[#332C1D]/60">
                    Dostępne od 19 PLN (cyfrowe DPP i eko-papier konopny) po edycje karbonowe, wegańską łuskę i metale szlachetne z bonusem $DCD.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

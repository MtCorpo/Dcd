import React from 'react';
import { Award, Check, Layers, Nfc, ShieldCheck, Sparkles, Tag } from 'lucide-react';
import { ASSETS } from '../data/seedData';
import type { NfcTagDesign, ProductCategory } from '../types';
import { CollectionMiniMockup1to1 } from './StudioProduct3DVisualizer';

export interface GarmentColorOption {
  name: string;
  hex: string;
  isLight: boolean;
}

export const TACTICAL_COLORWAYS: GarmentColorOption[] = [
  { name: 'Matte Black Tactical', hex: '#141513', isLight: false },
  { name: 'Navy Blue Tactical', hex: '#1E2B48', isLight: false },
  { name: 'Forest Green Tactical', hex: '#3B4B33', isLight: false },
  { name: 'Off-White Tactical', hex: '#E6E3DC', isLight: true },
  { name: 'Burgundy Tactical', hex: '#6B1F2E', isLight: false },
];

interface CollectionPresentationBoardProps {
  activeCategory: ProductCategory;
  activeCategoryLabel: string;
  activeSubModel: string;
  activeColor: GarmentColorOption;
  projectTitle: string;
  projectDropName: string;
  projectPricePln: number;
  projectSku: string;
  accentHex: string;
  composedPreviewUrl: string;
  realisticRendersByCat: Partial<Record<ProductCategory, string>>;
  standalonePlushUrl?: string | null;
  plushPrices: { cm30: number; cm40: number; cm200: number };
  nfcLabelText: string;
  nfcChipModel: NfcTagDesign['chipModel'];
  nfcSeamOffsetMm: number;
  stampText: string;
  onSelectColor: (c: GarmentColorOption) => void;
  onSelectCategoryAndCut: (cat: ProductCategory, subModel?: string) => void;
  onCreateCategory?: (cat: ProductCategory) => void;
}

export const CollectionPresentationBoard: React.FC<CollectionPresentationBoardProps> = ({
  activeCategory,
  activeCategoryLabel,
  activeSubModel,
  activeColor,
  projectTitle,
  projectDropName,
  projectPricePln,
  projectSku,
  accentHex,
  composedPreviewUrl,
  realisticRendersByCat,
  standalonePlushUrl,
  plushPrices,
  nfcLabelText,
  nfcChipModel,
  nfcSeamOffsetMm,
  stampText,
  onSelectColor,
  onSelectCategoryAndCut,
  onCreateCategory,
}) => {
  const activeTechniqueLabel =
    activeCategory === 'czapki'
      ? 'HAFT WYPUKŁY 3D'
      : activeCategory === 'bluzy' || activeCategory === 'kurtki'
      ? 'HAFT 3D + SITODRUK'
      : activeCategory === 'figurki_3d'
      ? 'RZEŹBA 3D + NFC'
      : 'SITODRUK / HAFT 3D';

  const plushVisualSrc =
    standalonePlushUrl || realisticRendersByCat.maskotki || ASSETS.plushSheet1;
  const figurineVisualSrc =
    realisticRendersByCat.figurki_3d || ASSETS.heroCroc;

  return (
    <div className="space-y-6">
      {/* BOARD 1: INDUSTRIAL STUDIO MULTI-COLORWAY FRONT & REAR SHOWCASE */}
      <div className="relative rounded-2xl border border-[#35393E] bg-[#16181A] overflow-hidden text-xs shadow-[0_24px_50px_rgba(0,0,0,0.65)]">
        {/* Concrete architectural reticle backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '84px 84px',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_18%,rgba(223,184,91,0.10)_0%,rgba(22,24,26,0.4)_52%,rgba(12,13,14,0.92)_100%)]"
        />

        <div className="relative z-10 p-5 sm:p-6 space-y-5">
          {/* Header Banner */}
          <div className="text-center space-y-1 border-b border-white/10 pb-4">
            <h3 className="font-stencil text-xl sm:text-2xl tracking-[0.06em] text-[#F5EFE0] uppercase">
              DILLOCROCODILLO • STREET TACTICAL SYSTEM // {projectDropName.toUpperCase()}
            </h3>
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[#C8C3B4]">
              {activeTechniqueLabel} // {activeCategoryLabel.toUpperCase()}
              {activeSubModel ? ` (${activeSubModel.toUpperCase()})` : ''} • SZYTE NA ZAMÓWIENIE (EKO MODEL BEZ NADPRODUKCJI)
            </p>
          </div>

          {/* TOP SECTION — ACTIVE EMBLEM / GRAPHIC DISPLAY */}
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-3">
              <div className="h-px flex-1 bg-white/15" />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D6CAA8] px-2">
                TOP SECTION — „{stampText || 'KROKODYL W WODZIE'}” LOGO DISPLAY ({projectSku})
              </span>
              <div className="h-px flex-1 bg-white/15" />
            </div>

            <div className="relative flex items-center justify-center py-4">
              {/* Target crosshairs behind emblem */}
              <div
                aria-hidden="true"
                className="w-52 h-52 sm:w-56 sm:h-56 rounded-full border border-white/10 flex items-center justify-center bg-[#101113]/75 shadow-[0_14px_34px_rgba(0,0,0,0.7)]"
              >
                <img
                  src={composedPreviewUrl}
                  alt={projectTitle}
                  className="w-40 h-40 sm:w-44 sm:h-44 object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)]"
                />
              </div>
            </div>
          </div>

          {/* MAIN SECTION — 5 COLORWAY FRONT & REAR + REAR EMBROIDERY DETAIL */}
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-3">
              <div className="h-px flex-1 bg-white/15" />
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#D6CAA8] px-2">
                MAIN SECTION — {activeCategoryLabel.toUpperCase()} (PRZÓD + TYŁ W 5 KOLORACH &amp; DETAL TYŁU)
              </span>
              <div className="h-px flex-1 bg-white/15" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {TACTICAL_COLORWAYS.map((cw) => {
                const isSelected = activeColor.hex === cw.hex;
                return (
                  <button
                    key={cw.name}
                    type="button"
                    onClick={() => onSelectColor(cw)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'bg-[#1D1E20] border-[#DFB85B] shadow-[0_0_0_1px_rgba(223,184,91,0.35)]'
                        : 'bg-[#111214]/90 border-white/10 hover:border-[#DFB85B]/60'
                    }`}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <CollectionMiniMockup1to1
                          productType={activeCategory}
                          subModel={activeSubModel}
                          fabricHex={cw.hex}
                          isLightFabric={cw.isLight}
                          accentHex={accentHex}
                          composedPreviewUrl={composedPreviewUrl}
                          realisticRenderUrl={realisticRendersByCat[activeCategory] || null}
                          standalonePlushUrl={activeCategory === 'maskotki' ? standalonePlushUrl : null}
                          isBackView={false}
                        />
                        <div className="text-center font-mono text-[9px] text-[#9A8F73] uppercase">Przód</div>
                      </div>
                      <div className="space-y-1">
                        <CollectionMiniMockup1to1
                          productType={activeCategory}
                          subModel={activeSubModel}
                          fabricHex={cw.hex}
                          isLightFabric={cw.isLight}
                          accentHex={accentHex}
                          composedPreviewUrl={composedPreviewUrl}
                          realisticRenderUrl={realisticRendersByCat[activeCategory] || null}
                          standalonePlushUrl={activeCategory === 'maskotki' ? standalonePlushUrl : null}
                          isBackView={true}
                        />
                        <div className="text-center font-mono text-[9px] text-[#9A8F73] uppercase">Tył</div>
                      </div>
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: cw.hex }}
                        />
                        <span className="font-mono text-[10px] font-semibold text-[#F5EFE0] uppercase truncate">
                          {cw.name}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] font-bold text-[#DFB85B] tabular-nums shrink-0">
                        {projectPricePln} PLN
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* 6th Tile: DETAL TYŁU // REAR EMBROIDERY & METKA DETAIL */}
              <div className="rounded-xl border border-white/15 bg-[#111214]/95 p-3 flex flex-col justify-between gap-2.5">
                <div className="relative rounded-lg overflow-hidden bg-[#1D241C] border border-white/10 aspect-[16/10] flex flex-col items-center justify-center p-3 text-center">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)',
                    }}
                  />
                  <img
                    src={composedPreviewUrl}
                    alt="Detal haftu"
                    className="relative z-10 w-14 h-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
                  />
                  <p className="relative z-10 font-stencil text-sm tracking-[0.14em] text-[#E4CA86] uppercase mt-1">
                    DILLOCROCODILLO 2026
                  </p>
                  <div className="relative z-10 mt-1.5 px-2.5 py-0.5 rounded bg-black/75 border border-[#DFB85B]/45 font-mono text-[9px] text-[#10B981]">
                    {nfcChipModel} · OFFSET {nfcSeamOffsetMm} MM · {nfcLabelText.slice(0, 26)}
                  </div>
                </div>

                <div className="space-y-0.5 text-center border-t border-white/10 pt-1.5">
                  <div className="font-mono text-[10px] font-semibold text-[#F5EFE0] uppercase">
                    DETAL TYŁU // REAR EMBROIDERY &amp; METKA DETAIL
                  </div>
                  <div className="font-mono text-[9px] text-[#C8C3B4] uppercase">
                    {activeTechniqueLabel} „DILLOCROCODILLO 2026” + LOGO KROKODYL
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Strip */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-center gap-3">
            <div className="px-4 py-1.5 rounded bg-[#0E0F10] border border-white/15 font-stencil text-sm tracking-[0.06em] text-[#F5EFE0] uppercase">
              SZYTE NA ZAMÓWIENIE — EKO MODEL BEZ NADPRODUKCJI // DOSTĘPNE OD {projectPricePln} PLN
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0D1A13] border border-[#10B981]/50 font-mono text-[10px] text-[#10B981]">
              <ShieldCheck className="w-3.5 h-3.5" />
              EKO SZYCIE &amp; NFC
            </span>
          </div>
        </div>
      </div>

      {/* BOARD 2: OFFICIAL MERCHANDISE & APPAREL CATALOG OVERVIEW */}
      <div className="rounded-2xl border border-[#35393E] bg-[#16181A] p-5 sm:p-6 space-y-5 text-xs shadow-[0_20px_44px_rgba(0,0,0,0.6)]">
        {/* Catalog Header */}
        <div className="text-center space-y-2 border-b border-white/10 pb-4">
          <h3 className="font-stencil text-xl sm:text-2xl tracking-[0.05em] text-[#F5EFE0] uppercase">
            DILLOCROCODILLO OFFICIAL MERCHANDISE &amp; APPAREL CATALOG
          </h3>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#B4AA8C]">
            STREET TACTICAL &amp; COLLECTOR SYSTEM // EKO MODEL - SZYTE NA ZAMÓWIENIE
          </p>
          <div className="mx-auto max-w-2xl px-4 py-1.5 rounded-lg border border-white/15 bg-[#101113] font-mono text-[10px] uppercase tracking-[0.1em] text-[#E4CA86]">
            EKO MODEL BEZ NADPRODUKCJI — SZYCIE NA ZAMÓWIENIE • CZAS REALIZACJI MOŻE BYĆ WYDŁUŻONY
          </div>
        </div>

        {/* TOP ROW: MASKOTKI (30 / 40 / 200 CM) + CZAPKI (5 KOLORÓW) + BRANDING, METKI & SYSTEM NFC */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 1. MASKOTKI PLUSZOWE DCD (30 / 40 / 200 CM SCALED TRIO) */}
          <div className="lg:col-span-4 rounded-xl border border-white/15 bg-[#101113] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-stencil text-sm tracking-[0.05em] text-[#F5EFE0] uppercase">
                MASKOTKI PLUSZOWE DCD // PLUSH
              </span>
              <span className="px-1.5 py-0.5 rounded border border-white/25 font-mono text-[8px] uppercase text-[#C8C3B4]">
                EKO SZYCIE
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 items-end pt-2">
              {[
                { cm: '30 cm', sub: 'Kompaktowa / Biurkowa', price: `${plushPrices.cm30} PLN`, heightClass: 'h-20' },
                { cm: '40 cm', sub: 'Standardowa', price: `${plushPrices.cm40} PLN`, heightClass: 'h-28' },
                { cm: '200 cm', sub: 'XXL / Gabarytowa', price: `od ${plushPrices.cm200} PLN`, heightClass: 'h-36' },
              ].map((tier) => (
                <button
                  key={tier.cm}
                  type="button"
                  onClick={() => onSelectCategoryAndCut('maskotki', `${tier.cm} Standard`)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <div className="w-full flex items-end justify-center">
                    <img
                      src={plushVisualSrc}
                      alt={`Pluszak ${tier.cm}`}
                      className={`${tier.heightClass} w-auto object-contain rounded-lg drop-shadow-[0_8px_16px_rgba(0,0,0,0.8)] group-hover:scale-105 transition-transform`}
                    />
                  </div>
                  <div className="text-center space-y-0.5">
                    <div className="font-mono text-[10px] font-bold text-[#F5EFE0]">
                      {tier.cm} — <span className="text-[#DFB85B]">{tier.price}</span>
                    </div>
                    <div className="text-[9px] text-[#9A8F73] leading-tight">{tier.sub}</div>
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onSelectCategoryAndCut('maskotki')}
                className="text-[10px] font-mono text-[#DFB85B] hover:underline cursor-pointer"
              >
                Pokaż w studiu 1:1 →
              </button>
              {onCreateCategory && (
                <button
                  type="button"
                  onClick={() => onCreateCategory('maskotki')}
                  className="px-2.5 py-1 rounded bg-[#10B981]/20 border border-[#10B981]/50 font-mono text-[10px] font-semibold text-[#10B981] hover:bg-[#10B981] hover:text-[#0B0A07] cursor-pointer"
                >
                  Stwórz Pluszaki
                </button>
              )}
            </div>
          </div>

          {/* 2. KOLEKCJA CZAPEK / HEADWEAR (HAFT 3D) */}
          <div className="lg:col-span-4 rounded-xl border border-white/15 bg-[#101113] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-stencil text-sm tracking-[0.05em] text-[#F5EFE0] uppercase">
                KOLEKCJA CZAPEK // HEADWEAR (HAFT 3D)
              </span>
              <span className="px-1.5 py-0.5 rounded border border-white/25 font-mono text-[8px] uppercase text-[#C8C3B4]">
                EKO SZYCIE
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 py-2">
              {TACTICAL_COLORWAYS.map((cw) => (
                <button
                  key={cw.name}
                  type="button"
                  title={cw.name}
                  onClick={() => {
                    onSelectColor(cw);
                    onSelectCategoryAndCut('czapki', '6-Panel Classic');
                  }}
                  className="space-y-1 group cursor-pointer"
                >
                  <div className="rounded-lg overflow-hidden border border-white/10 group-hover:border-[#DFB85B]">
                    <CollectionMiniMockup1to1
                      productType="czapki"
                      fabricHex={cw.hex}
                      isLightFabric={cw.isLight}
                      accentHex={accentHex}
                      composedPreviewUrl={composedPreviewUrl}
                    />
                  </div>
                  <div className="text-center font-mono text-[8px] text-[#B4AA8C] truncate">
                    {cw.name.split(' ')[0]}
                  </div>
                </button>
              ))}
            </div>

            <div className="text-center space-y-1">
              <div className="font-mono text-[11px] font-bold text-[#F5EFE0]">
                CZAPKI Z HAFTEM 3D // DCD HEADWEAR — <span className="text-[#DFB85B]">200 PLN</span>
              </div>
              <p className="text-[10px] text-[#9A8F73]">
                Dostępne: Matte Black, Navy, Forest Green, Off-White, Burgundy · Haft płaski &amp; 3D
              </p>
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onSelectCategoryAndCut('czapki')}
                className="text-[10px] font-mono text-[#DFB85B] hover:underline cursor-pointer"
              >
                Podgląd Czapek →
              </button>
              {onCreateCategory && (
                <button
                  type="button"
                  onClick={() => onCreateCategory('czapki')}
                  className="px-2.5 py-1 rounded bg-[#10B981]/20 border border-[#10B981]/50 font-mono text-[10px] font-semibold text-[#10B981] hover:bg-[#10B981] hover:text-[#0B0A07] cursor-pointer"
                >
                  Stwórz Czapkę
                </button>
              )}
            </div>
          </div>

          {/* 3. BRANDING, METKI & SYSTEM NFC // PHYGITAL TAGGING */}
          <div className="lg:col-span-4 rounded-xl border border-white/15 bg-[#101113] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-stencil text-sm tracking-[0.05em] text-[#F5EFE0] uppercase">
                BRANDING, METKI &amp; SYSTEM NFC
              </span>
              <Tag className="w-3.5 h-3.5 text-[#DFB85B]" />
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {/* Woven Tag */}
              <div className="p-2 rounded-lg bg-[#16181A] border border-white/10 flex flex-col items-center justify-center gap-1">
                <div className="w-full py-2 rounded bg-[#0B0A07] border border-[#DFB85B]/40 font-stencil text-base text-[#DFB85B] tracking-widest">
                  DCD
                </div>
                <span className="text-[9px] text-[#B4AA8C]">Woven Tags</span>
              </div>

              {/* Woven Neck Label */}
              <div className="p-2 rounded-lg bg-[#16181A] border border-white/10 flex flex-col items-center justify-center gap-1">
                <div className="w-full py-2 px-1 rounded bg-[#0B0A07] border border-dashed border-white/25 font-mono text-[8px] text-[#F5EFE0] leading-tight">
                  DILLOCROCODILLO
                  <div className="text-[7px] text-[#DFB85B]">OFFSET {nfcSeamOffsetMm} MM</div>
                </div>
                <span className="text-[9px] text-[#B4AA8C]">Woven Neck Labels</span>
              </div>

              {/* Phygital Smart Card NFC */}
              <div className="p-2 rounded-lg bg-[#16181A] border border-white/10 flex flex-col items-center justify-center gap-1">
                <div className="w-full py-1.5 px-1 rounded bg-gradient-to-br from-[#1B1912] to-[#0B0A07] border border-[#DFB85B]/60 flex flex-col items-center">
                  <Nfc className="w-4 h-4 text-[#DFB85B]" />
                  <span className="font-mono text-[7px] text-[#10B981]">{nfcChipModel}</span>
                </div>
                <span className="text-[9px] text-[#B4AA8C]">Phygital NFC Card</span>
              </div>
            </div>

            {/* Hang Tag + Certyfikat Autentyczności */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 rounded-lg bg-[#16181A] border border-white/10 flex items-center gap-2">
                <img
                  src={ASSETS.phygitalCard}
                  alt="Karta NFC"
                  className="w-10 h-7 object-cover rounded border border-[#DFB85B]/40 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-mono text-[9px] text-[#F5EFE0] truncate">Hang Tag + Karta</div>
                  <div className="text-[8px] text-[#9A8F73] truncate">{nfcLabelText}</div>
                </div>
              </div>

              <div className="p-2 rounded-lg bg-[#EAE2CF] text-[#1A1710] border border-[#DFB85B] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#9A7422] shrink-0" />
                <div className="min-w-0">
                  <div className="font-serif text-[9px] font-bold leading-tight truncate">
                    Certyfikat Autentyczności
                  </div>
                  <div className="font-mono text-[7px] text-[#4A3F25] truncate">
                    Nr serii · Paszport DPP
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-1 border-t border-white/10 text-center font-mono text-[10px] text-[#DFB85B]">
              SYSTEM METKOWANIA &amp; NFC — WPINANY AUTOMATYCZNIE W ZESTAWY
            </div>
          </div>
        </div>

        {/* BOTTOM ROW: ODZIEŻ & TECHNIKI WYKONANIA + ZESTAWY LIMITED EDITION & FIGURKI */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 4. ODZIEŻ & TECHNIKI WYKONANIA // APPAREL CAPSULE */}
          <div className="lg:col-span-6 rounded-xl border border-white/15 bg-[#101113] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-stencil text-sm tracking-[0.05em] text-[#F5EFE0] uppercase">
                ODZIEŻ &amp; TECHNIKI WYKONANIA // APPAREL CAPSULE
              </span>
              <Layers className="w-3.5 h-3.5 text-[#10B981]" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  {
                    cat: 'bluzy' as ProductCategory,
                    cut: 'Z kapturem (Hoodie)',
                    title: 'HEAVYWEIGHT HOODIE',
                    tech: 'Haft 3D + Sitodruk',
                    price: 'od 380 PLN',
                    color: TACTICAL_COLORWAYS[0],
                  },
                  {
                    cat: 'bluzy' as ProductCategory,
                    cut: 'Bez kaptura (Crewneck)',
                    title: 'CREWNECK DCD',
                    tech: 'Sitodruk / Druk DTF',
                    price: 'od 320 PLN',
                    color: TACTICAL_COLORWAYS[2],
                  },
                  {
                    cat: 'koszulki' as ProductCategory,
                    cut: 'Oversize Boxy',
                    title: 'T-SHIRT CULTIVAR',
                    tech: 'Sitodruk / Druk DTF',
                    price: 'od 200 PLN',
                    color: TACTICAL_COLORWAYS[3],
                  },
                  {
                    cat: 'kurtki' as ProductCategory,
                    cut: 'Bomberka',
                    title: 'KURTKI TACTICAL',
                    tech: 'Bomber / Wiatrówka',
                    price: 'od 480 PLN',
                    color: TACTICAL_COLORWAYS[1],
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onSelectCategoryAndCut(item.cat, item.cut)}
                  className="rounded-lg border border-white/10 bg-[#16181A] p-2 text-left space-y-1.5 hover:border-[#DFB85B] cursor-pointer transition-colors"
                >
                  <div className="text-[8px] font-mono text-center py-0.5 rounded bg-[#0B0A07] border border-white/10 text-[#C8C3B4]">
                    SZYTE NA ZAMÓWIENIE
                  </div>
                  <CollectionMiniMockup1to1
                    productType={item.cat}
                    subModel={item.cut}
                    fabricHex={item.color.hex}
                    isLightFabric={item.color.isLight}
                    accentHex={accentHex}
                    composedPreviewUrl={composedPreviewUrl}
                    realisticRenderUrl={realisticRendersByCat[item.cat] || null}
                  />
                  <div className="text-center space-y-0.5">
                    <div className="font-mono text-[10px] font-bold text-[#F5EFE0] truncate">{item.title}</div>
                    <div className="text-[9px] text-[#9A8F73] truncate">({item.tech})</div>
                    <div className="font-mono text-[10px] font-bold text-[#DFB85B]">— {item.price}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 5. ZESTAWY LIMITED EDITION & FIGURKI // COLLECTIBLES */}
          <div className="lg:col-span-6 rounded-xl border border-white/15 bg-[#101113] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-stencil text-sm tracking-[0.05em] text-[#F5EFE0] uppercase">
                ZESTAWY LIMITED EDITION &amp; FIGURKI // COLLECTIBLES
              </span>
              <Sparkles className="w-3.5 h-3.5 text-[#DFB85B]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Showcase Box */}
              <button
                type="button"
                onClick={() => onSelectCategoryAndCut('upominki')}
                className="rounded-lg border border-white/15 bg-[#16181A] p-2.5 flex flex-col justify-between gap-2 hover:border-[#DFB85B] cursor-pointer text-center"
              >
                <div className="relative aspect-square rounded-lg border border-white/20 bg-gradient-to-b from-[#23262A] to-[#0E0F11] p-2 flex items-center justify-center overflow-hidden">
                  <div className="grid grid-cols-2 gap-1 items-center w-full">
                    <img src={composedPreviewUrl} alt="Koszulka w gablotce" className="w-full h-16 object-contain" />
                    <img src={plushVisualSrc} alt="Pluszak w gablotce" className="w-full h-16 object-contain" />
                  </div>
                  <div className="absolute bottom-1.5 inset-x-2 py-0.5 rounded bg-black/80 border border-[#DFB85B]/40 font-mono text-[7px] text-[#E4CA86]">
                    GABLOTKA + CERTYFIKAT + NFC
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-[10px] font-bold text-[#F5EFE0]">ZESTAW LIMITED EDITION</div>
                  <div className="text-[9px] text-[#9A8F73]">(T-shirt + Pluszak + Certyfikat + NFC)</div>
                  <div className="font-mono text-[10px] font-bold text-[#DFB85B]">— od 650 - 1400 PLN</div>
                </div>
              </button>

              {/* Collector 3D Figurine */}
              <button
                type="button"
                onClick={() => onSelectCategoryAndCut('figurki_3d', 'Figurka 3D Real Sculpt')}
                className="rounded-lg border border-white/15 bg-[#16181A] p-2.5 flex flex-col justify-between gap-2 hover:border-[#DFB85B] cursor-pointer text-center"
              >
                <div className="aspect-square rounded-lg bg-[#0D0E10] border border-white/10 p-2 flex items-center justify-center overflow-hidden">
                  <img
                    src={figurineVisualSrc}
                    alt="Figurka Kolekcjonerska 3D"
                    className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)]"
                  />
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-[10px] font-bold text-[#F5EFE0]">FIGURKA KOLEKCJONERSKA</div>
                  <div className="text-[9px] text-[#9A8F73]">(Rzeźba 3D z bazą NFC DCD)</div>
                  <div className="font-mono text-[10px] font-bold text-[#DFB85B]">— od 250 - 390 PLN</div>
                </div>
              </button>

              {/* Trofea & Edycje Kolekcjonerskie */}
              <button
                type="button"
                onClick={() => onSelectCategoryAndCut('figurki_3d', 'Obsidian Gold Collector')}
                className="rounded-lg border border-white/15 bg-[#16181A] p-2.5 flex flex-col justify-between gap-2 hover:border-[#DFB85B] cursor-pointer text-center"
              >
                <div className="aspect-square rounded-lg bg-[#0D0E10] border border-white/10 p-2 flex flex-col items-center justify-center gap-2">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-12 h-16 rounded-lg bg-gradient-to-b from-[#DFB85B]/35 to-[#15120C] border border-[#DFB85B] flex items-center justify-center">
                      <Award className="w-7 h-7 text-[#DFB85B]" />
                    </div>
                    <div className="w-12 h-16 rounded-lg bg-gradient-to-b from-[#33363B] to-[#0B0A07] border border-white/25 flex items-center justify-center">
                      <Check className="w-7 h-7 text-[#C8C3B4]" />
                    </div>
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-[10px] font-bold text-[#F5EFE0]">TROFEA CULTIVAR GOLD &amp; NOIR</div>
                  <div className="text-[9px] text-[#9A8F73]">(Edycja Kolekcjonerska + Chip NFC)</div>
                  <div className="font-mono text-[10px] font-bold text-[#DFB85B]">— od 280 - 450 PLN</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

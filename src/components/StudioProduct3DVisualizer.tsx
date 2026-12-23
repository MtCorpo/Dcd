import React, { useEffect, useRef, useState } from 'react';
import { Eye, Pause, Play, Rotate3d, RotateCcw, Shirt, Sparkles, User } from 'lucide-react';
import { ASSETS } from '../data/seedData';
import type { ProductCategory } from '../types';

export type MockupZone = 'front_chest' | 'back_full' | 'sleeve_nfc';

export interface StudioPreviewGeometry {
  top: string;
  left: string;
  baseWidthPct: number;
}

interface FlatlayCropSpec {
  cx: number;
  cy: number;
  hFrac: number;
}

const FLATLAY_CROPS: Record<ProductCategory, FlatlayCropSpec> = {
  koszulki: { cx: 13.0, cy: 23.0, hFrac: 0.41 },
  bluzy: { cx: 36.2, cy: 24.0, hFrac: 0.43 },
  kurtki: { cx: 57.6, cy: 24.0, hFrac: 0.39 },
  spodnie: { cx: 70.0, cy: 17.5, hFrac: 0.29 },
  czapki: { cx: 70.4, cy: 33.8, hFrac: 0.22 },
  maskotki: { cx: 87.2, cy: 25.0, hFrac: 0.41 },
  figurki_3d: { cx: 12.8, cy: 58.2, hFrac: 0.33 },
  militaria: { cx: 37.0, cy: 58.2, hFrac: 0.33 },
  farby_spraye: { cx: 62.6, cy: 58.0, hFrac: 0.33 },
  akcesoria: { cx: 87.0, cy: 58.0, hFrac: 0.33 },
  akcesoria_palacze: { cx: 37.2, cy: 84.0, hFrac: 0.27 },
  upominki: { cx: 63.0, cy: 83.2, hFrac: 0.29 },
  phygital: { cx: 87.0, cy: 84.0, hFrac: 0.26 },
  streetwear: { cx: 36.2, cy: 24.0, hFrac: 0.43 },
};

export function getPrintZoneGeometry(
  productType: ProductCategory,
  placementZone: MockupZone,
  isBackView: boolean
): StudioPreviewGeometry {
  if (productType === 'bluzy' || productType === 'koszulki' || productType === 'kurtki') {
    if (placementZone === 'sleeve_nfc') {
      return { top: '53%', left: isBackView ? '27%' : '73%', baseWidthPct: 14 };
    }
    if (placementZone === 'back_full' || isBackView) {
      return { top: '48%', left: '50%', baseWidthPct: 33 };
    }
    if (productType === 'kurtki') {
      return { top: '43%', left: '42%', baseWidthPct: 16 };
    }
    if (productType === 'bluzy') {
      return { top: '53%', left: '50%', baseWidthPct: 26 };
    }
    return { top: '48%', left: '50%', baseWidthPct: 28 };
  }
  if (productType === 'spodnie') {
    return { top: '52%', left: isBackView ? '44%' : '56%', baseWidthPct: 18 };
  }
  if (productType === 'czapki') {
    return { top: '44%', left: '42%', baseWidthPct: 18 };
  }
  if (productType === 'streetwear') {
    return { top: '52%', left: '50%', baseWidthPct: 26 };
  }
  if (productType === 'maskotki') return { top: '56%', left: '50%', baseWidthPct: 21 };
  if (productType === 'figurki_3d') return { top: '50%', left: '50%', baseWidthPct: 16 };
  if (productType === 'militaria') return { top: '52%', left: '53%', baseWidthPct: 19 };
  if (productType === 'farby_spraye') return { top: '54%', left: '44%', baseWidthPct: 17 };
  if (productType === 'akcesoria') return { top: '54%', left: '44%', baseWidthPct: 19 };
  if (productType === 'akcesoria_palacze') return { top: '54%', left: '52%', baseWidthPct: 19 };
  if (productType === 'upominki') return { top: '56%', left: '61%', baseWidthPct: 18 };
  if (productType === 'phygital') return { top: '52%', left: '58%', baseWidthPct: 24 };
  return { top: '50%', left: '50%', baseWidthPct: 24 };
}

interface PhotorealisticProductBaseProps {
  productType: ProductCategory;
  subModel?: string;
  fabricHex: string;
  isLightFabric: boolean;
  accentHex: string;
  showTechnicalGuides: boolean;
  seamOffsetMm: number;
  showOnModel: boolean;
  angleDeg: number;
  realisticRenderUrl?: string | null;
  standalonePlushUrl?: string | null;
}

export const PhotorealisticProductBase: React.FC<PhotorealisticProductBaseProps> = ({
  productType,
  subModel,
  fabricHex,
  isLightFabric,
  accentHex,
  showTechnicalGuides,
  seamOffsetMm,
  showOnModel,
  angleDeg,
  realisticRenderUrl,
  standalonePlushUrl,
}) => {
  const normAngle = ((angleDeg % 360) + 360) % 360;
  const isBackView = normAngle > 95 && normAngle < 265;
  const crop = FLATLAY_CROPS[productType] || FLATLAY_CROPS.bluzy;

  // If user selected a dedicated AI photorealistic render for this product OR an extracted plush bear
  if (realisticRenderUrl) {
    return (
      <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#0E0D0A] flex items-center justify-center shadow-[0_24px_44px_rgba(0,0,0,0.85)]">
        <img
          src={realisticRenderUrl}
          alt={`Realistyczny podgląd AI · ${productType}`}
          draggable={false}
          className="w-full h-full object-contain pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_40%,transparent_55%,rgba(11,10,7,0.65)_100%)]"
        />
      </div>
    );
  }

  if (productType === 'maskotki' && standalonePlushUrl) {
    return (
      <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#12110E] flex items-center justify-center shadow-[0_24px_44px_rgba(0,0,0,0.85)]">
        <img
          src={standalonePlushUrl}
          alt="Wycięty pluszak z arkusza katalogowego"
          draggable={false}
          className="w-[82%] h-[82%] object-contain rounded-xl drop-shadow-[0_18px_28px_rgba(0,0,0,0.8)] pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_40%,transparent_52%,rgba(11,10,7,0.7)_100%)]"
        />
      </div>
    );
  }

  // Dedicated high-res studio photos exist for tshirt & phygital card; for all 13 categories flat-lay crops give realistic matte dark studio photography
  const imgHeightPct = Math.round(100 / crop.hFrac);
  const needsCrewneckCrop =
    productType === 'bluzy' && subModel && subModel.toLowerCase().includes('bez kaptura');
  const effectiveCy = needsCrewneckCrop ? crop.cy + 4.8 : crop.cy;
  const effectiveHeightPct = needsCrewneckCrop ? imgHeightPct + 35 : imgHeightPct;
  const isDefaultObsidian = fabricHex.toLowerCase() === '#141513';

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-[#161513] shadow-[0_24px_44px_rgba(0,0,0,0.85)] select-none">
      {/* Studio Mannequin Halo when Model Presentation is active */}
      {showOnModel && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 24%, rgba(228,202,134,0.12) 0%, rgba(20,18,14,0.35) 55%, rgba(9,8,6,0.92) 100%)',
          }}
        />
      )}

      {/* Photorealistic Dark-Studio Cropped Base Photograph */}
      <img
        src={ASSETS.marketplaceCatalogFlatlay}
        alt={`Podgląd studyjny ${productType}`}
        draggable={false}
        className="absolute max-w-none pointer-events-none transition-all duration-200"
        style={{
          height: `${effectiveHeightPct}%`,
          width: 'auto',
          left: '50%',
          top: '50%',
          transform: `translate(-${crop.cx}%, -${effectiveCy}%)`,
          filter: isBackView
            ? 'brightness(0.86) contrast(1.06)'
            : isLightFabric
            ? 'brightness(1.38) contrast(0.96)'
            : 'brightness(1.04) contrast(1.06)',
        }}
      />

      {/* Crewneck top studio vignette when 'Bez kaptura' is selected on Bluzy */}
      {needsCrewneckCrop && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-[#151412] via-[#151412]/85 to-transparent pointer-events-none"
        />
      )}

      {/* Fabric Color Tint Overlay */}
      {!isDefaultObsidian && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none transition-colors duration-200"
          style={{
            backgroundColor: fabricHex,
            mixBlendMode: isLightFabric ? 'soft-light' : 'color',
            opacity: isLightFabric ? 0.65 : 0.72,
          }}
        />
      )}

      {/* Studio Depth Vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_46%,transparent_48%,rgba(11,10,7,0.78)_100%)]"
      />

      {/* Technical Seam / NFC Overlay Guides */}
      {showTechnicalGuides && (
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded bg-black/75 border font-mono text-[9px] text-[#E4CA86]"
            style={{ borderColor: `${accentHex}55` }}
          >
            {subModel ? `${subModel} · ` : ''}OFFSET {seamOffsetMm} MM
          </div>
          <div className="absolute bottom-2.5 right-3 px-2 py-0.5 rounded bg-[#0D1A13]/90 border border-[#10B981]/50 font-mono text-[9px] text-[#10B981]">
            NFC NTAG 424
          </div>
        </div>
      )}
    </div>
  );
};

interface StudioProduct3DVisualizerProps {
  productType: ProductCategory;
  subModel?: string;
  categoryLabel: string;
  sizeCmLabel: string;
  placementZone: MockupZone;
  fabricHex: string;
  isLightFabric: boolean;
  accentHex: string;
  showTechnicalGuides: boolean;
  seamOffsetMm: number;
  stitchSpacingMm: number;
  composedPreviewUrl: string;
  realisticRenderUrl?: string | null;
  standalonePlushUrl?: string | null;
  mockupPrintScale: number;
  mockupOffsetX: number;
  mockupOffsetY: number;
  onPrintDragStart: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export const StudioProduct3DVisualizer: React.FC<StudioProduct3DVisualizerProps> = ({
  productType,
  subModel,
  categoryLabel,
  sizeCmLabel,
  placementZone,
  fabricHex,
  isLightFabric,
  accentHex,
  showTechnicalGuides,
  seamOffsetMm,
  stitchSpacingMm,
  composedPreviewUrl,
  realisticRenderUrl,
  standalonePlushUrl,
  mockupPrintScale,
  mockupOffsetX,
  mockupOffsetY,
  onPrintDragStart,
}) => {
  const [viewPresentation, setViewPresentation] = useState<'solo' | 'model_3d'>('model_3d');
  const [angleDeg, setAngleDeg] = useState<number>(0);
  const [tiltDeg, setTiltDeg] = useState<number>(2);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [isRotatingDrag, setIsRotatingDrag] = useState<boolean>(false);
  const spinDragOriginRef = useRef<{ clientX: number; startAngle: number } | null>(null);

  useEffect(() => {
    if (!autoSpin) return;
    const timer = window.setInterval(() => {
      setAngleDeg((prev) => (prev + 2) % 360);
    }, 40);
    return () => window.clearInterval(timer);
  }, [autoSpin]);

  useEffect(() => {
    if (!isRotatingDrag) return;
    const onMove = (ev: MouseEvent) => {
      if (!spinDragOriginRef.current) return;
      const dx = ev.clientX - spinDragOriginRef.current.clientX;
      setAngleDeg(((spinDragOriginRef.current.startAngle + Math.round(dx * 0.85)) % 360 + 360) % 360);
    };
    const onUp = () => {
      setIsRotatingDrag(false);
      spinDragOriginRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isRotatingDrag]);

  const normAngle = ((angleDeg % 360) + 360) % 360;
  const isBackView = normAngle > 95 && normAngle < 265;
  const displayRotateY =
    normAngle <= 95
      ? normAngle * 0.55
      : normAngle < 265
      ? (normAngle - 180) * 0.55
      : (normAngle - 360) * 0.55;

  const effectivePrintGeom = getPrintZoneGeometry(productType, placementZone, isBackView);

  // When a full AI photorealistic render was generated, artwork is already baked realistically onto the 3D object/garment!
  const isAiBakedRealisticPhoto = Boolean(realisticRenderUrl);

  const shouldShowGraphicOverlay = (() => {
    if (isAiBakedRealisticPhoto) return false;
    if (productType === 'maskotki' && standalonePlushUrl) return false;
    if (productType !== 'koszulki' && productType !== 'bluzy' && productType !== 'kurtki') {
      return true;
    }
    if (placementZone === 'sleeve_nfc') return true;
    if (placementZone === 'back_full') return isBackView || viewPresentation === 'solo';
    return !isBackView;
  })();

  const lightSweepShift = Math.round(Math.sin((normAngle * Math.PI) / 180) * 35);

  return (
    <div className="space-y-3">
      {/* Top 3D / Model Presentation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-2.5">
        <div className="inline-flex p-0.5 rounded-lg bg-[#15120C] border border-[#332C1D]">
          <button
            type="button"
            onClick={() => {
              setViewPresentation('solo');
              setAngleDeg(0);
              setTiltDeg(0);
              setAutoSpin(false);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              viewPresentation === 'solo'
                ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                : 'text-[#D6CAA8] hover:text-[#F5EFE0]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Produkt 1:1
          </button>
          <button
            type="button"
            onClick={() => {
              setViewPresentation('model_3d');
              setTiltDeg(3);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              viewPresentation === 'model_3d'
                ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                : 'text-[#D6CAA8] hover:text-[#F5EFE0]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Podgląd 3D / 360°
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {[
            { deg: 0, label: '0° Przód' },
            { deg: 30, label: '3D Prawy' },
            { deg: 180, label: '180° Tył' },
            { deg: 330, label: '3D Lewy' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setAutoSpin(false);
                setAngleDeg(preset.deg);
              }}
              className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                Math.abs(normAngle - preset.deg) < 12
                  ? 'bg-[#1F241B] text-[#DFB85B] border border-[#DFB85B]/60'
                  : 'bg-[#15120C] border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
              }`}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono cursor-pointer border ${
              autoSpin
                ? 'bg-[#10B981]/20 border-[#10B981] text-[#10B981]'
                : 'bg-[#15120C] border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]'
            }`}
          >
            {autoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            360°
          </button>
        </div>
      </div>

      {/* Main Photorealistic Studio Stage */}
      <div
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest('[data-print-drag-handle="true"]')) return;
          setAutoSpin(false);
          setIsRotatingDrag(true);
          spinDragOriginRef.current = { clientX: e.clientX, startAngle: angleDeg };
        }}
        className="relative rounded-2xl border border-[#332C1D] bg-[radial-gradient(circle_at_50%_26%,#221E16_0%,#0E0C08_56%,#090806_100%)] p-4 flex flex-col items-center justify-center overflow-hidden min-h-[395px] cursor-ew-resize select-none"
      >
        <div className="w-full flex items-center justify-between font-mono text-[10px] text-[#9A8F73] mb-2 z-10 gap-2">
          <span className="truncate flex items-center gap-1.5">
            {isAiBakedRealisticPhoto && <Sparkles className="w-3 h-3 text-[#10B981] shrink-0" />}
            {categoryLabel}
            {subModel ? ` (${subModel})` : ''} · {sizeCmLabel}
          </span>
          <span className="tabular-nums text-[#E4CA86] shrink-0">
            KĄT {normAngle}° · SZEW {stitchSpacingMm} MM
          </span>
        </div>

        <div
          aria-hidden="true"
          className="absolute bottom-6 w-64 h-7 rounded-[100%] bg-black/80 blur-md pointer-events-none"
        />

        <div
          className="relative w-full max-w-[360px] aspect-square flex items-center justify-center"
          style={{ perspective: '980px' }}
        >
          <div
            className="relative w-full h-full flex items-center justify-center transition-transform duration-75 will-change-transform"
            style={{
              transform: `rotateX(${tiltDeg}deg) rotateY(${displayRotateY}deg)`,
              transformStyle: 'preserve-3d',
            }}
          >
            <PhotorealisticProductBase
              productType={productType}
              subModel={subModel}
              fabricHex={fabricHex}
              isLightFabric={isLightFabric}
              accentHex={accentHex}
              showTechnicalGuides={showTechnicalGuides}
              seamOffsetMm={seamOffsetMm}
              showOnModel={viewPresentation === 'model_3d'}
              angleDeg={normAngle}
              realisticRenderUrl={realisticRenderUrl}
              standalonePlushUrl={standalonePlushUrl}
            />

            {/* Specular Studio Light Sweep */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none rounded-2xl mix-blend-screen opacity-20"
              style={{
                background: `radial-gradient(circle at ${50 + lightSweepShift}% 32%, rgba(228,202,134,0.32), transparent 58%)`,
              }}
            />

            {/* Live Draggable & Blended Print Overlay */}
            {shouldShowGraphicOverlay ? (
              <div
                data-print-drag-handle="true"
                onMouseDown={onPrintDragStart}
                title="Przeciągnij grafikę na produkcie (tło obraca model 360°)"
                className="absolute cursor-grab active:cursor-grabbing group z-10"
                style={{
                  top: effectivePrintGeom.top,
                  left: effectivePrintGeom.left,
                  width: `${(effectivePrintGeom.baseWidthPct * mockupPrintScale) / 100}%`,
                  transform: `translate(calc(-50% + ${mockupOffsetX}px), calc(-50% + ${mockupOffsetY}px))`,
                }}
              >
                <div
                  className={`relative rounded overflow-hidden transition-shadow ${
                    showTechnicalGuides
                      ? 'ring-1 ring-dashed ring-[#DFB85B]/75 shadow-[0_0_0_1px_rgba(11,10,7,0.45)]'
                      : ''
                  }`}
                >
                  <img
                    src={composedPreviewUrl}
                    alt="Podgląd grafiki na produkcie rzeczywistym"
                    draggable={false}
                    className="w-full h-auto object-contain pointer-events-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.68)]"
                    style={{
                      mixBlendMode: isLightFabric ? 'multiply' : 'normal',
                      opacity: 0.94,
                    }}
                  />
                </div>
              </div>
            ) : !isAiBakedRealisticPhoto && !(productType === 'maskotki' && standalonePlushUrl) ? (
              <div className="absolute bottom-9 px-2.5 py-1 rounded bg-black/75 border border-[#332C1D] font-mono text-[10px] text-[#9A8F73] pointer-events-none">
                Widok strony tylnej · nadruk umieszczony w strefie {placementZone === 'front_chest' ? 'Przód' : 'Plecy'}
              </div>
            ) : null}
          </div>
        </div>

        {/* Bottom 360° Orbit Control Strip */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#252016] text-[10px] text-[#9A8F73]">
          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
            <Rotate3d className="w-3.5 h-3.5 text-[#DFB85B] shrink-0" />
            <input
              aria-label="Obrót produktu 360 stopni"
              type="range"
              min={0}
              max={360}
              value={normAngle}
              onChange={(e) => {
                setAutoSpin(false);
                setAngleDeg(Number(e.target.value));
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full accent-[#DFB85B] cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[#D6CAA8] tabular-nums">360°: {normAngle}°</span>
            <button
              type="button"
              onClick={() => {
                setAutoSpin(false);
                setAngleDeg(0);
                setTiltDeg(viewPresentation === 'model_3d' ? 3 : 0);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#15120C] border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              0°
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CollectionMiniMockupProps {
  productType: ProductCategory;
  subModel?: string;
  fabricHex: string;
  isLightFabric: boolean;
  accentHex: string;
  composedPreviewUrl: string;
  realisticRenderUrl?: string | null;
  standalonePlushUrl?: string | null;
  isBackView?: boolean;
}

export const CollectionMiniMockup1to1: React.FC<CollectionMiniMockupProps> = ({
  productType,
  subModel,
  fabricHex,
  isLightFabric,
  accentHex,
  composedPreviewUrl,
  realisticRenderUrl,
  standalonePlushUrl,
  isBackView = false,
}) => {
  const geom = getPrintZoneGeometry(
    productType,
    isBackView && (productType === 'koszulki' || productType === 'bluzy' || productType === 'kurtki')
      ? 'back_full'
      : 'front_chest',
    isBackView
  );
  const showOverlay = !realisticRenderUrl && !(productType === 'maskotki' && standalonePlushUrl);

  return (
    <div className="relative w-full aspect-square bg-[#12110E] rounded-lg overflow-hidden flex items-center justify-center">
      <PhotorealisticProductBase
        productType={productType}
        subModel={subModel}
        fabricHex={fabricHex}
        isLightFabric={isLightFabric}
        accentHex={accentHex}
        showTechnicalGuides={false}
        seamOffsetMm={18}
        showOnModel={false}
        angleDeg={isBackView ? 180 : 0}
        realisticRenderUrl={realisticRenderUrl}
        standalonePlushUrl={standalonePlushUrl}
      />
      {showOverlay && (
        <img
          src={composedPreviewUrl}
          alt={productType}
          className="absolute object-contain pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)] rounded-sm"
          style={{
            top: isBackView && productType === 'czapki' ? '48%' : geom.top,
            left: geom.left,
            width: `${isBackView && productType === 'czapki' ? 24 : geom.baseWidthPct}%`,
            transform: 'translate(-50%, -50%)',
            mixBlendMode: isLightFabric ? 'multiply' : 'normal',
            opacity: 0.93,
          }}
        />
      )}
    </div>
  );
};

export { Shirt };

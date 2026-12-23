import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Grid,
  ImagePlus,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

export type GridPreset = 'none' | '2x4' | '3x4';

export interface SlicedTile {
  id: string;
  label: string;
  row: number;
  col: number;
  dataUrl: string;
}

interface ImageCorrectorGridSlicerProps {
  imageSrc: string;
  mode: 'community' | 'admin';
  onApplyCorrectedImage: (dataUrl: string) => void;
  onAddTilesToGallery?: (tileUrls: string[]) => void;
  onPublishTileToCommunity?: (tileUrl: string, label: string) => void;
}

const GRID_CONFIG: Record<Exclude<GridPreset, 'none'>, { cols: number; rows: number; label: string; count: number }> = {
  '2x4': { cols: 2, rows: 4, label: 'Siatka 2×4 (8 grafik)', count: 8 },
  '3x4': { cols: 3, rows: 4, label: 'Siatka 3×4 (12 grafik)', count: 12 },
};

export const ImageCorrectorGridSlicer: React.FC<ImageCorrectorGridSlicerProps> = ({
  imageSrc,
  mode,
  onApplyCorrectedImage,
  onAddTilesToGallery,
  onPublishTileToCommunity,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [hueRotate, setHueRotate] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [grid, setGrid] = useState<GridPreset>('3x4');
  const [slicing, setSlicing] = useState(false);
  const [tiles, setTiles] = useState<SlicedTile[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const buildFilteredCanvas = (img: HTMLImageElement, maxWidth = 960): HTMLCanvasElement => {
    const scale = Math.min(1, maxWidth / Math.max(1, img.width));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.fillStyle = '#0B0A07';
    ctx.fillRect(0, 0, w, h);
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) hue-rotate(${hueRotate}deg)`;

    const drawW = w * zoom;
    const drawH = h * zoom;
    const maxShiftX = (drawW - w) / 2;
    const maxShiftY = (drawH - h) / 2;
    const shiftX = (offsetX / 100) * Math.max(0, maxShiftX);
    const shiftY = (offsetY / 100) * Math.max(0, maxShiftY);
    const x = (w - drawW) / 2 + shiftX;
    const y = (h - drawH) / 2 + shiftY;

    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.filter = 'none';
    return canvas;
  };

  useEffect(() => {
    if (!imageSrc || !previewCanvasRef.current) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || !previewCanvasRef.current) return;
      const filtered = buildFilteredCanvas(img, 760);
      const canvas = previewCanvasRef.current;
      canvas.width = filtered.width;
      canvas.height = filtered.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(filtered, 0, 0);

      if (grid !== 'none') {
        const cfg = GRID_CONFIG[grid];
        const cellW = canvas.width / cfg.cols;
        const cellH = canvas.height / cfg.rows;

        ctx.save();
        ctx.strokeStyle = 'rgba(223, 184, 91, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);

        for (let c = 1; c < cfg.cols; c++) {
          const lx = Math.round(c * cellW);
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, canvas.height);
          ctx.stroke();
        }
        for (let r = 1; r < cfg.rows; r++) {
          const ly = Math.round(r * cellH);
          ctx.beginPath();
          ctx.moveTo(0, ly);
          ctx.lineTo(canvas.width, ly);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        let tileIdx = 1;
        for (let r = 0; r < cfg.rows; r++) {
          for (let c = 0; c < cfg.cols; c++) {
            const tx = c * cellW + 8;
            const ty = r * cellH + 8;
            ctx.fillStyle = 'rgba(11, 10, 7, 0.78)';
            ctx.fillRect(tx, ty, 34, 22);
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
            ctx.lineWidth = 1;
            ctx.strokeRect(tx, ty, 34, 22);
            ctx.fillStyle = '#DFB85B';
            ctx.font = 'bold 12px monospace';
            ctx.textBaseline = 'middle';
            ctx.fillText(`K${tileIdx}`, tx + 8, ty + 11);
            tileIdx++;
          }
        }
        ctx.restore();
      }
    };
    img.src = imageSrc;
    return () => {
      cancelled = true;
    };
  }, [imageSrc, brightness, contrast, saturate, hueRotate, zoom, offsetX, offsetY, grid]);

  const loadImageEl = () =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Nie udało się wczytać grafiki do korekty i cięcia.'));
      img.src = imageSrc;
    });

  const handleReset = () => {
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setHueRotate(0);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setStatusMsg('Zresetowano ustawienia korektora.');
  };

  const handleApplyCorrection = async () => {
    try {
      const img = await loadImageEl();
      const filtered = buildFilteredCanvas(img, 1024);
      const url = filtered.toDataURL('image/jpeg', 0.9);
      onApplyCorrectedImage(url);
      setStatusMsg('Zapisano poprawioną grafikę jako projekt główny.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Błąd zapisu korekty.');
    }
  };

  const handleSliceGrid = async () => {
    const activeGrid = grid === 'none' ? '3x4' : grid;
    if (grid === 'none') setGrid('3x4');
    const cfg = GRID_CONFIG[activeGrid];

    setSlicing(true);
    setStatusMsg('');
    try {
      const img = await loadImageEl();
      const sourceCanvas = buildFilteredCanvas(img, 1440);
      const cellW = Math.max(1, Math.floor(sourceCanvas.width / cfg.cols));
      const cellH = Math.max(1, Math.floor(sourceCanvas.height / cfg.rows));
      const out: SlicedTile[] = [];
      let index = 1;

      for (let r = 0; r < cfg.rows; r++) {
        for (let c = 0; c < cfg.cols; c++) {
          const tileCanvas = document.createElement('canvas');
          tileCanvas.width = cellW;
          tileCanvas.height = cellH;
          const ctx = tileCanvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(sourceCanvas, c * cellW, r * cellH, cellW, cellH, 0, 0, cellW, cellH);
          out.push({
            id: `tile-${activeGrid}-${r}-${c}-${Date.now()}`,
            label: `K${index} (w${r + 1}/k${c + 1})`,
            row: r + 1,
            col: c + 1,
            dataUrl: tileCanvas.toDataURL('image/jpeg', 0.9),
          });
          index++;
        }
      }
      setTiles(out);
      setStatusMsg(`Pocięto grafikę w siatce ${activeGrid} na ${out.length} osobnych plików JPG.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Nie udało się pociąć grafiki.');
    } finally {
      setSlicing(false);
    }
  };

  const downloadTile = (tile: SlicedTile) => {
    const a = document.createElement('a');
    a.href = tile.dataUrl;
    a.download = `dillomem_${grid === 'none' ? '3x4' : grid}_${tile.label.replace(/[^a-zA-Z0-9]/g, '_')}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadAllTiles = () => {
    tiles.forEach((tile, idx) => {
      window.setTimeout(() => downloadTile(tile), idx * 180);
    });
    setStatusMsg(`Rozpoczęto pobieranie ${tiles.length} osobnych grafik.`);
  };

  return (
    <div className="rounded-xl border border-[#DFB85B]/30 bg-[#0F0D09] p-4 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E271B] pb-3">
        <div className="inline-flex items-center gap-2 text-[#DFB85B] font-semibold">
          <Scissors className="w-4 h-4" />
          <span>Korektor i siatka do cięcia na osobne grafiki (2×4 / 3×4)</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['none', '2x4', '3x4'] as GridPreset[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrid(g)}
              className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] transition cursor-pointer ${
                grid === g
                  ? 'border-[#DFB85B] bg-[#DFB85B] text-[#0B0A07] font-semibold'
                  : 'border-[#332C1D] bg-[#15120C] text-[#D6CAA8] hover:border-[#DFB85B]/60'
              }`}
            >
              {g === 'none' ? 'Bez siatki' : `${g.replace('x', '×')} (${GRID_CONFIG[g].count})`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Live Corrector + Grid Overlay Canvas */}
        <div className="lg:col-span-7 bg-[#0B0A07] border border-[#2E271B] rounded-xl p-2 flex items-center justify-center min-h-[260px]">
          <canvas
            ref={previewCanvasRef}
            className="max-h-[360px] max-w-full rounded-lg object-contain"
          />
        </div>

        {/* Sliders */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between text-[#E4CA86]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Parametry korektora
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[11px] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {(
            [
              { label: 'Jasność', val: brightness, set: setBrightness, min: 50, max: 160, unit: '%' },
              { label: 'Kontrast', val: contrast, set: setContrast, min: 50, max: 180, unit: '%' },
              { label: 'Nasycenie', val: saturate, set: setSaturate, min: 0, max: 200, unit: '%' },
              { label: 'Odcień (Hue)', val: hueRotate, set: setHueRotate, min: -180, max: 180, unit: '°' },
              { label: 'Zoom kadru', val: zoom, set: setZoom, min: 1, max: 2.4, step: 0.05, unit: '×' },
              { label: 'Przesunięcie X', val: offsetX, set: setOffsetX, min: -100, max: 100, unit: '%' },
              { label: 'Przesunięcie Y', val: offsetY, set: setOffsetY, min: -100, max: 100, unit: '%' },
            ] as const
          ).map((ctrl) => (
            <label key={ctrl.label} className="block space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#B4AA8C]">{ctrl.label}</span>
                <span className="font-mono text-[#F5EFE0]">
                  {typeof ctrl.val === 'number' && ctrl.unit === '×' ? ctrl.val.toFixed(2) : ctrl.val}
                  {ctrl.unit}
                </span>
              </div>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                step={'step' in ctrl ? ctrl.step : 1}
                value={ctrl.val}
                onChange={(e) => ctrl.set(Number(e.target.value))}
                className="w-full accent-[#DFB85B]"
              />
            </label>
          ))}

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={() => void handleApplyCorrection()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#4D422B] bg-[#15120C] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-[#10B981]" />
              Zapisz korektę
            </button>
            <button
              type="button"
              disabled={slicing}
              onClick={() => void handleSliceGrid()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-50 cursor-pointer"
            >
              <Grid className="w-3.5 h-3.5" />
              {slicing ? 'Cięcie...' : `Potnij ${grid === 'none' ? '3×4' : grid.replace('x', '×')}`}
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-[#10B981]/40 bg-[#102016] px-3 py-2 text-[11px] text-[#10B981]">
          {statusMsg}
        </div>
      )}

      {/* Sliced Tiles Output Grid */}
      {tiles.length > 0 && (
        <div className="space-y-3 pt-3 border-t border-[#2E271B]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[#F5EFE0] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#DFB85B]" />
              Wycięte osobne grafiki ({tiles.length})
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {mode === 'admin' && onAddTilesToGallery && (
                <button
                  type="button"
                  onClick={() => {
                    onAddTilesToGallery(tiles.map((t) => t.dataUrl));
                    setStatusMsg(`Dodano ${tiles.length} wyciętych grafik do galerii produktu Marketplace.`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#10B981]/60 bg-[#102016] text-[#10B981] font-medium cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Dodaj do galerii produktu
                </button>
              )}
              <button
                type="button"
                onClick={downloadAllTiles}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Pobierz wszystkie ({tiles.length})
              </button>
            </div>
          </div>

          <div
            className={`grid gap-2.5 ${
              grid === '2x4' ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
            }`}
          >
            {tiles.map((tile) => (
              <div
                key={tile.id}
                className="rounded-lg border border-[#332C1D] bg-[#15120C] overflow-hidden flex flex-col justify-between"
              >
                <div className="relative aspect-square bg-[#0B0A07]">
                  <img src={tile.dataUrl} alt={tile.label} className="w-full h-full object-cover" />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[10px] text-[#DFB85B]">
                    {tile.label}
                  </span>
                </div>
                <div className="p-2 flex flex-wrap gap-1.5 justify-between items-center text-[10px]">
                  <button
                    type="button"
                    onClick={() => onApplyCorrectedImage(tile.dataUrl)}
                    className="px-2 py-1 rounded bg-[#1E1A11] text-[#E4CA86] hover:bg-[#332C1D] cursor-pointer"
                  >
                    Użyj
                  </button>
                  {mode === 'community' && onPublishTileToCommunity && (
                    <button
                      type="button"
                      onClick={() => onPublishTileToCommunity(tile.dataUrl, tile.label)}
                      className="px-2 py-1 rounded bg-[#102016] text-[#10B981] hover:bg-[#193322] cursor-pointer"
                    >
                      Publikuj
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => downloadTile(tile)}
                    className="px-2 py-1 rounded border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                    title="Pobierz kafelek JPG"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

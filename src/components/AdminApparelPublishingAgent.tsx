import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Briefcase,
  Brush,
  Check,
  CheckCircle2,
  Droplet,
  Factory,
  Grid,
  Layers,
  Paintbrush,
  PhoneCall,
  Pipette,
  Plus,
  Scissors,
  Send,
  ShieldAlert,
  Tag,
  Undo2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import type {
  ApparelStreamId,
  ApprovalQueueItem,
  PersonalCreatorTask,
  ProductCategory,
} from '../types';
import { APPAREL_STREAM_LABELS } from '../types';
import { SafeImage } from './SafeImage';

type AgentSubTab = 'slicer' | 'streams' | 'queue' | 'personal';
type SliceMode = 'rect' | 'polygon';
type TouchTool = 'brush' | 'blur' | 'eyedropper';

interface ExtractedSlice {
  id: string;
  name: string;
  stream: ApparelStreamId;
  dataUrl: string;
  width: number;
  height: number;
  retailPricePln: number;
  podCostPln: number;
  savedImageUrl?: string;
}

interface StreamPreset {
  id: ApparelStreamId;
  category: ProductCategory;
  label: string;
  labelSpec: string;
  partnerFactory: string;
  ecoMaterial: string;
  podCostPln: number;
  retailPricePln: number;
  patronagePct: number;
  moq: string;
}

const STREAM_PRESETS: StreamPreset[] = [
  {
    id: 'tshirt_haft',
    category: 'koszulki',
    label: APPAREL_STREAM_LABELS.tshirt_haft,
    labelSpec: 'Metka Tkana Konopna 3D + PRODUCED IN EU & USA // HAFT 3D',
    partnerFactory: 'Hafciarnia White-Label Łódź (Zero MOQ)',
    ecoMaterial: 'Konopie 55% + Bawełna Organiczna 45% (280 g/m²)',
    podCostPln: 74,
    retailPricePln: 219,
    patronagePct: 12,
    moq: '1 szt. (na zlecenie)',
  },
  {
    id: 'tshirt_print',
    category: 'koszulki',
    label: APPAREL_STREAM_LABELS.tshirt_print,
    labelSpec: 'Metka Sitodruk Wodny + PRODUCED IN EU & USA // PRINT POD',
    partnerFactory: 'Manufaktura Sitodruku Bielsko (Zero MOQ)',
    ecoMaterial: 'Bawełna Organiczna GOTS 240 g/m² + Farby Wodne',
    podCostPln: 48,
    retailPricePln: 159,
    patronagePct: 12,
    moq: '1 szt. (na zlecenie)',
  },
  {
    id: 'bluzy',
    category: 'bluzy',
    label: APPAREL_STREAM_LABELS.bluzy,
    labelSpec: 'Metka Taktyczna Heavyweight + Kieszeń NFC NTAG 424',
    partnerFactory: 'Atelier Konopne Łódź / Porto Mill',
    ecoMaterial: 'Konopie + Bawełna Heavyweight 480–520 g/m²',
    podCostPln: 128,
    retailPricePln: 369,
    patronagePct: 12,
    moq: '1 szt. (na zlecenie)',
  },
  {
    id: 'czapki',
    category: 'streetwear',
    label: APPAREL_STREAM_LABELS.czapki,
    labelSpec: 'Metka Wewnętrzna Tactical Cap // Haft Przód',
    partnerFactory: 'Pracownia Nakryć Głowy Pabianice',
    ecoMaterial: 'Ripstop Konopny / Bawełna Twill',
    podCostPln: 39,
    retailPricePln: 129,
    patronagePct: 12,
    moq: '1 szt. (na zlecenie)',
  },
  {
    id: 'maskotki',
    category: 'maskotki',
    label: APPAREL_STREAM_LABELS.maskotki,
    labelSpec: 'Wszywka Kolekcjonerska DCD + Paszport DPP 30/40/200cm',
    partnerFactory: 'Pracownia Maskotek Corduroy EU (POD)',
    ecoMaterial: 'Sztruks Konopny + Wypełnienie z Recyklingu',
    podCostPln: 52,
    retailPricePln: 149,
    patronagePct: 15,
    moq: '1 szt. (na zlecenie)',
  },
  {
    id: 'akcesoria',
    category: 'akcesoria',
    label: APPAREL_STREAM_LABELS.akcesoria,
    labelSpec: 'Metka Tłoczona CORDURA / Grawer Laserowy DCD',
    partnerFactory: 'Cordura Gear Works Kraków',
    ecoMaterial: 'Cordura Eco-Recycled + Taśmy Poliamidowe',
    podCostPln: 44,
    retailPricePln: 139,
    patronagePct: 10,
    moq: '1 szt. (na zlecenie)',
  },
];

const SHEET_SOURCE_PRESETS = [
  { label: 'Arkusz Maskotek DCD #1 (wiele wzorów)', url: ASSETS.plushSheet1 },
  { label: 'Arkusz Maskotek DCD #2 (wiele wzorów)', url: ASSETS.plushSheet2 },
  { label: 'T-shirt DCD Studio', url: ASSETS.tshirt },
  { label: 'Bluza Delta Studio', url: ASSETS.hoodie },
  { label: 'Krokodyl Nilowy (Grafika)', url: ASSETS.heroCroc },
];

const PERSONAL_CAT_LABELS: Record<PersonalCreatorTask['category'], string> = {
  urzad: 'Urzędy & Limity Podatkowe',
  klient: 'Klienci & Zamówienia VIP',
  partner_zoo_szwalnia: 'Partnerzy ZOO & Szwalnie',
  osobiste: 'Sprawy Osobiste Twórcy',
};

export const AdminApparelPublishingAgent: React.FC = () => {
  const {
    approvalQueue,
    personalTasks,
    orders,
    runDailySupervisorAgent,
    decideApprovalItem,
    addApprovalQueueItem,
    updatePersonalTaskStatus,
    addPersonalTask,
    saveProduct,
    fulfillmentConnectors,
    dispatchFulfillmentOrder,
    pushToast,
  } = useApp();

  const [subTab, setSubTab] = useState<AgentSubTab>('slicer');

  // ---------------------------------------------------------------------------
  // 1. MULTI-DESIGN SHEET SLICER & TOUCH-UP CANVAS STATE
  // ---------------------------------------------------------------------------
  const [sheetSrc, setSheetSrc] = useState<string>(ASSETS.plushSheet1);
  const [sheetImgEl, setSheetImgEl] = useState<HTMLImageElement | null>(null);
  const [sliceMode, setSliceMode] = useState<SliceMode>('rect');
  const [targetStream, setTargetStream] = useState<ApparelStreamId>('tshirt_haft');
  const [rectStart, setRectStart] = useState<{ x: number; y: number } | null>(null);
  const [rectEnd, setRectEnd] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingRect, setIsDraggingRect] = useState(false);
  const [polyPoints, setPolyPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [slices, setSlices] = useState<ExtractedSlice[]>([]);
  const [savingSliceId, setSavingSliceId] = useState<string | null>(null);

  // Touch-up editor state
  const [touchSliceId, setTouchSliceId] = useState<string | null>(null);
  const [touchTool, setTouchTool] = useState<TouchTool>('brush');
  const [brushColor, setBrushColor] = useState('#0B0A07');
  const [brushSize, setBrushSize] = useState(8);
  const [isPainting, setIsPainting] = useState(false);
  const [touchHistory, setTouchHistory] = useState<string[]>([]);

  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setSheetImgEl(img);
    };
    img.onerror = () => {
      setSheetImgEl(null);
    };
    img.src = sheetSrc;
    setRectStart(null);
    setRectEnd(null);
    setPolyPoints([]);
  }, [sheetSrc]);

  // Draw main slicer sheet + interactive selection overlay
  useEffect(() => {
    const canvas = sheetCanvasRef.current;
    if (!canvas || !sheetImgEl) return;
    const maxW = 760;
    const scale = Math.min(1, maxW / sheetImgEl.naturalWidth);
    const w = Math.max(120, Math.round(sheetImgEl.naturalWidth * scale));
    const h = Math.max(120, Math.round(sheetImgEl.naturalHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sheetImgEl, 0, 0, w, h);

    if (sliceMode === 'rect' && rectStart && rectEnd) {
      const x = Math.min(rectStart.x, rectEnd.x);
      const y = Math.min(rectStart.y, rectEnd.y);
      const rw = Math.abs(rectEnd.x - rectStart.x);
      const rh = Math.abs(rectEnd.y - rectStart.y);
      ctx.fillStyle = 'rgba(203, 232, 52, 0.18)';
      ctx.fillRect(x, y, rw, rh);
      ctx.strokeStyle = '#DFB85B';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x, y, rw, rh);
      ctx.setLineDash([]);
    }

    if (sliceMode === 'polygon' && polyPoints.length > 0) {
      ctx.beginPath();
      ctx.moveTo(polyPoints[0].x, polyPoints[0].y);
      for (let i = 1; i < polyPoints.length; i += 1) {
        ctx.lineTo(polyPoints[i].x, polyPoints[i].y);
      }
      if (polyPoints.length >= 3) {
        ctx.closePath();
        ctx.fillStyle = 'rgba(203, 232, 52, 0.18)';
        ctx.fill();
      }
      ctx.strokeStyle = '#DFB85B';
      ctx.lineWidth = 2;
      ctx.stroke();

      for (const pt of polyPoints) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#DFB85B';
        ctx.fill();
        ctx.strokeStyle = '#0B0A07';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }, [sheetImgEl, sliceMode, rectStart, rectEnd, polyPoints]);

  const getCanvasPoint = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number
  ): { x: number; y: number } => {
    const r = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, r.width);
    const scaleY = canvas.height / Math.max(1, r.height);
    return {
      x: Math.max(0, Math.min(canvas.width, (clientX - r.left) * scaleX)),
      y: Math.max(0, Math.min(canvas.height, (clientY - r.top) * scaleY)),
    };
  };

  const handleUploadSheet = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSheetSrc(reader.result);
        pushToast('Załadowano arkusz grafiki', file.name, 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const createSliceObject = (dataUrl: string, width: number, height: number, indexLabel: string): ExtractedSlice => {
    const preset = STREAM_PRESETS.find((s) => s.id === targetStream) || STREAM_PRESETS[0];
    return {
      id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `Wzór DCD ${indexLabel}`,
      stream: targetStream,
      dataUrl,
      width,
      height,
      retailPricePln: preset.retailPricePln,
      podCostPln: preset.podCostPln,
    };
  };

  const extractRectSlice = () => {
    const canvas = sheetCanvasRef.current;
    if (!canvas || !sheetImgEl || !rectStart || !rectEnd) return;
    const x = Math.min(rectStart.x, rectEnd.x);
    const y = Math.min(rectStart.y, rectEnd.y);
    const rw = Math.abs(rectEnd.x - rectStart.x);
    const rh = Math.abs(rectEnd.y - rectStart.y);
    if (rw < 16 || rh < 16) {
      pushToast('Zaznaczenie za małe', 'Przeciągnij prostokąt obejmujący wzór.', 'warning');
      return;
    }

    const scaleX = sheetImgEl.naturalWidth / canvas.width;
    const scaleY = sheetImgEl.naturalHeight / canvas.height;
    const sx = Math.round(x * scaleX);
    const sy = Math.round(y * scaleY);
    const sw = Math.max(24, Math.round(rw * scaleX));
    const sh = Math.max(24, Math.round(rh * scaleY));

    const out = document.createElement('canvas');
    const outW = Math.min(900, sw);
    const outH = Math.max(24, Math.round((sh / sw) * outW));
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d');
    if (!octx) return;
    octx.drawImage(sheetImgEl, sx, sy, sw, sh, 0, 0, outW, outH);

    const slice = createSliceObject(out.toDataURL('image/png'), outW, outH, `#${slices.length + 1}`);
    setSlices((prev) => [slice, ...prev]);
    setRectStart(null);
    setRectEnd(null);
    pushToast('Wycięto wzór prostokątnie', `${slice.name} (${outW}×${outH} px)`, 'success');
  };

  const extractPolygonSlice = () => {
    const canvas = sheetCanvasRef.current;
    if (!canvas || !sheetImgEl || polyPoints.length < 3) {
      pushToast('Za mało punktów', 'Kliknij minimum 3 wierzchołki wielokąta wokół wzoru.', 'warning');
      return;
    }

    const scaleX = sheetImgEl.naturalWidth / canvas.width;
    const scaleY = sheetImgEl.naturalHeight / canvas.height;
    const natPts = polyPoints.map((p) => ({ x: p.x * scaleX, y: p.y * scaleY }));
    const minX = Math.max(0, Math.floor(Math.min(...natPts.map((p) => p.x))));
    const minY = Math.max(0, Math.floor(Math.min(...natPts.map((p) => p.y))));
    const maxX = Math.min(sheetImgEl.naturalWidth, Math.ceil(Math.max(...natPts.map((p) => p.x))));
    const maxY = Math.min(sheetImgEl.naturalHeight, Math.ceil(Math.max(...natPts.map((p) => p.y))));
    const sw = Math.max(24, maxX - minX);
    const sh = Math.max(24, maxY - minY);

    const out = document.createElement('canvas');
    const outW = Math.min(900, sw);
    const factor = outW / sw;
    const outH = Math.max(24, Math.round(sh * factor));
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d');
    if (!octx) return;

    octx.save();
    octx.beginPath();
    octx.moveTo((natPts[0].x - minX) * factor, (natPts[0].y - minY) * factor);
    for (let i = 1; i < natPts.length; i += 1) {
      octx.lineTo((natPts[i].x - minX) * factor, (natPts[i].y - minY) * factor);
    }
    octx.closePath();
    octx.clip();
    octx.drawImage(sheetImgEl, minX, minY, sw, sh, 0, 0, outW, outH);
    octx.restore();

    const slice = createSliceObject(out.toDataURL('image/png'), outW, outH, `#${slices.length + 1}`);
    setSlices((prev) => [slice, ...prev]);
    setPolyPoints([]);
    pushToast('Wycięto wzór wielokątem', `${slice.name} (przezroczyste tło PNG)`, 'success');
  };

  const runGridAutoSplit = (cols: number, rows: number) => {
    if (!sheetImgEl) return;
    const cellW = sheetImgEl.naturalWidth / cols;
    const cellH = sheetImgEl.naturalHeight / rows;
    const generated: ExtractedSlice[] = [];
    let idx = slices.length + 1;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const out = document.createElement('canvas');
        const outW = Math.min(720, Math.round(cellW));
        const outH = Math.max(24, Math.round((cellH / cellW) * outW));
        out.width = outW;
        out.height = outH;
        const octx = out.getContext('2d');
        if (!octx) continue;
        octx.drawImage(sheetImgEl, c * cellW, r * cellH, cellW, cellH, 0, 0, outW, outH);
        generated.push(createSliceObject(out.toDataURL('image/png'), outW, outH, `#${idx} (${r + 1}:${c + 1})`));
        idx += 1;
      }
    }
    setSlices((prev) => [...generated, ...prev]);
    pushToast(
      `Podzielono arkusz na ${generated.length} wzorów`,
      `Siatka ${cols}×${rows} wygenerowała osobne kadry do podglądu i korekty.`,
      'success'
    );
  };

  // Load selected slice into Touch-up canvas
  const activeTouchSlice = useMemo(
    () => slices.find((s) => s.id === touchSliceId) ?? null,
    [slices, touchSliceId]
  );

  useEffect(() => {
    if (!activeTouchSlice || !touchCanvasRef.current) return;
    const canvas = touchCanvasRef.current;
    const img = new Image();
    img.onload = () => {
      canvas.width = activeTouchSlice.width;
      canvas.height = activeTouchSlice.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
    };
    img.src = activeTouchSlice.dataUrl;
  }, [activeTouchSlice]);

  const applyTouchAtPoint = (pt: { x: number; y: number }) => {
    const canvas = touchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (touchTool === 'eyedropper') {
      const px = Math.min(canvas.width - 1, Math.max(0, Math.round(pt.x)));
      const py = Math.min(canvas.height - 1, Math.max(0, Math.round(pt.y)));
      const pixel = ctx.getImageData(px, py, 1, 1).data;
      const hex = `#${[pixel[0], pixel[1], pixel[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      setBrushColor(hex);
      setTouchTool('brush');
      pushToast('Pobrano kolor pipetą', hex.toUpperCase(), 'info');
      return;
    }

    if (touchTool === 'brush') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, brushSize, 0, Math.PI * 2);
      ctx.fillStyle = brushColor;
      ctx.fill();
      return;
    }

    if (touchTool === 'blur') {
      const r = Math.max(4, brushSize * 2);
      const sx = Math.max(0, Math.floor(pt.x - r));
      const sy = Math.max(0, Math.floor(pt.y - r));
      const sw = Math.min(canvas.width - sx, r * 2);
      const sh = Math.min(canvas.height - sy, r * 2);
      if (sw < 3 || sh < 3) return;
      const imgData = ctx.getImageData(sx, sy, sw, sh);
      const src = imgData.data;
      const copy = new Uint8ClampedArray(src);
      for (let y = 1; y < sh - 1; y += 1) {
        for (let x = 1; x < sw - 1; x += 1) {
          const idx = (y * sw + x) * 4;
          for (let c = 0; c < 4; c += 1) {
            const sum =
              copy[((y - 1) * sw + x) * 4 + c] +
              copy[((y + 1) * sw + x) * 4 + c] +
              copy[(y * sw + (x - 1)) * 4 + c] +
              copy[(y * sw + (x + 1)) * 4 + c] +
              copy[idx + c];
            src[idx + c] = Math.round(sum / 5);
          }
        }
      }
      ctx.putImageData(imgData, sx, sy);
    }
  };

  const commitTouchCanvas = () => {
    const canvas = touchCanvasRef.current;
    if (!canvas || !activeTouchSlice) return;
    const nextUrl = canvas.toDataURL('image/png');
    setSlices((prev) => prev.map((s) => (s.id === activeTouchSlice.id ? { ...s, dataUrl: nextUrl } : s)));
  };

  const uploadAndPersistSlice = async (
    slice: ExtractedSlice,
    destination: 'approval_queue' | 'catalog_draft'
  ) => {
    setSavingSliceId(slice.id);
    try {
      let imageUrl = slice.savedImageUrl;
      if (!imageUrl) {
        const res = await fetch('/api/ai/save-slice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: slice.dataUrl, namePrefix: slice.stream }),
        });
        const data = (await res.json()) as { ok: boolean; imageUrl?: string; message?: string };
        if (!res.ok || !data.ok || !data.imageUrl) {
          throw new Error(data.message || 'Nie udało się zapisać wyciętego pliku na serwerze.');
        }
        imageUrl = data.imageUrl;
        setSlices((prev) => prev.map((s) => (s.id === slice.id ? { ...s, savedImageUrl: imageUrl } : s)));
      }

      const preset = STREAM_PRESETS.find((p) => p.id === slice.stream) || STREAM_PRESETS[0];
      const sku = `DC-${slice.stream.toUpperCase().slice(0, 6)}-${Math.floor(100 + Math.random() * 899)}`;
      const marginPct = Math.round(((slice.retailPricePln - slice.podCostPln) / slice.retailPricePln) * 100);

      if (destination === 'approval_queue') {
        await addApprovalQueueItem({
          itemType: 'product_draft',
          channel: 'Marketplace DCD',
          title: `${slice.name} · ${preset.label}`,
          content: `Wycięty wzór z arkusza grafiki (${slice.width}×${slice.height}px). Metka: ${preset.labelSpec}. Materiał: ${preset.ecoMaterial}. Model POD bez magazynu (${preset.moq}). Szacowana marża: ${marginPct}% (${slice.retailPricePln} PLN).`,
          linkedSku: sku,
          imageUrl,
          marginPct,
          zeroOverproduction: true,
          status: 'pending_admin',
        });
      } else {
        await saveProduct(
          {
            id: '',
            sku,
            name: slice.name,
            category: preset.category,
            subCategory: preset.label,
            genderAge: 'unisex',
            collection: 'DCD Street Tactical POD',
            dropName: 'Drop POD · Wycięty Wzór',
            pricePln: slice.retailPricePln,
            stock: 99,
            variants: slice.stream === 'maskotki' ? ['30 cm', '40 cm'] : ['S', 'M', 'L', 'XL'],
            imageUrl,
            description: `Projekt wycięty w Studio DCD (${preset.label}). Produkcja zero-overproduction na zamówienie w ${preset.partnerFactory}.`,
            materials: preset.ecoMaterial,
            labelMeta: preset.labelSpec,
            ecoCertification: 'GOTS / Hemp EU / Zero MOQ',
            patronageSharePct: preset.patronagePct,
            memcoinTicker: '$DCD',
            memcoinBonusAmount: 100,
            includesPhygitalNfc: slice.stream !== 'tshirt_print',
            featured: false,
            isActive: false, // Safety gate: draft stays hidden until Admin sets it active
          },
          true
        );
      }
    } catch (err) {
      pushToast('Błąd zapisu wzoru', err instanceof Error ? err.message : 'Nieznany błąd.', 'error');
    } finally {
      setSavingSliceId(null);
    }
  };

  // ---------------------------------------------------------------------------
  // 3. DAILY SUPERVISOR & APPROVAL QUEUE STATE
  // ---------------------------------------------------------------------------
  const [focusCollection, setFocusCollection] = useState('T-shirty Haft 3D + Bluzy Heavyweight + Karty Phygital');
  const [runningSupervisor, setRunningSupervisor] = useState(false);
  const [queueChannelFilter, setQueueChannelFilter] = useState<string>('all');
  const [queueStatusFilter, setQueueStatusFilter] = useState<'all' | ApprovalQueueItem['status']>('pending_admin');

  const pendingApprovalCount = useMemo(
    () => approvalQueue.filter((a) => a.status === 'pending_admin').length,
    [approvalQueue]
  );

  const filteredQueue = useMemo(
    () =>
      approvalQueue.filter((item) => {
        if (queueChannelFilter !== 'all' && item.channel !== queueChannelFilter) return false;
        if (queueStatusFilter !== 'all' && item.status !== queueStatusFilter) return false;
        return true;
      }),
    [approvalQueue, queueChannelFilter, queueStatusFilter]
  );

  // ---------------------------------------------------------------------------
  // 4. CREATOR PERSONAL & PHYSICAL CONTACT TASKS + 10 000 PLN QUARTERLY METER
  // ---------------------------------------------------------------------------
  const [taskCat, setTaskCat] = useState<PersonalCreatorTask['category']>('partner_zoo_szwalnia');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCounterpart, setTaskCounterpart] = useState('');
  const [taskContactInfo, setTaskContactInfo] = useState('Daniel Leśniak · tel. 667 040 109');
  const [taskSummary, setTaskSummary] = useState('');
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));

  const quarterlyRevenuePln = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.totalPln, 0),
    [orders]
  );
  const unregisteredLimitPln = 10000;
  const limitUsagePct = Math.min(100, Math.round((quarterlyRevenuePln / unregisteredLimitPln) * 100));

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#DFB85B]">
              // DCD APPAREL, TAILORING &amp; PUBLISHING AGENT · BRAMKA HUMAN-IN-THE-LOOP
            </p>
            <h2 className="font-stencil text-2xl uppercase tracking-[0.025em] text-[#F5EFE0]">
              Cięcie wzorów, Strumienie Odzieży, Kolejka Publikacji &amp; Sprawy Osobiste
            </h2>
            <p className="text-xs text-[#B4AA8C] max-w-2xl leading-relaxed">
              Agent codziennie przygotowuje szkice publikacji, wycina wzory i kontroluje marżę white-label
              bez magazynu własnego — <strong>nic nie zostaje opublikowane ani wysłane bez Twojej akceptacji</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
            <div className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
              <span className="text-[#9A8F73] block text-[10px]">DO AKCEPTACJI ADMINA</span>
              <span className="text-[#DFB85B] font-bold">{pendingApprovalCount} szkiców</span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
              <span className="text-[#9A8F73] block text-[10px]">LIMIT NIEREJESTROWANEJ</span>
              <span className="text-[#10B981] font-bold">
                {quarterlyRevenuePln} / 10 000 zł
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#332C1D]">
          {(
            [
              { id: 'slicer', label: `Cięcie wzorów & Korekta (${slices.length})`, icon: Scissors },
              { id: 'streams', label: 'Strumienie odzieży, Metki & Marża', icon: Layers },
              { id: 'queue', label: `Kolejka Publikacji & Zleceń (${pendingApprovalCount})`, icon: Send },
              { id: 'personal', label: `Sprawy Fizyczne Twórcy (${personalTasks.length})`, icon: Briefcase },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SUBTAB 1: MULTI-DESIGN SHEET SLICER & TOUCH-UP CANVAS                 */}
      {/* ===================================================================== */}
      {subTab === 'slicer' && (
        <div className="space-y-6">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#332C1D] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#F5EFE0]">
                  Multi-Design Sheet Slicer — Wycinanie wielu wzorów z jednego pliku
                </h3>
                <p className="text-[#9A8F73] mt-0.5">
                  Wgraj arkusz z wieloma wzorami lub wybierz arkusz DCD, zaznacz prostokątem, wielokątem lub podziel siatką.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Wgraj plik arkusza
                  <input type="file" accept="image/*" onChange={handleUploadSheet} className="hidden" />
                </label>
                <select
                  value={sheetSrc}
                  onChange={(e) => setSheetSrc(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
                >
                  {SHEET_SOURCE_PRESETS.map((p) => (
                    <option key={p.label} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Slicer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSliceMode('rect');
                    setPolyPoints([]);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    sliceMode === 'rect'
                      ? 'bg-[#DFB85B] text-[#0B0A07]'
                      : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                  }`}
                >
                  Prostokątne zaznaczenie (przeciągnij)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSliceMode('polygon');
                    setRectStart(null);
                    setRectEnd(null);
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    sliceMode === 'polygon'
                      ? 'bg-[#DFB85B] text-[#0B0A07]'
                      : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                  }`}
                >
                  Wielokątne kadrowanie (klikaj punkty)
                </button>
                <button
                  type="button"
                  onClick={() => runGridAutoSplit(2, 2)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#181D15] border border-[#4D422B] text-[#10B981] hover:border-[#10B981] cursor-pointer"
                >
                  <Grid className="w-3.5 h-3.5" />
                  Auto-siatka 2×2
                </button>
                <button
                  type="button"
                  onClick={() => runGridAutoSplit(3, 2)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#181D15] border border-[#4D422B] text-[#10B981] hover:border-[#10B981] cursor-pointer"
                >
                  <Grid className="w-3.5 h-3.5" />
                  Auto-siatka 3×2
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-[#9A8F73]">Strumień docelowy:</label>
                <select
                  value={targetStream}
                  onChange={(e) => setTargetStream(e.target.value as ApparelStreamId)}
                  className="px-3 py-1.5 rounded-md bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
                >
                  {(Object.keys(APPAREL_STREAM_LABELS) as ApparelStreamId[]).map((id) => (
                    <option key={id} value={id}>
                      {APPAREL_STREAM_LABELS[id]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Interactive Canvas + Action Buttons */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 bg-[#0B0A07] border border-[#332C1D] rounded-xl p-3 flex flex-col items-center justify-center overflow-auto">
                <canvas
                  ref={sheetCanvasRef}
                  onMouseDown={(e) => {
                    const c = sheetCanvasRef.current;
                    if (!c) return;
                    const pt = getCanvasPoint(c, e.clientX, e.clientY);
                    if (sliceMode === 'rect') {
                      setRectStart(pt);
                      setRectEnd(pt);
                      setIsDraggingRect(true);
                    } else {
                      setPolyPoints((prev) => [...prev, pt]);
                    }
                  }}
                  onMouseMove={(e) => {
                    if (sliceMode !== 'rect' || !isDraggingRect || !sheetCanvasRef.current) return;
                    setRectEnd(getCanvasPoint(sheetCanvasRef.current, e.clientX, e.clientY));
                  }}
                  onMouseUp={() => setIsDraggingRect(false)}
                  onMouseLeave={() => setIsDraggingRect(false)}
                  className="max-w-full h-auto cursor-crosshair rounded border border-[#332C1D]"
                />
              </div>

              <div className="lg:col-span-4 space-y-4 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4">
                <p className="font-mono text-[11px] uppercase text-[#E4CA86]">
                  // KADROWANIE AKTYWNEGO WZORU
                </p>
                {sliceMode === 'rect' ? (
                  <div className="space-y-3">
                    <p className="text-[#B4AA8C] leading-relaxed">
                      Przeciągnij myszką po arkuszu obok, aby zaznaczyć dowolny pojedynczy nadruk lub maskotkę, a następnie kliknij wycięcie.
                    </p>
                    <button
                      type="button"
                      disabled={!rectStart || !rectEnd}
                      onClick={extractRectSlice}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                    >
                      Wytnij zaznaczony prostokąt
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[#B4AA8C] leading-relaxed">
                      Klikaj kolejne wierzchołki wokół nieregularnego kształtu wzoru (wybrane punkty:{' '}
                      <strong className="text-[#F5EFE0]">{polyPoints.length}</strong>). Wycięty kadr otrzyma czyste tło poza obrysem.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={polyPoints.length < 3}
                        onClick={extractPolygonSlice}
                        className="flex-1 py-2.5 px-3 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                      >
                        Wytnij wielokąt
                      </button>
                      <button
                        type="button"
                        onClick={() => setPolyPoints((p) => p.slice(0, -1))}
                        className="px-3 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] cursor-pointer"
                      >
                        Cofnij
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-[#332C1D] space-y-1.5 text-[11px] text-[#9A8F73]">
                  <p className="text-[#F5EFE0] font-semibold">Automatyczne przypisanie metki:</p>
                  <p>
                    {STREAM_PRESETS.find((s) => s.id === targetStream)?.labelSpec}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Touch-Up Spot Editor (when a slice is selected) */}
          {activeTouchSlice && (
            <div className="bg-[#15120C] border border-[#DFB85B]/50 rounded-2xl p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-3">
                <div>
                  <p className="font-mono text-[11px] text-[#DFB85B]">
                    // KOREKTA PUNKTOWA WZORU · POPRAWA NIEDORYSOWAŃ I ROZMYĆ
                  </p>
                  <h4 className="text-base font-semibold text-[#F5EFE0] mt-0.5">{activeTouchSlice.name}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setTouchSliceId(null)}
                  className="px-3 py-1.5 rounded-md border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                >
                  Zamknij edytor
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTouchTool('brush')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md cursor-pointer ${
                    touchTool === 'brush'
                      ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                      : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  Dorysuj braki
                </button>
                <button
                  type="button"
                  onClick={() => setTouchTool('blur')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md cursor-pointer ${
                    touchTool === 'blur'
                      ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                      : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                  }`}
                >
                  <Droplet className="w-3.5 h-3.5" />
                  Wygładź / rozmyj krawędź
                </button>
                <button
                  type="button"
                  onClick={() => setTouchTool('eyedropper')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md cursor-pointer ${
                    touchTool === 'eyedropper'
                      ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                      : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]'
                  }`}
                >
                  <Pipette className="w-3.5 h-3.5" />
                  Pipeta koloru
                </button>

                <label className="inline-flex items-center gap-1.5 text-[#D6CAA8]">
                  Kolor:
                  <input
                    type="color"
                    value={brushColor}
                    onChange={(e) => setBrushColor(e.target.value)}
                    className="w-7 h-7 rounded bg-transparent border border-[#332C1D] cursor-pointer"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-[#D6CAA8]">
                  Promień ({brushSize}px):
                  <input
                    type="range"
                    min={2}
                    max={28}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="accent-[#DFB85B]"
                  />
                </label>

                {touchHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const prevUrl = touchHistory[touchHistory.length - 1];
                      setTouchHistory((h) => h.slice(0, -1));
                      setSlices((prev) =>
                        prev.map((s) => (s.id === activeTouchSlice.id ? { ...s, dataUrl: prevUrl } : s))
                      );
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#332C1D] text-[#E4CA86] cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Cofnij ruch
                  </button>
                )}
              </div>

              <div className="bg-[#0B0A07] border border-[#332C1D] rounded-xl p-4 flex justify-center overflow-auto">
                <canvas
                  ref={touchCanvasRef}
                  onMouseDown={(e) => {
                    const c = touchCanvasRef.current;
                    if (!c) return;
                    setTouchHistory((h) => [...h.slice(-8), activeTouchSlice.dataUrl]);
                    setIsPainting(true);
                    applyTouchAtPoint(getCanvasPoint(c, e.clientX, e.clientY));
                  }}
                  onMouseMove={(e) => {
                    if (!isPainting || touchTool === 'eyedropper' || !touchCanvasRef.current) return;
                    applyTouchAtPoint(getCanvasPoint(touchCanvasRef.current, e.clientX, e.clientY));
                  }}
                  onMouseUp={() => {
                    if (isPainting) {
                      setIsPainting(false);
                      commitTouchCanvas();
                    }
                  }}
                  onMouseLeave={() => {
                    if (isPainting) {
                      setIsPainting(false);
                      commitTouchCanvas();
                    }
                  }}
                  className="max-w-full max-h-[380px] w-auto h-auto cursor-crosshair rounded border border-[#332C1D]"
                />
              </div>
            </div>
          )}

          {/* Extracted Slices Gallery */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#F5EFE0]">
              Wycięte wzory gotowe do korekty i zapisu ({slices.length})
            </h3>
            {slices.length === 0 ? (
              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-8 text-center text-xs text-[#9A8F73]">
                Wytnij wzory z powyższego arkusza (np. kliknij „Auto-siatka 2×2” lub zaznacz obszar ręcznie), aby obejrzeć każdy projekt osobno i przypiąć metkę.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {slices.map((slice) => {
                  const preset = STREAM_PRESETS.find((p) => p.id === slice.stream) || STREAM_PRESETS[0];
                  const marginPct = Math.round(
                    ((slice.retailPricePln - slice.podCostPln) / Math.max(1, slice.retailPricePln)) * 100
                  );
                  return (
                    <article
                      key={slice.id}
                      className="bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden flex flex-col justify-between text-xs"
                    >
                      <div className="relative h-48 bg-[#0B0A07] border-b border-[#332C1D] flex items-center justify-center p-3">
                        <img
                          src={slice.dataUrl}
                          alt={slice.name}
                          className="max-w-full max-h-full object-contain rounded"
                        />
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/75 font-mono text-[10px] text-[#DFB85B]">
                          {slice.width}×{slice.height}px · Marża {marginPct}%
                        </span>
                      </div>

                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={slice.name}
                            onChange={(e) =>
                              setSlices((prev) =>
                                prev.map((s) => (s.id === slice.id ? { ...s, name: e.target.value } : s))
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0] font-semibold"
                          />
                          <select
                            value={slice.stream}
                            onChange={(e) => {
                              const nextStream = e.target.value as ApparelStreamId;
                              const nextPreset = STREAM_PRESETS.find((p) => p.id === nextStream) || STREAM_PRESETS[0];
                              setSlices((prev) =>
                                prev.map((s) =>
                                  s.id === slice.id
                                    ? {
                                        ...s,
                                        stream: nextStream,
                                        retailPricePln: nextPreset.retailPricePln,
                                        podCostPln: nextPreset.podCostPln,
                                      }
                                    : s
                                )
                              );
                            }}
                            className="w-full px-2.5 py-1.5 rounded bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8]"
                          >
                            {(Object.keys(APPAREL_STREAM_LABELS) as ApparelStreamId[]).map((id) => (
                              <option key={id} value={id}>
                                {APPAREL_STREAM_LABELS[id]}
                              </option>
                            ))}
                          </select>
                          <p className="text-[11px] text-[#10B981]">Metka: {preset.labelSpec}</p>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-[#332C1D]">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setTouchSliceId(slice.id)}
                              className="flex-1 inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-md bg-[#1B2017] border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                            >
                              <Brush className="w-3.5 h-3.5" />
                              Korekta punktowa
                            </button>
                            <button
                              type="button"
                              onClick={() => setSlices((prev) => prev.filter((s) => s.id !== slice.id))}
                              className="px-2.5 py-2 rounded-md border border-[#332C1D] text-[#9A8F73] hover:text-red-400 cursor-pointer"
                            >
                              Usuń
                            </button>
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={savingSliceId === slice.id}
                              onClick={() => void uploadAndPersistSlice(slice, 'approval_queue')}
                              className="flex-1 py-2 px-2.5 rounded-md bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                            >
                              {savingSliceId === slice.id ? 'Zapisywanie...' : 'Do kolejki akceptacji'}
                            </button>
                            <button
                              type="button"
                              disabled={savingSliceId === slice.id}
                              onClick={() => void uploadAndPersistSlice(slice, 'catalog_draft')}
                              className="py-2 px-2.5 rounded-md bg-[#1E1A11] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] disabled:opacity-40 cursor-pointer"
                            >
                              Szkic Katalog
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 2: APPAREL STREAMS, AUTO LABELS & ZERO-INVENTORY MARGIN        */}
      {/* ===================================================================== */}
      {subTab === 'streams' && (
        <div className="space-y-5 text-xs">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[#F5EFE0]">
                Osobne strumienie kolekcji · Model Zero-Inventory &amp; Zero-Overproduction
              </h3>
              <p className="text-[#B4AA8C]">
                Każdy strumień ma przypiętą automatyczną metkę DCD oraz szwalnię white-label bez minimów nakładowych (MOQ = 1 szt., magazyn własny = 0 szt.).
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-[#162019] border border-[#10B981]/40 font-mono text-[#10B981]">
              MAGAZYN WŁASNY: 0 SZT. · POD WHITE-LABEL
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {STREAM_PRESETS.map((st) => {
              const patronagePln = Math.round(st.retailPricePln * (st.patronagePct / 100));
              const netMarginPln = st.retailPricePln - st.podCostPln - patronagePln;
              const netMarginPct = Math.round((netMarginPln / st.retailPricePln) * 100);

              return (
                <article
                  key={st.id}
                  className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#E4CA86]">{st.id}</p>
                        <h4 className="text-base font-semibold text-[#F5EFE0] mt-0.5">{st.label}</h4>
                      </div>
                      <span className="font-mono px-2 py-1 rounded bg-[#181D15] text-[#DFB85B] tabular-nums">
                        Marża {netMarginPct}% ({netMarginPln} zł)
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] space-y-1">
                      <p className="inline-flex items-center gap-1.5 text-[#10B981] font-medium">
                        <Tag className="w-3.5 h-3.5" />
                        {st.labelSpec}
                      </p>
                      <p className="text-[#B4AA8C]">Szwalnia: {st.partnerFactory}</p>
                      <p className="text-[#9A8F73]">Surowiec: {st.ecoMaterial}</p>
                    </div>

                    <dl className="grid grid-cols-4 gap-2 text-center bg-[#0F0D09] border border-[#332C1D] rounded-lg p-2.5 tabular-nums font-mono">
                      <div>
                        <dt className="text-[10px] text-[#9A8F73]">DETAL</dt>
                        <dd className="text-[#F5EFE0] font-semibold">{st.retailPricePln} zł</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] text-[#9A8F73]">KOSZT POD</dt>
                        <dd className="text-[#E4CA86]">{st.podCostPln} zł</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] text-[#9A8F73]">GADY ({st.patronagePct}%)</dt>
                        <dd className="text-[#10B981]">{patronagePln} zł</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] text-[#9A8F73]">MOQ</dt>
                        <dd className="text-[#DFB85B]">1 szt.</dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void addApprovalQueueItem({
                        itemType: 'factory_order',
                        channel: 'Szwalnia POD',
                        title: `Zlecenie testowe White-Label: ${st.label}`,
                        content: `Strumień ${st.label} (${st.partnerFactory}). Materiał: ${st.ecoMaterial}. Metka: ${st.labelSpec}. Koszt jednostkowy POD: ${st.podCostPln} PLN, detal: ${st.retailPricePln} PLN, marża netto: ${netMarginPct}%. Brak minimów nakładowych i własnego magazynu.`,
                        marginPct: netMarginPct,
                        zeroOverproduction: true,
                        status: 'pending_admin',
                      })
                    }
                    className="w-full py-2 px-3 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] font-semibold cursor-pointer"
                  >
                    Przygotuj zlecenie POD (wyślij do kolejki akceptacji)
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 3: HUMAN-IN-THE-LOOP PUBLISHING & DISPATCH APPROVAL QUEUE      */}
      {/* ===================================================================== */}
      {subTab === 'queue' && (
        <div className="space-y-5 text-xs">
          {/* Supervisor Runner */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#F5EFE0]">
                  Twarda bramka akceptacji Admina (Human-in-the-Loop)
                </h3>
                <p className="text-[#B4AA8C] leading-relaxed">
                  Agent codziennie aktualizuje szkice na FB (Profil &amp; Grupy), TikTok, Instagram, X oraz
                  zamówienia do szwalni POD. <strong>Żadna publikacja ani wysyłka nie wykona się automatycznie</strong>{' '}
                  bez kliknięcia przycisku „Zatwierdź”.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={focusCollection}
                onChange={(e) => setFocusCollection(e.target.value)}
                placeholder="Temat codziennego przeglądu Agenta..."
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
              <button
                type="button"
                disabled={runningSupervisor}
                onClick={async () => {
                  setRunningSupervisor(true);
                  try {
                    await runDailySupervisorAgent(focusCollection);
                  } catch (err) {
                    pushToast('Błąd Agenta Nadzoru', err instanceof Error ? err.message : 'Błąd.', 'error');
                  } finally {
                    setRunningSupervisor(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                {runningSupervisor ? 'Generowanie paczki...' : 'Uruchom codzienny przegląd Agenta'}
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  'all',
                  'Facebook Profil',
                  'Grupy FB',
                  'TikTok',
                  'Instagram',
                  'X (Twitter)',
                  'Szwalnia POD',
                  'Marketplace DCD',
                ] as const
              ).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setQueueChannelFilter(ch)}
                  className={`px-2.5 py-1.5 rounded-md border cursor-pointer ${
                    queueChannelFilter === ch
                      ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B] font-semibold'
                      : 'bg-[#15120C] border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  {ch === 'all' ? 'Wszystkie kanały' : ch}
                </button>
              ))}
            </div>

            <select
              value={queueStatusFilter}
              onChange={(e) => setQueueStatusFilter(e.target.value as 'all' | ApprovalQueueItem['status'])}
              className="px-3 py-1.5 rounded-md bg-[#15120C] border border-[#332C1D] text-[#F5EFE0]"
            >
              <option value="pending_admin">Oczekujące na Admina ({pendingApprovalCount})</option>
              <option value="approved">Zatwierdzone</option>
              <option value="rejected">Odrzucone</option>
              <option value="all">Wszystkie statusy</option>
            </select>
          </div>

          {/* Queue List */}
          <div className="space-y-3">
            {filteredQueue.length === 0 ? (
              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-10 text-center text-[#9A8F73]">
                Brak elementów w kolejce dla wybranego filtra. Uruchom codzienny przegląd Agenta powyżej.
              </div>
            ) : (
              filteredQueue.map((item) => (
                <article
                  key={item.id}
                  className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex flex-col sm:flex-row gap-4 justify-between"
                >
                  {item.imageUrl && (
                    <div className="w-24 h-24 rounded-lg bg-[#0B0A07] border border-[#332C1D] overflow-hidden shrink-0">
                      <SafeImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="flex-1 space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#1A2016] text-[#DFB85B]">{item.channel}</span>
                      {typeof item.marginPct === 'number' && (
                        <span className="text-[#10B981]">Marża {item.marginPct}%</span>
                      )}
                      {item.zeroOverproduction && <span className="text-[#9A8F73]">Zero-MOQ / POD</span>}
                      <span
                        className={
                          item.status === 'approved'
                            ? 'text-[#10B981]'
                            : item.status === 'rejected'
                            ? 'text-red-400'
                            : 'text-amber-300'
                        }
                      >
                        {item.status === 'pending_admin'
                          ? 'OCZEKUJE NA AKCEPTACJĘ'
                          : item.status === 'approved'
                          ? 'ZATWIERDZONE'
                          : 'ODRZUCONE'}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#F5EFE0]">{item.title}</h4>
                    <p className="text-[#B4AA8C] leading-relaxed whitespace-pre-line">{item.content}</p>
                  </div>

                  <div className="flex sm:flex-col items-stretch justify-center gap-2 shrink-0 sm:w-44">
                    {item.status === 'pending_admin' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void decideApprovalItem(item, 'approved')}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Zatwierdź
                        </button>
                        <button
                          type="button"
                          onClick={() => void decideApprovalItem(item, 'rejected')}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#4D422B] text-red-300 hover:bg-red-950/30 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Odrzuć
                        </button>
                      </>
                    )}
                    {item.status === 'approved' && item.itemType === 'factory_order' && fulfillmentConnectors[0] && (
                      <button
                        type="button"
                        onClick={() =>
                          void dispatchFulfillmentOrder(
                            fulfillmentConnectors[0],
                            `${item.title} | ${item.content.slice(0, 120)}`
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#162019] border border-[#10B981]/50 text-[#10B981] hover:border-[#10B981] cursor-pointer"
                      >
                        <Factory className="w-3.5 h-3.5" />
                        Wyślij do Szwalni
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 4: CREATOR PHYSICAL CONTACT & UNREGISTERED BUSINESS TRACKER    */}
      {/* ===================================================================== */}
      {subTab === 'personal' && (
        <div className="space-y-6 text-xs">
          {/* Quarterly 10 000 PLN Limit Meter */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] text-[#E4CA86] uppercase">
                  // DZIAŁALNOŚĆ NIEREJESTROWANA · EWIDENCJA KWARTALNA TWÓRCY (DANIEL LEŚNIAK)
                </p>
                <h3 className="text-base font-semibold text-[#F5EFE0] mt-0.5">
                  Limit przychodu bez osobnej rejestracji: 10 000 zł / kwartał
                </h3>
              </div>
              <span className="font-mono text-sm font-bold text-[#10B981] tabular-nums">
                {quarterlyRevenuePln.toLocaleString('pl-PL')} / 10 000 PLN ({limitUsagePct}%)
              </span>
            </div>
            <div className="h-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${limitUsagePct > 85 ? 'bg-amber-400' : 'bg-[#10B981]'}`}
                style={{ width: `${limitUsagePct}%` }}
              />
            </div>
            <p className="text-[#9A8F73]">
              Pozostały bezpieczny bufor w bieżącym kwartale:{' '}
              <strong className="text-[#F5EFE0] font-mono">
                {Math.max(0, unregisteredLimitPln - quarterlyRevenuePln).toLocaleString('pl-PL')} PLN
              </strong>
              . Sprawy poniżej wymagają bezpośredniego kontaktu telefonicznego lub wizyty osobistej Twórcy.
            </p>
          </div>

          {/* Add New Physical Task */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              await addPersonalTask({
                category: taskCat,
                title: taskTitle,
                counterpart: taskCounterpart || 'Kontrahent zewnętrzny',
                contactInfo: taskContactInfo,
                summary: taskSummary || 'Wymagany bezpośredni kontakt Twórcy (telefon / dokumenty).',
                dueDate: taskDue,
                requiresPhysicalContact: true,
                status: 'do_zalatwienia',
              });
              setTaskTitle('');
              setTaskCounterpart('');
              setTaskSummary('');
            }}
            className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4"
          >
            <h4 className="text-sm font-semibold text-[#F5EFE0] inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#DFB85B]" />
              Dodaj sprawę wymagającą kontaktu osobistego / telefonu
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                value={taskCat}
                onChange={(e) => setTaskCat(e.target.value as PersonalCreatorTask['category'])}
                className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              >
                {(Object.keys(PERSONAL_CAT_LABELS) as PersonalCreatorTask['category'][]).map((c) => (
                  <option key={c} value={c}>
                    {PERSONAL_CAT_LABELS[c]}
                  </option>
                ))}
              </select>
              <input
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Temat sprawy (np. Telefon do szwalni / US)..."
                className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
              <input
                value={taskCounterpart}
                onChange={(e) => setTaskCounterpart(e.target.value)}
                placeholder="Urząd / Klient / Partner"
                className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
              <input
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={taskContactInfo}
                onChange={(e) => setTaskContactInfo(e.target.value)}
                placeholder="Dane kontaktowe"
                className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
              <input
                value={taskSummary}
                onChange={(e) => setTaskSummary(e.target.value)}
                placeholder="Notatka do załatwienia..."
                className="px-3 py-2 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
            >
              Dodaj do listy spraw Twórcy
            </button>
          </form>

          {/* Task List */}
          <div className="space-y-3">
            {personalTasks.map((t) => (
              <article
                key={t.id}
                className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-[#1E1A11] text-[#E4CA86]">
                      {PERSONAL_CAT_LABELS[t.category]}
                    </span>
                    <span className="text-[#9A8F73]">Termin: {t.dueDate}</span>
                    {t.requiresPhysicalContact && (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <PhoneCall className="w-3 h-3" /> Wymaga kontaktu fizycznego / tel.
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-[#F5EFE0]">{t.title}</h4>
                  <p className="text-[#D6CAA8]">
                    {t.counterpart} · <span className="font-mono text-[#9A8F73]">{t.contactInfo}</span>
                  </p>
                  <p className="text-[#9A8F73] leading-relaxed">{t.summary}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(
                    [
                      { id: 'do_zalatwienia', label: 'Do załatwienia' },
                      { id: 'w_toku', label: 'W toku' },
                      { id: 'zakonczone', label: 'Zakończone' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => void updatePersonalTaskStatus(t, st.id)}
                      className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium cursor-pointer ${
                        t.status === st.id
                          ? st.id === 'zakonczone'
                            ? 'bg-[#10B981] text-[#0B0A07] font-semibold'
                            : 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                          : 'bg-[#0F0D09] border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
                      }`}
                    >
                      {st.id === 'zakonczone' && t.status === st.id && (
                        <CheckCircle2 className="w-3 h-3 inline mr-1" />
                      )}
                      {st.label}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

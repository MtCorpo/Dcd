import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  ImagePlus,
  Loader2,
  Scissors,
  Share2,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AI_PLANS, type AiPlanTier, type Product, type ProductCategory } from '../types';
import { ImageCorrectorGridSlicer } from './ImageCorrectorGridSlicer';

interface DilloMemStudioProps {
  mode: 'community' | 'admin';
  onPublishedToGallery?: () => void;
}

type StylePreset = 'meme' | 'graphic' | 'photo';
type RatioOption = '1:1' | '4:3' | '3:4' | '16:9';
type DecorationOption =
  | 'hafty'
  | 'druki_sito'
  | 'druki_mieszane'
  | 'sublimacja'
  | 'tloczenie_3d'
  | 'grawer_laser';

const DECORATION_OPTIONS: Array<{ id: DecorationOption; label: string; short: string; defaultPriceDelta: number }> = [
  { id: 'hafty', label: 'Hafty (3D / płaski)', short: 'Haft 3D', defaultPriceDelta: 40 },
  { id: 'druki_sito', label: 'Druki sito (sitodruk)', short: 'Sitodruk', defaultPriceDelta: 0 },
  { id: 'druki_mieszane', label: 'Druki mieszane (haft + sito + transfer)', short: 'Druki mieszane', defaultPriceDelta: 60 },
  { id: 'sublimacja', label: 'Sublimacja full-print', short: 'Sublimacja', defaultPriceDelta: 20 },
  { id: 'tloczenie_3d', label: 'Tłoczenie 3D / silikon', short: 'Tłoczenie 3D', defaultPriceDelta: 50 },
  { id: 'grawer_laser', label: 'Grawer laserowy', short: 'Grawer laser', defaultPriceDelta: 30 },
];

const APPAREL_OPTIONS: Array<{ label: string; category: ProductCategory; basePrice: number }> = [
  { label: 'Koszulka Oversize', category: 'koszulki', basePrice: 179 },
  { label: 'Bluza Hoodie', category: 'bluzy', basePrice: 349 },
  { label: 'Bluza Crewneck', category: 'bluzy', basePrice: 289 },
  { label: 'Kurtka Techniczna', category: 'kurtki', basePrice: 549 },
  { label: 'Spodnie Cargo', category: 'spodnie', basePrice: 379 },
  { label: 'Czapka z daszkiem', category: 'czapki', basePrice: 129 },
  { label: 'Maskotka Dillo', category: 'maskotki', basePrice: 159 },
  { label: 'Figurka 3D', category: 'figurki_3d', basePrice: 229 },
  { label: 'Karta Phygital NFC', category: 'phygital', basePrice: 149 },
  { label: 'Akcesoria / Torba', category: 'akcesoria', basePrice: 139 },
];

const QUICK_BASE_GRAPHICS = [
  { label: 'Kroko Cyberpunk', url: './assets/avatars/croc_meme_6.jpg' },
  { label: 'Kroko Techno', url: './assets/avatars/croc_meme_4.jpg' },
  { label: 'Kroko Love', url: './assets/avatars/croc_meme_1.jpg' },
  { label: 'Kroko Chill', url: './assets/avatars/croc_meme_2.jpg' },
];

const APPAREL_TYPES = APPAREL_OPTIONS.map((o) => o.label);

function mapToValidProductCategory(raw: string, fallbackLabel: string): ProductCategory {
  const allowed: ProductCategory[] = [
    'koszulki', 'bluzy', 'kurtki', 'spodnie', 'czapki', 'streetwear',
    'maskotki', 'figurki_3d', 'militaria', 'farby_spraye', 'akcesoria',
    'akcesoria_palacze', 'upominki', 'phygital',
  ];
  const lower = raw.trim().toLowerCase() as ProductCategory;
  if (allowed.includes(lower)) return lower;
  return APPAREL_OPTIONS.find((o) => o.label === fallbackLabel)?.category || 'streetwear';
}

function drawWrappedMemeLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  fromBottom: boolean
) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const ordered = fromBottom ? [...lines].reverse() : lines;
  ordered.forEach((line, idx) => {
    const y = fromBottom ? startY - idx * lineHeight : startY + idx * lineHeight;
    ctx.strokeText(line, centerX, y);
    ctx.fillText(line, centerX, y);
  });
}

async function compressFileToDataUrl(file: File, maxDim = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku obrazu.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Pusty plik obrazu.'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function renderJpgDataUrl(
  imageSrc: string,
  topText: string,
  bottomText: string,
  fontScale: number,
  maxBytes = 420_000,
  targetDim = 960
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Nie udało się załadować obrazu do eksportu JPG.'));
    el.src = imageSrc;
  });

  const scale = Math.min(1, targetDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Brak wsparcia Canvas 2D w przeglądarce.');

  ctx.drawImage(img, 0, 0, w, h);

  const fontSize = Math.max(18, Math.round(w * 0.065 * fontScale));
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#090909';
  ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));

  const lineHeight = Math.round(fontSize * 1.12);
  const maxWidth = w * 0.92;

  if (topText.trim()) {
    ctx.textBaseline = 'top';
    drawWrappedMemeLine(ctx, topText.trim(), w / 2, Math.round(h * 0.04), maxWidth, lineHeight, false);
  }
  if (bottomText.trim()) {
    ctx.textBaseline = 'bottom';
    drawWrappedMemeLine(ctx, bottomText.trim(), w / 2, Math.round(h * 0.96), maxWidth, lineHeight, true);
  }

  let quality = 0.9;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > maxBytes && quality > 0.45) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  return dataUrl;
}

export const DilloMemStudio: React.FC<DilloMemStudioProps> = ({
  mode,
  onPublishedToGallery,
}) => {
  const {
    user,
    isAdmin,
    myAiDailyCount,
    myAiDailyLimit,
    mySubscription,
    consumeAiDailyQuota,
    requestPremiumPlanUpgrade,
    uploadUserPhoto,
    saveProduct,
    pushToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [prompt, setPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState<StylePreset>('meme');
  const [aspectRatio, setAspectRatio] = useState<RatioOption>(mode === 'admin' ? '4:3' : '1:1');
  const [sourceImageDataUrl, setSourceImageDataUrl] = useState<string>('');
  const [generatedUrl, setGeneratedUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Community Meme Composer & Publishing
  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');
  const [fontScale, setFontScale] = useState(1);
  const [galleryCaption, setGalleryCaption] = useState('');
  const [publishingGallery, setPublishingGallery] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [requestingPlan, setRequestingPlan] = useState<AiPlanTier | null>(null);

  // Admin Apparel → Marketplace Publisher
  const [apparelType, setApparelType] = useState(APPAREL_TYPES[0]);
  const [decorationMethod, setDecorationMethod] = useState<DecorationOption>('druki_mieszane');
  const [brandTone, setBrandTone] = useState('Ciemny antracyt #0B0A07, stare złoto #DFB85B, subtelny szmaragd');
  const [generatingCopy, setGeneratingCopy] = useState(false);
  const [publishingProduct, setPublishingProduct] = useState(false);
  const [showCorrector, setShowCorrector] = useState(true);
  const [draftName, setDraftName] = useState('');
  const [draftSku, setDraftSku] = useState('');
  const [draftCategory, setDraftCategory] = useState<ProductCategory>('koszulki');
  const [draftSubCategory, setDraftSubCategory] = useState('Odzież DilloMem · Druki mieszane');
  const [draftDrop, setDraftDrop] = useState('DILLOMEM STUDIO 2026');
  const [draftPrice, setDraftPrice] = useState('239');
  const [draftStock, setDraftStock] = useState('25');
  const [draftVariants, setDraftVariants] = useState('S, M, L, XL');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftMaterials, setDraftMaterials] = useState('100% ciężka bawełna organiczna 280 gsm · Druki mieszane (haft + sito)');
  const [draftTags, setDraftTags] = useState('dillomem, streetwear, druki_mieszane, limitowana');
  const [draftPatronage, setDraftPatronage] = useState('15');
  const [draftMemcoin, setDraftMemcoin] = useState('75');
  const [draftNfc, setDraftNfc] = useState(true);
  const [draftGallery, setDraftGallery] = useState<string[]>([]);

  const activeDeco = DECORATION_OPTIONS.find((d) => d.id === decorationMethod) || DECORATION_OPTIONS[2];
  const activeImageSrc = generatedUrl || sourceImageDataUrl;
  const isUnlimited = isAdmin || myAiDailyLimit >= 9999;
  const remainingToday = isUnlimited ? Infinity : Math.max(0, myAiDailyLimit - myAiDailyCount);
  const activePlanTier: AiPlanTier =
    mySubscription?.status === 'active' ? mySubscription.planTier : 'free';

  // Render live canvas preview for Community mode
  useEffect(() => {
    if (mode !== 'community' || !activeImageSrc || !previewCanvasRef.current) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || !previewCanvasRef.current) return;
      const canvas = previewCanvasRef.current;
      const target = 640;
      const scale = Math.min(1, target / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      const fontSize = Math.max(16, Math.round(w * 0.068 * fontScale));
      ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#090909';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
      const lineHeight = Math.round(fontSize * 1.12);
      const maxWidth = w * 0.92;

      if (topText.trim()) {
        ctx.textBaseline = 'top';
        drawWrappedMemeLine(ctx, topText.trim(), w / 2, Math.round(h * 0.04), maxWidth, lineHeight, false);
      }
      if (bottomText.trim()) {
        ctx.textBaseline = 'bottom';
        drawWrappedMemeLine(ctx, bottomText.trim(), w / 2, Math.round(h * 0.96), maxWidth, lineHeight, true);
      }
    };
    img.src = activeImageSrc;
    return () => {
      cancelled = true;
    };
  }, [activeImageSrc, bottomText, fontScale, mode, topText]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Obsługiwane formaty obrazu to PNG, JPG i WebP.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Plik jest zbyt duży (maksymalnie 6 MB przed kompresją).');
      return;
    }
    try {
      setErrorMsg('');
      const compressed = await compressFileToDataUrl(file, 1024);
      setSourceImageDataUrl(compressed);
      setGeneratedUrl('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Nie udało się wgrać grafiki.');
    }
  };

  const handleGenerate = async () => {
    if (!user) {
      setErrorMsg('Zaloguj się, aby wygenerować grafikę DilloMem.');
      return;
    }
    if (mode === 'admin' && !isAdmin) {
      setErrorMsg('Ten moduł jest dostępny wyłącznie dla administratora.');
      return;
    }
    if (!prompt.trim() && !sourceImageDataUrl && mode !== 'admin') {
      setErrorMsg('Wpisz opis grafiki lub wgraj obraz z pamięci urządzenia.');
      return;
    }
    if (mode === 'community' && !isUnlimited && myAiDailyCount >= myAiDailyLimit) {
      setErrorMsg(
        `Wykorzystałeś dzienny limit (${myAiDailyLimit}/${myAiDailyLimit}). Wybierz plan Premium, aby odblokować więcej generacji.`
      );
      return;
    }

    setErrorMsg('');
    setGenerating(true);
    try {
      const idToken = await user.getIdToken();
      if (mode === 'community') {
        await consumeAiDailyQuota();
      }

      const res = await fetch('/api/dillomem/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mode: mode === 'admin' ? 'apparel' : 'community',
          prompt: prompt.trim(),
          stylePreset,
          aspectRatio,
          sourceImageDataUrl: sourceImageDataUrl && sourceImageDataUrl.startsWith('data:image/') ? sourceImageDataUrl : undefined,
          apparelType: mode === 'admin' ? apparelType : undefined,
          decorationMethod: mode === 'admin' ? decorationMethod : undefined,
          brandTone: mode === 'admin' ? brandTone : undefined,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        imageUrl?: string;
        message?: string;
        engine?: string;
      };
      if (!res.ok || !data.ok || !data.imageUrl) {
        throw new Error(data.message || 'Nie udało się wygenerować obrazu AI.');
      }

      setGeneratedUrl(data.imageUrl);
      setShowCorrector(true);
      if (mode === 'community' && !galleryCaption.trim() && prompt.trim()) {
        setGalleryCaption(prompt.trim().slice(0, 200));
      }
      pushToast(
        mode === 'admin' ? 'Wygenerowano projekt odzieży DilloMem' : 'Grafika DilloMem gotowa',
        data.engine === 'studio_vector_fallback'
          ? 'Wygenerowano podgląd studyjny DCD Studio. Możesz edytować korektorem lub pociąć siatką 2×4 / 3×4.'
          : mode === 'admin'
          ? 'Możesz poprawić korektorem, pociąć na siatkę 2×4 / 3×4, edytować cenę/haft/sito i opublikować.'
          : 'Możesz pobrać JPG, pociąć siatką 2×4 / 3×4, dodać do galerii lub udostępnić.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd generowania DilloMem AI.';
      setErrorMsg(msg);
      pushToast('Błąd generatora DilloMem', msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadJpg = async () => {
    if (!activeImageSrc) return;
    try {
      const jpgUrl = await renderJpgDataUrl(activeImageSrc, topText, bottomText, fontScale, 900_000, 1200);
      const a = document.createElement('a');
      a.href = jpgUrl;
      a.download = `dillomem_${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      pushToast('Pobrano plik JPG', 'Grafika została zapisana na Twoim urządzeniu.', 'success');
    } catch (err) {
      pushToast(
        'Błąd pobierania JPG',
        err instanceof Error ? err.message : 'Nie udało się wyeksportować pliku.',
        'error'
      );
    }
  };

  const handlePublishToGallery = async () => {
    if (!activeImageSrc || !user) return;
    setPublishingGallery(true);
    try {
      const jpgDataUrl = await renderJpgDataUrl(activeImageSrc, topText, bottomText, fontScale, 420_000, 900);
      const caption =
        galleryCaption.trim() ||
        [topText.trim(), bottomText.trim()].filter(Boolean).join(' · ') ||
        prompt.trim() ||
        'Wygenerowano w DilloMem AI';
      await uploadUserPhoto({
        imageDataUrl: jpgDataUrl,
        caption: caption.slice(0, 280),
        allowComments: true,
        speciesTag: 'DilloMem AI',
      });
      onPublishedToGallery?.();
    } catch (err) {
      pushToast(
        'Błąd publikacji w galerii',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setPublishingGallery(false);
    }
  };

  const handleShareSocial = async (channel: 'native' | 'facebook' | 'x' | 'whatsapp' | 'copy') => {
    const shareText = (
      galleryCaption.trim() ||
      [topText.trim(), bottomText.trim()].filter(Boolean).join(' — ') ||
      prompt.trim() ||
      'Moja grafika z DilloMem AI · DilloCrocodillo'
    ).slice(0, 260);
    const shareUrl = window.location.origin;

    if (channel === 'copy') {
      try {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
        pushToast('Skopiowano opis i link', 'Gotowe do wklejenia w social media.', 'success');
      } catch {
        pushToast('Nie udało się skopiować', 'Zaznacz i skopiuj tekst ręcznie.', 'warning');
      }
      return;
    }

    if (channel === 'native' && activeImageSrc && typeof navigator.share === 'function') {
      try {
        const jpgUrl = await renderJpgDataUrl(activeImageSrc, topText, bottomText, fontScale, 900_000, 1200);
        const blob = await (await fetch(jpgUrl)).blob();
        const file = new File([blob], `dillomem_${Date.now()}.jpg`, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'DilloMem AI', text: shareText, files: [file] });
          return;
        }
        await navigator.share({ title: 'DilloMem AI', text: shareText, url: shareUrl });
        return;
      } catch {
        // User cancelled or fallback not needed
      }
    }

    const encodedUrl = encodeURIComponent(shareUrl);
    const encodedText = encodeURIComponent(shareText);
    const targets: Record<'facebook' | 'x' | 'whatsapp' | 'native', string> = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
      x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      whatsapp: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
      native: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
    };
    window.open(targets[channel], '_blank', 'noopener,noreferrer');
  };

  const handleRequestPlan = async (tier: AiPlanTier) => {
    setRequestingPlan(tier);
    try {
      await requestPremiumPlanUpgrade(tier);
    } catch (err) {
      pushToast(
        'Nie udało się wysłać wniosku',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setRequestingPlan(null);
    }
  };

  const handleGenerateProductCopy = async () => {
    if (!user || !isAdmin) return;
    setGeneratingCopy(true);
    setErrorMsg('');
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/dillomem/product-copy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          prompt: prompt.trim() || `${apparelType} z motywem krokodyla DilloMem`,
          apparelType,
          decorationMethod,
          pricePln: Number(draftPrice) || 249,
          imageUrl: generatedUrl && !generatedUrl.startsWith('data:') ? generatedUrl : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        copy?: {
          name?: string;
          sku?: string;
          category?: string;
          subCategory?: string;
          dropName?: string;
          pricePln?: number;
          variants?: string[];
          description?: string;
          materials?: string;
          tags?: string[];
          patronageSharePct?: number;
          memcoinBonusAmount?: number;
          includesPhygitalNfc?: boolean;
        };
      };
      if (!res.ok || !data.ok || !data.copy) {
        throw new Error(data.message || 'Nie udało się wygenerować opisu produktu.');
      }
      const c = data.copy;
      if (c.name) setDraftName(c.name);
      if (c.sku) setDraftSku(c.sku);
      if (c.category) setDraftCategory(mapToValidProductCategory(c.category, apparelType));
      if (c.subCategory) setDraftSubCategory(c.subCategory);
      if (c.dropName) setDraftDrop(c.dropName);
      if (typeof c.pricePln === 'number' && c.pricePln > 0) setDraftPrice(String(Math.round(c.pricePln)));
      if (Array.isArray(c.variants) && c.variants.length > 0) setDraftVariants(c.variants.join(', '));
      if (c.description) setDraftDescription(c.description);
      if (c.materials) setDraftMaterials(c.materials);
      if (Array.isArray(c.tags) && c.tags.length > 0) setDraftTags(c.tags.join(', '));
      if (typeof c.patronageSharePct === 'number') setDraftPatronage(String(Math.round(c.patronageSharePct)));
      if (typeof c.memcoinBonusAmount === 'number') setDraftMemcoin(String(Math.round(c.memcoinBonusAmount)));
      if (typeof c.includesPhygitalNfc === 'boolean') setDraftNfc(c.includesPhygitalNfc);

      pushToast('Auto-opis AI gotowy', 'Sprawdź szczegóły i opublikuj produkt w Marketplace.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd generowania auto-opisu AI.';
      setErrorMsg(msg);
      pushToast('Błąd auto-opisu AI', msg, 'error');
    } finally {
      setGeneratingCopy(false);
    }
  };

  const handlePublishMarketplace = async () => {
    if (!isAdmin) return;
    if (!activeImageSrc) {
      setErrorMsg('Najpierw wygeneruj projekt graficzny lub wgraj zdjęcie odzieży.');
      return;
    }
    if (!draftName.trim() || !draftDescription.trim()) {
      setErrorMsg('Uzupełnij nazwę oraz opis produktu (możesz użyć przycisku Auto-opis AI).');
      return;
    }
    setPublishingProduct(true);
    setErrorMsg('');
    try {
      const parsedPrice = Math.max(19, Math.round(Number(draftPrice) || 249));
      const parsedStock = Math.max(0, Math.round(Number(draftStock) || 0));
      const parsedPatronage = Math.max(0, Math.min(50, Math.round(Number(draftPatronage) || 15)));
      const parsedMemcoin = Math.max(0, Math.round(Number(draftMemcoin) || 50));
      const variants = draftVariants
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      const isSvgData = activeImageSrc.startsWith('data:image/svg+xml');
      const safeImageUrl =
        isSvgData
          ? activeImageSrc
          : generatedUrl && !generatedUrl.startsWith('data:')
          ? generatedUrl
          : await renderJpgDataUrl(activeImageSrc, '', '', 1, 380_000, 900);
      const safeCategory = mapToValidProductCategory(draftCategory, apparelType);
      const galleryList = [safeImageUrl, ...draftGallery.filter((g) => g !== safeImageUrl)].slice(0, 6);
      const newProduct: Omit<Product, 'createdAt' | 'updatedAt'> = {
        id: `dillomem-${Date.now()}`,
        sku: (draftSku.trim() || `DCD-DM-${String(Date.now()).slice(-4)}`).toUpperCase(),
        name: draftName.trim().slice(0, 140),
        category: safeCategory,
        subCategory: (draftSubCategory.trim() || `${apparelType} · ${activeDeco.short}`).slice(0, 80),
        genderAge: 'unisex',
        dropName: (draftDrop.trim() || 'DILLOMEM STUDIO 2026').slice(0, 80),
        pricePln: parsedPrice,
        stock: parsedStock,
        variants: variants.length > 0 ? variants.slice(0, 10) : ['S', 'M', 'L', 'XL'],
        description: draftDescription.trim().slice(0, 800),
        materials: (draftMaterials.trim() || `Bawełna organiczna 280 gsm · ${activeDeco.label}`).slice(0, 240),
        imageUrl: safeImageUrl,
        gallery: galleryList,
        seamSpec: `Technika zdobienia: ${activeDeco.label}`,
        patronageSharePct: parsedPatronage,
        memcoinBonusAmount: parsedMemcoin,
        includesPhygitalNfc: draftNfc,
        collection: 'DilloMem',
        featured: true,
        isActive: true,
      };
      await saveProduct(newProduct, true);
      pushToast(
        'Opublikowano w Marketplace',
        `Produkt „${newProduct.name}” jest już dostępny w sklepie DilloCrocodillo.`,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Błąd publikacji w Marketplace.';
      setErrorMsg(msg);
      pushToast('Błąd publikacji', msg, 'error');
    } finally {
      setPublishingProduct(false);
    }
  };

  if (mode === 'admin' && !isAdmin) {
    return (
      <div className="rounded-xl border border-[#DFB85B]/25 bg-[#15120C] p-6 text-center">
        <p className="text-sm font-medium text-[#DFB85B]">
          Dostęp ograniczony — projektowanie odzieży i publikacja w Marketplace DilloMem są dostępne wyłącznie dla administratora.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#DFB85B]/20 bg-[#15120C] p-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#DFB85B]">
            {mode === 'admin' ? <Shirt className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            <h3 className="text-lg font-semibold tracking-tight text-[#F5EFE0]">
              {mode === 'admin'
                ? 'DilloMem Studio · Projekty odzieży → Marketplace'
                : 'Generator AI DilloMem · Memy, Grafiki i Zdjęcia JPG'}
            </h3>
          </div>
          <p className="text-sm text-[#C8BEA3]">
            {mode === 'admin'
              ? 'Twórz wizualizacje odzieży z opisu lub referencji graficznej, wygeneruj auto-opis AI i publikuj gotowy produkt prosto do Marketplace.'
              : 'Generuj grafiki z opisu lub wgraj własne zdjęcie z pamięci urządzenia, dodaj napisy memowe i publikuj w swojej galerii znajomych lub social media.'}
          </p>
        </div>

        {mode === 'community' && (
          <div className="shrink-0 rounded-lg border border-[#DFB85B]/25 bg-[#0B0A07] px-4 py-2.5 text-right">
            <div className="text-[11px] uppercase tracking-wider text-[#B6A989]">Dzienny limit AI</div>
            <div className="text-base font-semibold text-[#DFB85B]">
              {isUnlimited ? 'Bez limitu' : `${myAiDailyCount} / ${myAiDailyLimit}`}
            </div>
            {!isUnlimited && (
              <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-[#241F16]">
                <div
                  className="h-full bg-[#DFB85B] transition-all"
                  style={{ width: `${Math.min(100, (myAiDailyCount / Math.max(1, myAiDailyLimit)) * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Controls */}
        <div className="space-y-4 rounded-xl border border-[#DFB85B]/20 bg-[#15120C] p-5 lg:col-span-5">
          {mode === 'admin' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8BEA3]">
                  Rodzaj produktu / odzieży
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {APPAREL_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setApparelType(opt.label);
                        setDraftCategory(opt.category);
                        setDraftSubCategory(`${opt.label} · ${activeDeco.short}`);
                        setDraftPrice(String(opt.basePrice + activeDeco.defaultPriceDelta));
                      }}
                      className={`whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                        apparelType === opt.label
                          ? 'border-[#DFB85B] bg-[#DFB85B]/15 text-[#F5EFE0]'
                          : 'border-[#2E271B] bg-[#0B0A07] text-[#B6A989] hover:border-[#DFB85B]/45'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8BEA3]">
                  Technika zdobienia (hafty / sito / mieszane)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {DECORATION_OPTIONS.map((deco) => (
                    <button
                      key={deco.id}
                      type="button"
                      onClick={() => {
                        setDecorationMethod(deco.id);
                        const base = APPAREL_OPTIONS.find((o) => o.label === apparelType)?.basePrice ?? 199;
                        setDraftPrice(String(base + deco.defaultPriceDelta));
                        setDraftSubCategory(`${apparelType} · ${deco.short}`);
                        setDraftMaterials(`100% bawełna organiczna 280 gsm · ${deco.label}`);
                      }}
                      className={`text-left rounded-lg border px-2.5 py-2 text-[11px] font-medium transition cursor-pointer ${
                        decorationMethod === deco.id
                          ? 'border-[#10B981] bg-[#102016] text-[#10B981]'
                          : 'border-[#2E271B] bg-[#0B0A07] text-[#B6A989] hover:border-[#DFB85B]/45'
                      }`}
                    >
                      {deco.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#C8BEA3]">
                    Cena projektu (PLN)
                  </label>
                  <input
                    type="number"
                    min={19}
                    max={50000}
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(e.target.value)}
                    className="w-full rounded-lg border border-[#DFB85B]/40 bg-[#0B0A07] px-3 py-2 text-sm font-mono font-semibold text-[#DFB85B] focus:border-[#DFB85B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#C8BEA3]">
                    Proporcje
                  </label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['1:1', '4:3', '3:4', '16:9'] as RatioOption[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setAspectRatio(r)}
                        className={`rounded-lg border px-1 py-2 text-[11px] font-medium transition cursor-pointer ${
                          aspectRatio === r
                            ? 'border-[#DFB85B] bg-[#DFB85B]/15 text-[#F5EFE0]'
                            : 'border-[#2E271B] bg-[#0B0A07] text-[#B6A989]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8BEA3]">
                  Paleta i charakter wykończenia
                </label>
                <input
                  type="text"
                  value={brandTone}
                  onChange={(e) => setBrandTone(e.target.value)}
                  className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                />
              </div>
            </div>
          )}

          {mode === 'community' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8BEA3]">
                  Styl
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'meme', label: 'Mem' },
                      { id: 'graphic', label: 'Grafika' },
                      { id: 'photo', label: 'Foto' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStylePreset(opt.id)}
                      className={`whitespace-nowrap rounded-lg border px-2 py-2 text-xs font-medium transition cursor-pointer ${
                        stylePreset === opt.id
                          ? 'border-[#DFB85B] bg-[#DFB85B]/15 text-[#F5EFE0]'
                          : 'border-[#2E271B] bg-[#0B0A07] text-[#B6A989] hover:border-[#DFB85B]/45'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8BEA3]">
                  Proporcje
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['1:1', '4:3', '3:4', '16:9'] as RatioOption[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspectRatio(r)}
                      className={`whitespace-nowrap rounded-lg border px-1.5 py-2 text-xs font-medium transition cursor-pointer ${
                        aspectRatio === r
                          ? 'border-[#DFB85B] bg-[#DFB85B]/15 text-[#F5EFE0]'
                          : 'border-[#2E271B] bg-[#0B0A07] text-[#B6A989] hover:border-[#DFB85B]/45'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Quick Starter Base Graphics */}
          <div className="space-y-1.5">
            <span className="block text-[11px] uppercase tracking-wider text-[#B6A989]">
              Szybka baza krokodyla (test podglądu i cięcia 2×4 / 3×4)
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_BASE_GRAPHICS.map((g) => (
                <button
                  key={g.url}
                  type="button"
                  onClick={() => {
                    setSourceImageDataUrl(g.url);
                    setGeneratedUrl('');
                    setErrorMsg('');
                  }}
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] p-1 hover:border-[#DFB85B] transition cursor-pointer"
                  title={g.label}
                >
                  <img src={g.url} alt={g.label} className="w-full h-11 object-cover rounded" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#C8BEA3]">
              {mode === 'admin' ? 'Opis projektu nadruku / kroju' : 'Opis polecenia (prompt)'}
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === 'admin'
                  ? 'np. Czarna bluza oversize z minimalistycznym złotym haftem krokodyla na piersi i geometryczną grafiką na plecach...'
                  : 'np. Krokodyl w okularach przeciwsłonecznych pije espresso w centrum miasta o zachodzie słońca...'
              }
              className="w-full resize-none rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2.5 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
            />
          </div>

          {/* Upload reference graphic */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleUploadFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2.5 text-xs font-medium text-[#E6DCC3] transition hover:border-[#DFB85B]/60"
            >
              <Upload className="h-4 w-4 text-[#DFB85B]" />
              {sourceImageDataUrl ? 'Zmień wgraną grafikę' : 'Wgraj grafikę z pamięci'}
            </button>
            {sourceImageDataUrl && (
              <button
                type="button"
                onClick={() => setSourceImageDataUrl('')}
                className="rounded-lg border border-[#2E271B] bg-[#0B0A07] p-2.5 text-[#C8BEA3] transition hover:border-red-400/50 hover:text-red-300"
                title="Usuń wgraną grafikę"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-500/35 bg-red-950/35 px-3 py-2 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || (mode === 'community' && !isUnlimited && remainingToday === 0)}
            className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DFB85B] px-4 py-3 text-sm font-semibold text-[#0B0A07] transition hover:bg-[#E7C675] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generowanie obrazu AI...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                {mode === 'admin' ? 'Wygeneruj projekt odzieży DilloMem' : 'Wygeneruj grafikę AI (DilloMem)'}
              </>
            )}
          </button>

          {/* Community Meme Caption Controls */}
          {mode === 'community' && (
            <div className="space-y-3 border-t border-[#2E271B] pt-4">
              <div className="text-xs font-medium uppercase tracking-wider text-[#DFB85B]">
                Edytor napisów memowych (JPG)
              </div>
              <input
                type="text"
                value={topText}
                onChange={(e) => setTopText(e.target.value)}
                placeholder="Górny napis mema (opcjonalnie)"
                className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
              />
              <input
                type="text"
                value={bottomText}
                onChange={(e) => setBottomText(e.target.value)}
                placeholder="Dolny napis mema (opcjonalnie)"
                className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
              />
              <div className="flex items-center gap-3">
                <span className="whitespace-nowrap text-xs text-[#B6A989]">Rozmiar tekstu</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.1}
                  value={fontScale}
                  onChange={(e) => setFontScale(Number(e.target.value))}
                  className="flex-1 accent-[#DFB85B]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: Preview & Publish */}
        <div className="space-y-4 rounded-xl border border-[#DFB85B]/20 bg-[#15120C] p-5 lg:col-span-7">
          <div className="relative flex min-h-[320px] items-center justify-center overflow-hidden rounded-lg border border-[#2E271B] bg-[#0B0A07] p-3">
            {mode === 'admin' && (
              <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <span className="rounded-md border border-[#DFB85B]/50 bg-black/80 px-2.5 py-1 font-mono text-[10px] text-[#DFB85B]">
                  {apparelType} · {activeDeco.short}
                </span>
                <span className="rounded-md border border-[#10B981]/50 bg-black/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#10B981]">
                  {draftPrice || '0'} PLN {draftNfc ? '· NFC/DPP' : ''}
                </span>
              </div>
            )}
            {activeImageSrc ? (
              mode === 'community' ? (
                <canvas
                  ref={previewCanvasRef}
                  className="max-h-[420px] max-w-full rounded-md object-contain"
                />
              ) : (
                <img
                  src={activeImageSrc}
                  alt={`Podgląd projektu: ${apparelType}`}
                  className="max-h-[420px] max-w-full rounded-md object-contain"
                />
              )
            ) : (
              <div className="space-y-2 text-center text-[#7D7259]">
                <ImagePlus className="mx-auto h-10 w-10 text-[#DFB85B]/45" />
                <p className="text-sm">
                  {mode === 'admin'
                    ? 'Wygeneruj projekt odzieży, wgraj grafikę lub wybierz szybką bazę po lewej.'
                    : 'Tutaj pojawi się Twoja grafika / mem gotowy do pobrania JPG, korekty lub cięcia 2×4 / 3×4.'}
                </p>
              </div>
            )}
          </div>

          {activeImageSrc && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowCorrector((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    showCorrector
                      ? 'border-[#DFB85B] bg-[#DFB85B]/15 text-[#DFB85B]'
                      : 'border-[#332C1D] bg-[#0B0A07] text-[#D6CAA8] hover:border-[#DFB85B]'
                  }`}
                >
                  <Scissors className="h-3.5 w-3.5" />
                  {showCorrector ? 'Ukryj korektor i siatkę 2×4 / 3×4' : 'Otwórz korektor i siatkę 2×4 / 3×4'}
                </button>
                {mode === 'admin' && draftGallery.length > 0 && (
                  <span className="font-mono text-[11px] text-[#10B981]">
                    +{draftGallery.length} kafelków dodanych do galerii produktu
                  </span>
                )}
              </div>

              {showCorrector && (
                <ImageCorrectorGridSlicer
                  imageSrc={activeImageSrc}
                  mode={mode}
                  onApplyCorrectedImage={(dataUrl) => {
                    setGeneratedUrl(dataUrl);
                    pushToast('Zaktualizowano projekt', 'Zmieniony obraz został ustawiony jako podgląd główny.', 'success');
                  }}
                  onAddTilesToGallery={
                    mode === 'admin'
                      ? (tileUrls) => {
                          setDraftGallery((prev) => [...tileUrls.slice(0, 5), ...prev].slice(0, 5));
                          pushToast(
                            'Dodano do galerii produktu',
                            `Dołączono kafelki (${Math.min(5, tileUrls.length)} szt.) do publikowanego produktu.`,
                            'success'
                          );
                        }
                      : undefined
                  }
                  onPublishTileToCommunity={
                    mode === 'community' && user
                      ? (tileUrl, label) => {
                          void uploadUserPhoto({
                            imageDataUrl: tileUrl,
                            caption: `${galleryCaption.trim() || prompt.trim() || 'Kafelek DilloMem'} · ${label}`.slice(0, 280),
                            allowComments: true,
                            speciesTag: 'DilloMem Siatka',
                          }).then(() => {
                            onPublishedToGallery?.();
                          });
                        }
                      : undefined
                  }
                />
              )}
            </div>
          )}

          {mode === 'community' && activeImageSrc && (
            <div className="space-y-3">
              <input
                type="text"
                value={galleryCaption}
                onChange={(e) => setGalleryCaption(e.target.value)}
                placeholder="Podpis do Twojej galerii znajomych lub social media..."
                className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleDownloadJpg}
                  className="flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#DFB85B]/50 bg-[#0B0A07] px-4 py-2.5 text-sm font-medium text-[#DFB85B] transition hover:bg-[#DFB85B]/10"
                >
                  <Download className="h-4 w-4" />
                  Pobierz jako JPG
                </button>
                <button
                  type="button"
                  onClick={handlePublishToGallery}
                  disabled={publishingGallery}
                  className="flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DFB85B] px-4 py-2.5 text-sm font-semibold text-[#0B0A07] transition hover:bg-[#E7C675] disabled:opacity-50"
                >
                  {publishingGallery ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  Opublikuj w mojej galerii
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="flex items-center gap-1.5 text-xs text-[#B6A989]">
                  <Share2 className="h-3.5 w-3.5 text-[#DFB85B]" />
                  Udostępnij:
                </span>
                <button
                  type="button"
                  onClick={() => handleShareSocial('native')}
                  className="whitespace-nowrap rounded-md border border-[#2E271B] bg-[#0B0A07] px-2.5 py-1.5 text-xs text-[#E6DCC3] hover:border-[#DFB85B]/50"
                >
                  Systemowe
                </button>
                <button
                  type="button"
                  onClick={() => handleShareSocial('facebook')}
                  className="whitespace-nowrap rounded-md border border-[#2E271B] bg-[#0B0A07] px-2.5 py-1.5 text-xs text-[#E6DCC3] hover:border-[#DFB85B]/50"
                >
                  Facebook
                </button>
                <button
                  type="button"
                  onClick={() => handleShareSocial('x')}
                  className="whitespace-nowrap rounded-md border border-[#2E271B] bg-[#0B0A07] px-2.5 py-1.5 text-xs text-[#E6DCC3] hover:border-[#DFB85B]/50"
                >
                  X
                </button>
                <button
                  type="button"
                  onClick={() => handleShareSocial('whatsapp')}
                  className="whitespace-nowrap rounded-md border border-[#2E271B] bg-[#0B0A07] px-2.5 py-1.5 text-xs text-[#E6DCC3] hover:border-[#DFB85B]/50"
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => handleShareSocial('copy')}
                  className="flex items-center gap-1 whitespace-nowrap rounded-md border border-[#2E271B] bg-[#0B0A07] px-2.5 py-1.5 text-xs text-[#E6DCC3] hover:border-[#DFB85B]/50"
                >
                  {copiedShare ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedShare ? 'Skopiowano' : 'Kopiuj link'}
                </button>
              </div>
            </div>
          )}

          {/* Admin Auto-Description & Marketplace Publish Form */}
          {mode === 'admin' && (
            <div className="space-y-3 border-t border-[#2E271B] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-medium uppercase tracking-wider text-[#DFB85B]">
                  Karta produktu · Marketplace
                </div>
                <button
                  type="button"
                  onClick={handleGenerateProductCopy}
                  disabled={generatingCopy}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFB85B]/60 bg-[#0B0A07] px-3 py-1.5 text-xs font-semibold text-[#DFB85B] transition hover:bg-[#DFB85B]/10 disabled:opacity-50"
                >
                  {generatingCopy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  Auto-opis AI
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Nazwa produktu"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
                />
                <input
                  type="text"
                  value={draftSku}
                  onChange={(e) => setDraftSku(e.target.value)}
                  placeholder="SKU (np. DCD-DM-1001)"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
                />
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as ProductCategory)}
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                >
                  <option value="koszulki">Koszulki</option>
                  <option value="bluzy">Bluzy</option>
                  <option value="kurtki">Kurtki</option>
                  <option value="spodnie">Spodnie</option>
                  <option value="czapki">Czapki</option>
                  <option value="streetwear">Streetwear</option>
                  <option value="akcesoria">Akcesoria</option>
                  <option value="upominki">Upominki</option>
                </select>
                <input
                  type="text"
                  value={draftDrop}
                  onChange={(e) => setDraftDrop(e.target.value)}
                  placeholder="Kolekcja / Drop"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                />
                <input
                  type="number"
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  placeholder="Cena PLN"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                />
                <input
                  type="number"
                  value={draftStock}
                  onChange={(e) => setDraftStock(e.target.value)}
                  placeholder="Stan magazynowy"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                />
                <input
                  type="text"
                  value={draftVariants}
                  onChange={(e) => setDraftVariants(e.target.value)}
                  placeholder="Warianty (np. S, M, L, XL)"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                />
                <input
                  type="text"
                  value={draftMaterials}
                  onChange={(e) => setDraftMaterials(e.target.value)}
                  placeholder="Materiały / gramatura"
                  className="rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                />
              </div>

              <textarea
                rows={3}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Opis produktu do Marketplace (wygeneruj przyciskiem Auto-opis AI lub wpisz ręcznie)..."
                className="w-full resize-none rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-sm text-[#F5EFE0] placeholder:text-[#6F6550] focus:border-[#DFB85B] focus:outline-none"
              />

              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="space-y-1 text-xs text-[#B6A989]">
                  <span>Patronat (%)</span>
                  <input
                    type="number"
                    value={draftPatronage}
                    onChange={(e) => setDraftPatronage(e.target.value)}
                    className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-1.5 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 text-xs text-[#B6A989]">
                  <span>Bonus MEMCOIN</span>
                  <input
                    type="number"
                    value={draftMemcoin}
                    onChange={(e) => setDraftMemcoin(e.target.value)}
                    className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-1.5 text-sm text-[#F5EFE0] focus:border-[#DFB85B] focus:outline-none"
                  />
                </label>
                <label className="flex items-end gap-2 pb-2 text-xs text-[#E6DCC3]">
                  <input
                    type="checkbox"
                    checked={draftNfc}
                    onChange={(e) => setDraftNfc(e.target.checked)}
                    className="h-4 w-4 accent-[#DFB85B]"
                  />
                  Chip Phygital NFC
                </label>
              </div>

              <input
                type="text"
                value={draftTags}
                onChange={(e) => setDraftTags(e.target.value)}
                placeholder="Tagi (rozdzielone przecinkiem)"
                className="w-full rounded-lg border border-[#2E271B] bg-[#0B0A07] px-3 py-2 text-xs text-[#C8BEA3] focus:border-[#DFB85B] focus:outline-none"
              />

              <button
                type="button"
                onClick={handlePublishMarketplace}
                disabled={publishingProduct || !activeImageSrc}
                className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DFB85B] px-4 py-3 text-sm font-semibold text-[#0B0A07] transition hover:bg-[#E7C675] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {publishingProduct ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingBag className="h-4 w-4" />
                )}
                Opublikuj produkt w Marketplace
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Community Premium Plans */}
      {mode === 'community' && (
        <div className="rounded-xl border border-[#DFB85B]/20 bg-[#15120C] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-[#DFB85B]" />
              <h4 className="text-base font-semibold text-[#F5EFE0]">Plany Premium · Generator DilloMem</h4>
            </div>
            <span className="text-xs text-[#B6A989]">
              Aktywacja płatnych planów następuje po zatwierdzeniu wniosku przez administratora DilloCrocodillo.
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {AI_PLANS.map((cfg) => {
              const tier = cfg.tier;
              const isCurrent = isAdmin ? tier === 'pro' : activePlanTier === tier;
              const isPending =
                !isAdmin &&
                mySubscription?.status === 'pending_upgrade' &&
                mySubscription?.requestedTier === tier;

              return (
                <div
                  key={tier}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    isCurrent
                      ? 'border-[#DFB85B] bg-[#DFB85B]/10'
                      : 'border-[#2E271B] bg-[#0B0A07]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#F5EFE0]">{cfg.name}</span>
                      {isCurrent && (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#DFB85B]">
                          Aktywny
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-bold text-[#DFB85B]">
                      {cfg.pricePln === 0 ? '0 zł' : `${cfg.pricePln} zł`}
                      {cfg.pricePln > 0 && (
                        <span className="text-xs font-normal text-[#B6A989]"> / mies.</span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#E6DCC3]">{cfg.limitLabel}</p>
                    <ul className="space-y-1 pt-1 text-xs text-[#C8BEA3]">
                      {cfg.perks.map((perk) => (
                        <li key={perk}>• {perk}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4">
                    {isCurrent ? (
                      <div className="rounded-lg border border-[#DFB85B]/40 py-2 text-center text-xs font-medium text-[#DFB85B]">
                        {isAdmin && tier === 'pro' ? 'Admin · Bez limitu' : 'Twój obecny plan'}
                      </div>
                    ) : tier === 'free' ? (
                      <div className="rounded-lg border border-[#2E271B] py-2 text-center text-xs text-[#7D7259]">
                        Pakiet bazowy
                      </div>
                    ) : isPending ? (
                      <div className="rounded-lg border border-amber-400/40 bg-amber-950/25 py-2 text-center text-xs font-medium text-amber-200">
                        Oczekuje na aktywację admina
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRequestPlan(tier)}
                        disabled={requestingPlan !== null}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#DFB85B] py-2 text-xs font-semibold text-[#0B0A07] transition hover:bg-[#E7C675] disabled:opacity-50"
                      >
                        {requestingPlan === tier ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Crown className="h-3.5 w-3.5" />
                        )}
                        Zamów plan {cfg.name}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

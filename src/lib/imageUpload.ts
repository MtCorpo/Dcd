/**
 * Client-side image resize & JPEG compression helper so uploaded avatars and
 * gallery photos fit cleanly within Firestore document byte budgets.
 */

export async function compressImageFileToDataUrl(
  file: File,
  options: { maxDimension?: number; quality?: number; maxChars?: number } = {}
): Promise<string> {
  const { maxDimension = 960, quality = 0.8, maxChars = 420000 } = options;

  if (!file.type.startsWith('image/')) {
    throw new Error('Wybrany plik nie jest obrazem (obsługiwane: JPG, PNG, WebP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku obrazu.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Nie udało się zdekodować wybranego obrazu.'));
    el.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Brak wsparcia Canvas do kompresji zdjęcia.');
  }

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;
  if (targetW > maxDimension || targetH > maxDimension) {
    const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
    targetW = Math.max(1, Math.round(targetW * ratio));
    targetH = Math.max(1, Math.round(targetH * ratio));
  }

  let currentQuality = quality;
  let result = '';

  for (let attempt = 0; attempt < 5; attempt++) {
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    result = canvas.toDataURL('image/jpeg', currentQuality);
    if (result.length <= maxChars) {
      return result;
    }

    targetW = Math.max(180, Math.round(targetW * 0.78));
    targetH = Math.max(180, Math.round(targetH * 0.78));
    currentQuality = Math.max(0.45, currentQuality - 0.1);
  }

  if (result.length > maxChars) {
    throw new Error('Obraz jest zbyt duży nawet po kompresji. Wybierz mniejszy plik.');
  }

  return result;
}

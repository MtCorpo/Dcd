export interface UploadedGraphicResult {
  dataUrl: string;
  serverUrl: string;
  fileName: string;
}

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Nie udało się odczytać pliku graficznego.'));
      }
    };
    reader.onerror = () => reject(new Error('Błąd odczytu pliku z dysku.'));
    reader.readAsDataURL(file);
  });

const optimizeRasterDataUrlIfNeeded = async (dataUrl: string, fileType: string): Promise<string> => {
  if (fileType === 'image/svg+xml' || dataUrl.length < 2_200_000) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1440;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight, 1));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const targetMime = fileType === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve(canvas.toDataURL(targetMime, 0.88));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

export const uploadLocalGraphicToServer = async (
  file: File,
  sliceName = 'upload'
): Promise<UploadedGraphicResult> => {
  const rawDataUrl = await readFileAsDataUrl(file);
  const preparedDataUrl = await optimizeRasterDataUrlIfNeeded(rawDataUrl, file.type);

  try {
    const res = await fetch('/api/ai/save-slice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: preparedDataUrl,
        sliceName,
      }),
    });
    const json = (await res.json()) as { ok: boolean; imageUrl?: string; message?: string };
    if (res.ok && json.ok && json.imageUrl) {
      return {
        dataUrl: preparedDataUrl,
        serverUrl: json.imageUrl,
        fileName: file.name,
      };
    }
  } catch {
    // Fallback below returns dataUrl when server save is unavailable
  }

  return {
    dataUrl: preparedDataUrl,
    serverUrl: preparedDataUrl,
    fileName: file.name,
  };
};

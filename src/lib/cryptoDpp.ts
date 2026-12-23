import type { PhygitalCard } from '../types';

export function normalizeNfcUid(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

export async function computeDppHash(params: {
  nfcUid: string;
  serialNumber: string;
  productSku: string;
  dropName: string;
}): Promise<string> {
  const canonical = `MTC-GRUPA|DILLOCROCODILLO|${normalizeNfcUid(params.nfcUid)}|${params.serialNumber.trim()}|${params.productSku.trim()}|${params.dropName.trim()}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(canonical);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256:${hex}`;
  }
  const res = await fetch('/api/phygital/sign-dpp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (res.ok) {
    const data = (await res.json()) as { dppHash: string };
    return data.dppHash;
  }
  throw new Error('Nie udało się wygenerować podpisu SHA-256 DPP.');
}

export function downloadDppCertificate(card: PhygitalCard): void {
  const payload = {
    standard: 'EU-DPP / DilloCrocodillo Phygital Passport v1',
    issuer: 'MTC Grupa · Projekt DilloCrocodillo',
    verifiedAt: new Date().toISOString(),
    card: {
      nfcUid: card.nfcUid,
      serialNumber: card.serialNumber,
      title: card.title,
      edition: card.edition,
      dropName: card.dropName,
      productName: card.productName,
      productSku: card.productSku,
      status: card.status,
      dppHash: card.dppHash,
      materialSpec: card.materialSpec,
      originBatch: card.originBatch,
      linkedReptileCode: card.linkedReptileCode,
      linkedReptileName: card.linkedReptileName,
      ownerName: card.ownerName || 'Nieaktywowany',
      claimedAt: card.claimedAt || null,
      transferCount: card.transferCount,
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `DPP-${card.nfcUid}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

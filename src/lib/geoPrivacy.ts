import type { MapSettings, Reptile } from '../types';

export interface ResolvedReptileLocation {
  displayLat: number;
  displayLng: number;
  isBlurred: boolean;
  blurRadiusMeters: number;
  blurRadiusKm: number;
  effectiveDelayHours: number;
  coordLabel: string;
  exactCoordLabel: string;
}

/**
 * Deterministic hash in [0, 1) from a string seed so blurred pins remain stable
 * across re-renders without ever exposing the raw coordinate center.
 */
function deterministicUnit(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

function formatAxis(value: number, pos: string, neg: string, decimals: number): string {
  const dir = value >= 0 ? pos : neg;
  return `${Math.abs(value).toFixed(decimals)}° ${dir}`;
}

/**
 * Applies admin-controlled coordinate abstraction (blurring / fuzzing) to sensitive
 * or in-situ reptile coordinates. The displaced pin stays safely inside the rendered
 * protection zone circle of radius `blurRadiusKm`.
 */
export function resolveReptileLocation(
  reptile: Reptile,
  settings: MapSettings,
  adminShowExact: boolean
): ResolvedReptileLocation {
  const shouldProtect = reptile.isSensitive || reptile.habitatType === 'in-situ';
  const isBlurred = settings.blurEnabled && shouldProtect && !adminShowExact;
  const radiusKm = Math.max(1, Math.min(150, settings.blurRadiusKm));
  const effectiveDelayHours =
    reptile.habitatType === 'in-situ'
      ? Math.max(reptile.delayHours, settings.inSituDelayHours)
      : reptile.delayHours;

  const exactCoordLabel = `${formatAxis(reptile.lat, 'N', 'S', 4)}, ${formatAxis(reptile.lng, 'E', 'W', 4)}`;

  if (!isBlurred) {
    return {
      displayLat: reptile.lat,
      displayLng: reptile.lng,
      isBlurred: false,
      blurRadiusMeters: 0,
      blurRadiusKm: 0,
      effectiveDelayHours,
      coordLabel: exactCoordLabel,
      exactCoordLabel,
    };
  }

  // Deterministic displacement between 30% and 68% of the protection radius so the
  // true coordinate lies inside the circle but NEVER at its geometric center.
  const angle = deterministicUnit(`${reptile.code}:${reptile.microchipId}:angle`) * Math.PI * 2;
  const distFactor = 0.3 + deterministicUnit(`${reptile.code}:${reptile.microchipId}:dist`) * 0.38;
  const offsetKm = radiusKm * distFactor;

  const dLat = (offsetKm * Math.cos(angle)) / 111.32;
  const cosLat = Math.max(0.2, Math.cos((reptile.lat * Math.PI) / 180));
  const dLng = (offsetKm * Math.sin(angle)) / (111.32 * cosLat);

  const displayLat = Math.max(-85, Math.min(85, reptile.lat + dLat));
  const displayLng = ((reptile.lng + dLng + 540) % 360) - 180;

  const maskedLabel = settings.maskExactCoordsForClients
    ? `~${formatAxis(displayLat, 'N', 'S', 1)}, ${formatAxis(displayLng, 'E', 'W', 1)} · Strefa ±${radiusKm} km`
    : `${formatAxis(displayLat, 'N', 'S', 2)}, ${formatAxis(displayLng, 'E', 'W', 2)} · Strefa ±${radiusKm} km`;

  return {
    displayLat,
    displayLng,
    isBlurred: true,
    blurRadiusMeters: radiusKm * 1000,
    blurRadiusKm: radiusKm,
    effectiveDelayHours,
    coordLabel: maskedLabel,
    exactCoordLabel,
  };
}

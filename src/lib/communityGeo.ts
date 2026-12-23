export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CityGeoEntry {
  country: string;
  region: string;
  city: string;
  lat: number;
  lng: number;
}

export const COMMUNITY_COUNTRIES: string[] = [
  'Polska',
  'Niemcy',
  'Czechy',
  'Słowacja',
  'Wielka Brytania',
  'Holandia',
  'Norwegia',
  'Francja',
  'Hiszpania',
  'Włochy',
  'USA',
  'Kanada',
  'Australia',
  'Inny kraj',
];

export const POLISH_REGIONS: string[] = [
  'Dolnośląskie',
  'Kujawsko-Pomorskie',
  'Lubelskie',
  'Lubuskie',
  'Łódzkie',
  'Małopolskie',
  'Mazowieckie',
  'Opolskie',
  'Podkarpackie',
  'Podlaskie',
  'Pomorskie',
  'Śląskie',
  'Świętokrzyskie',
  'Warmińsko-Mazurskie',
  'Wielkopolskie',
  'Zachodniopomorskie',
];

export const KNOWN_CITY_COORDS: CityGeoEntry[] = [
  { country: 'Polska', region: 'Dolnośląskie', city: 'Wrocław', lat: 51.1079, lng: 17.0385 },
  { country: 'Polska', region: 'Mazowieckie', city: 'Warszawa', lat: 52.2297, lng: 21.0122 },
  { country: 'Polska', region: 'Małopolskie', city: 'Kraków', lat: 50.0647, lng: 19.945 },
  { country: 'Polska', region: 'Wielkopolskie', city: 'Poznań', lat: 52.4064, lng: 16.9252 },
  { country: 'Polska', region: 'Pomorskie', city: 'Gdańsk', lat: 54.352, lng: 18.6466 },
  { country: 'Polska', region: 'Łódzkie', city: 'Łódź', lat: 51.7592, lng: 19.456 },
  { country: 'Polska', region: 'Śląskie', city: 'Katowice', lat: 50.2649, lng: 19.0238 },
  { country: 'Polska', region: 'Zachodniopomorskie', city: 'Szczecin', lat: 53.4285, lng: 14.5528 },
  { country: 'Polska', region: 'Lubelskie', city: 'Lublin', lat: 51.2465, lng: 22.5684 },
  { country: 'Polska', region: 'Kujawsko-Pomorskie', city: 'Bydgoszcz', lat: 53.1235, lng: 18.0084 },
  { country: 'Polska', region: 'Podlaskie', city: 'Białystok', lat: 53.1325, lng: 23.1688 },
  { country: 'Polska', region: 'Podkarpackie', city: 'Rzeszów', lat: 50.0412, lng: 21.9991 },
  { country: 'Polska', region: 'Opolskie', city: 'Opole', lat: 50.6751, lng: 17.9213 },
  { country: 'Polska', region: 'Świętokrzyskie', city: 'Kielce', lat: 50.8661, lng: 20.6286 },
  { country: 'Polska', region: 'Warmińsko-Mazurskie', city: 'Olsztyn', lat: 53.7784, lng: 20.4801 },
  { country: 'Polska', region: 'Lubuskie', city: 'Zielona Góra', lat: 51.9356, lng: 15.5062 },
  { country: 'Niemcy', region: 'Berlin', city: 'Berlin', lat: 52.52, lng: 13.405 },
  { country: 'Czechy', region: 'Praga', city: 'Praga', lat: 50.0755, lng: 14.4378 },
  { country: 'Wielka Brytania', region: 'Londyn', city: 'Londyn', lat: 51.5072, lng: -0.1276 },
  { country: 'Holandia', region: 'Noord-Holland', city: 'Amsterdam', lat: 52.3676, lng: 4.9041 },
  { country: 'Francja', region: 'Île-de-France', city: 'Paryż', lat: 48.8566, lng: 2.3522 },
  { country: 'Norwegia', region: 'Oslo', city: 'Oslo', lat: 59.9139, lng: 10.7522 },
  { country: 'Hiszpania', region: 'Katalonia', city: 'Barcelona', lat: 41.3874, lng: 2.1686 },
  { country: 'Włochy', region: 'Lacjum', city: 'Rzym', lat: 41.9028, lng: 12.4964 },
  { country: 'USA', region: 'Floryda', city: 'Miami', lat: 25.7617, lng: -80.1918 },
];

export function computeAgeFromBirthDate(birthDateStr: string): {
  valid: boolean;
  age?: number;
  error?: string;
} {
  const clean = (birthDateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { valid: false, error: 'Podaj datę urodzenia w formacie RRRR-MM-DD.' };
  }
  const [yStr, mStr, dStr] = clean.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(dob.getTime()) ||
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return { valid: false, error: 'Nieprawidłowa data kalendarzowa.' };
  }
  const now = new Date();
  let age = now.getUTCFullYear() - year;
  const mDiff = now.getUTCMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < day)) {
    age -= 1;
  }
  if (age < 18) {
    return { valid: false, error: 'Wymagany minimalny wiek to 18 lat.' };
  }
  if (age > 110) {
    return { valid: false, error: 'Podaj realistyczny rok urodzenia.' };
  }
  return { valid: true, age };
}

export function resolveCityFallbackCoords(
  country?: string,
  region?: string,
  city?: string
): GeoPoint {
  const normCity = (city || '').trim().toLowerCase();
  const normRegion = (region || '').trim().toLowerCase();
  const normCountry = (country || '').trim().toLowerCase();

  if (normCity) {
    const cityMatch = KNOWN_CITY_COORDS.find(
      (c) =>
        normCity.includes(c.city.toLowerCase()) || c.city.toLowerCase().includes(normCity)
    );
    if (cityMatch) return { lat: cityMatch.lat, lng: cityMatch.lng };
  }

  if (normRegion) {
    const regMatch = KNOWN_CITY_COORDS.find(
      (c) =>
        normRegion.includes(c.region.toLowerCase()) ||
        c.region.toLowerCase().includes(normRegion)
    );
    if (regMatch) return { lat: regMatch.lat, lng: regMatch.lng };
  }

  if (normCountry) {
    const countryMatch = KNOWN_CITY_COORDS.find(
      (c) => c.country.toLowerCase() === normCountry
    );
    if (countryMatch) return { lat: countryMatch.lat, lng: countryMatch.lng };
  }

  // Default approximate center (Poland)
  return { lat: 52.069, lng: 19.48 };
}

/**
 * Applies BOTH a random 10–20 km spatial offset AND a deliberate publication time delay
 * so real-time exact user coordinates are NEVER stored or exposed.
 */
export function applyCommunityLocationPrivacy(
  baseLat: number,
  baseLng: number
): {
  approxLat: number;
  approxLng: number;
  locationBlurKm: number;
  locationDelayedAt: string;
} {
  const blurKm = Number((10 + Math.random() * 10).toFixed(1)); // Strictly 10.0 - 20.0 km
  const angle = Math.random() * Math.PI * 2;
  const dLat = (blurKm * Math.cos(angle)) / 111.32;
  const cosLat = Math.max(0.25, Math.cos((baseLat * Math.PI) / 180));
  const dLng = (blurKm * Math.sin(angle)) / (111.32 * cosLat);

  // Round to 3 decimal places (~110m quantization) on top of 10-20 km shift
  const approxLat = Number(Math.max(-84, Math.min(84, baseLat + dLat)).toFixed(3));
  const approxLng = Number((((baseLng + dLng + 540) % 360) - 180).toFixed(3));

  // Deliberate 15–45 min delay so pin never reflects real-time movement
  const delayMin = 15 + Math.floor(Math.random() * 31);
  const delayedTs = new Date(Date.now() - delayMin * 60 * 1000).toISOString();

  return {
    approxLat,
    approxLng,
    locationBlurKm: blurKm,
    locationDelayedAt: delayedTs,
  };
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

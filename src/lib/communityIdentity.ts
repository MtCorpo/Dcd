export interface CrocodileMemeAvatarOption {
  id: string;
  label: string;
  url: string;
}

export const CROCODILE_MEME_AVATARS: CrocodileMemeAvatarOption[] = [
  {
    id: 'croc-sunglasses',
    label: 'Krokodyl Deal With It',
    url: './assets/avatars/croc_meme_1.jpg',
  },
  {
    id: 'croc-coffee',
    label: 'Bez Kawy Ani Rusz',
    url: './assets/avatars/croc_meme_2.jpg',
  },
  {
    id: 'croc-thinking',
    label: 'Podejrzliwy Krokodyl',
    url: './assets/avatars/croc_meme_3.jpg',
  },
  {
    id: 'croc-hoodie',
    label: 'Krokodyl Street Boss',
    url: './assets/avatars/croc_meme_4.jpg',
  },
  {
    id: 'croc-shocked',
    label: 'Zszokowany Krokodyl',
    url: './assets/avatars/croc_meme_5.jpg',
  },
  {
    id: 'croc-gaming',
    label: 'Krokodyl Gracz Turbo',
    url: './assets/avatars/croc_meme_6.jpg',
  },
];

const CROC_ADJECTIVES = [
  'Sigma',
  'Bagienny',
  'Nilowy',
  'Taktyczny',
  'Memowy',
  'Turbo',
  'Złoty',
  'Dziki',
  'Pancerz',
  'Chill',
  'Szmaragdowy',
  'Ognisty',
  'Cichy',
  'Nocny',
  'Mistrz',
  'Królewski',
];

const CROC_NOUNS = [
  'Krokodyl',
  'Kajman',
  'Aligator',
  'Gawial',
  'Dillo',
  'Gad',
  'SmokNilu',
  'Lagunowiec',
  'Łowca',
  'Zwiadowca',
  'Strażnik',
  'Memiarz',
];

const SAFE_PSEUDONYM_KEYWORDS = [
  'krokodyl',
  'kajman',
  'aligator',
  'gawial',
  'dillo',
  'gad',
  'smok',
  'lagun',
  'łowiec',
  'lowca',
  'zwiadowca',
  'strażnik',
  'straznik',
  'mem',
  'sigma',
  'boss',
  'turbo',
  'bagienny',
  'nilowy',
  'taktyczny',
  'chill',
  'gamer',
  'gracz',
  'dcd',
  'delta',
  'ninja',
  'wolf',
  'fox',
  'king',
  'pro',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Generates a deterministic crocodile pseudonym for a UID so users without a custom alias
 * always get a consistent, privacy-safe nickname (never exposing real first/last names).
 */
export function generateCrocPseudonymForSeed(seed: string): string {
  const h = hashString(seed || 'dcd-guest');
  const adj = CROC_ADJECTIVES[h % CROC_ADJECTIVES.length];
  const noun = CROC_NOUNS[(h >>> 4) % CROC_NOUNS.length];
  const num = ((h >>> 8) % 90) + 10;
  return `${adj}_${noun}_${num}`;
}

/**
 * Generates a fresh random crocodile pseudonym (used when clicking "Losuj pseudonim" or leaving blank).
 */
export function rollFreshRandomPseudonym(): string {
  const adj = CROC_ADJECTIVES[Math.floor(Math.random() * CROC_ADJECTIVES.length)];
  const noun = CROC_NOUNS[Math.floor(Math.random() * CROC_NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${adj}_${noun}_${num}`;
}

/**
 * Picks a deterministic crocodile meme avatar URL for a given UID/seed.
 */
export function pickCrocMemeAvatarForSeed(seed: string): string {
  const h = hashString(`avatar|${seed || 'dcd-guest'}`);
  return CROCODILE_MEME_AVATARS[h % CROCODILE_MEME_AVATARS.length].url;
}

/**
 * Picks a random crocodile meme avatar URL (optionally excluding the currently selected one).
 */
export function rollRandomCrocMemeAvatar(excludeUrl?: string): string {
  const pool = excludeUrl
    ? CROCODILE_MEME_AVATARS.filter((item) => item.url !== excludeUrl)
    : CROCODILE_MEME_AVATARS;
  const list = pool.length > 0 ? pool : CROCODILE_MEME_AVATARS;
  return list[Math.floor(Math.random() * list.length)].url;
}

/**
 * Detects whether a display name is blank, generic, or looks like a user's real First + Last Name
 * (e.g., imported automatically from Google OAuth).
 */
export function isLikelyRealPersonName(
  rawName?: string | null,
  knownPrivateName?: string | null
): boolean {
  const trimmed = (rawName || '').trim();
  if (!trimmed) return true;

  const lower = trimmed.toLowerCase();
  if (
    lower === 'użytkownik' ||
    lower === 'użytkownik dcd' ||
    lower === 'klient' ||
    lower === 'gość' ||
    lower === 'gość dcd' ||
    lower === 'anonim'
  ) {
    return true;
  }

  if (knownPrivateName) {
    const priv = knownPrivateName.trim().toLowerCase();
    if (priv && (lower === priv || (priv.includes('@') && lower === priv.split('@')[0]))) {
      return true;
    }
  }

  // Email address pasted as name
  if (trimmed.includes('@')) return true;

  // Contains explicit community pseudonym characters/keywords -> treated as intentional alias
  if (/[_\d]/.test(trimmed)) return false;
  if (SAFE_PSEUDONYM_KEYWORDS.some((kw) => lower.includes(kw))) return false;

  // Pattern: 2 or 3 letter-only / hyphenated words without pseudonymous keywords (catches "Imię Nazwisko", "jan kowalski", etc.)
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2 && words.length <= 3) {
    const allAlphaWords = words.every((w) => /^[\p{L}\-]{2,28}$/u.test(w));
    if (allAlphaWords) return true;
  }

  return false;
}

/**
 * Resolves a guaranteed community pseudonym (never exposing first + last name).
 */
export function resolveCommunityNickname(
  rawName: string | undefined | null,
  seedUid: string,
  knownPrivateName?: string | null
): string {
  if (!isLikelyRealPersonName(rawName, knownPrivateName)) {
    return (rawName || '').trim().slice(0, 120);
  }
  return generateCrocPseudonymForSeed(seedUid || rawName || 'dcd-croc');
}

/**
 * Resolves a community avatar URL: keeps custom uploaded/selected avatars, replaces empty or Google OAuth
 * face photos with a crocodile-meme avatar.
 */
export function resolveCommunityAvatar(
  rawAvatarUrl: string | undefined | null,
  seedUid: string
): string {
  const clean = (rawAvatarUrl || '').trim();
  if (!clean) {
    return pickCrocMemeAvatarForSeed(seedUid);
  }
  if (clean.includes('googleusercontent.com') || clean.includes('ggpht.com')) {
    return pickCrocMemeAvatarForSeed(seedUid);
  }
  return clean;
}

const GUEST_SESSION_STORAGE_KEY = 'dcd_guest_croc_identity_v1';

/**
 * Returns a persistent-per-tab random crocodile pseudonym & meme avatar for Guest visitors.
 */
export function getOrCreateGuestCommunityIdentity(): { pseudonym: string; avatarUrl: string } {
  try {
    const existing = sessionStorage.getItem(GUEST_SESSION_STORAGE_KEY);
    if (existing) {
      const parsed = JSON.parse(existing) as { pseudonym?: string; avatarUrl?: string };
      if (parsed.pseudonym && parsed.avatarUrl) {
        return { pseudonym: parsed.pseudonym, avatarUrl: parsed.avatarUrl };
      }
    }
  } catch {
    // Ignore storage issues
  }
  const identity = {
    pseudonym: `Gość_${rollFreshRandomPseudonym()}`,
    avatarUrl: rollRandomCrocMemeAvatar(),
  };
  try {
    sessionStorage.setItem(GUEST_SESSION_STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // Ignore storage issues
  }
  return identity;
}

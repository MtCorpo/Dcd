import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

const largeAiJsonParser = express.json({ limit: '6mb' });
const defaultJsonParser = express.json({ limit: '250kb' });
app.use((req, res, next) => {
  if (
    req.path === '/api/ai/save-slice' ||
    req.path === '/api/ai/fashion-graphic' ||
    req.path === '/api/ai/analyze-catalog-and-design' ||
    req.path === '/api/ai/spot-edit-graphic' ||
    req.path === '/api/ai/realistic-product-mockup' ||
    req.path === '/api/ai/catalog-agent-generate' ||
    req.path === '/api/admin/ai-copilot' ||
    req.path === '/api/admin/system-diagnostics' ||
    req.path === '/api/dillomem/generate' ||
    req.path === '/api/dillomem/product-copy'
  ) {
    return largeAiJsonParser(req, res, next);
  }
  return defaultJsonParser(req, res, next);
});

// Ensure runtime AI & avatar image asset directories exist and are served in both dev & prod
const aiAssetsDir = path.resolve(__dirname, 'public', 'assets', 'ai');
if (!fs.existsSync(aiAssetsDir)) {
  fs.mkdirSync(aiAssetsDir, { recursive: true });
}
app.use('./assets/ai', express.static(aiAssetsDir));

const avatarAssetsDir = path.resolve(__dirname, 'public', 'assets', 'avatars');
if (!fs.existsSync(avatarAssetsDir)) {
  fs.mkdirSync(avatarAssetsDir, { recursive: true });
}
app.use('./assets/avatars', express.static(avatarAssetsDir));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('Brak skonfigurowanego klucza GEMINI_API_KEY po stronie serwera.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * SSRF protection: block loopback, private, link-local, and non-public IP ranges.
 */
function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:169.254.') ||
      normalized.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalHttpsUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Dozwolone są wyłącznie szyfrowane endpointy HTTPS.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Docelowy host jest zablokowany ze względów bezpieczeństwa.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Adresy prywatne i lokalne są zablokowane.');
    }
    return parsed;
  }
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses.length) {
    throw new Error('Nie udało się rozwiązać nazwy DNS endpointu.');
  }
  for (const addr of addresses) {
    if (isPrivateOrBlockedIp(addr.address)) {
      throw new Error('Endpoint wskazuje na zablokowany zakres IP.');
    }
  }
  return parsed;
}

/**
 * Health check endpoint (returns booleans only, never raw keys).
 */
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'dillocrocodillo-api',
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    iucnConfigured: Boolean(process.env.IUCN_API_KEY),
  });
});

/**
 * External Zoo / Wildlife Institution API connection tester (proxy avoiding CORS, with SSRF guard).
 * API token/key is sent per-test in request body and never logged or stored on disk.
 */
app.post('/api/institution-proxy/test', async (req, res) => {
  const start = Date.now();
  try {
    const { endpointUrl, authMode, authToken } = req.body as {
      endpointUrl?: string;
      authMode?: 'none' | 'bearer_header' | 'api_key_header';
      authToken?: string;
    };

    if (!endpointUrl || typeof endpointUrl !== 'string' || endpointUrl.length > 300) {
      res.status(400).json({ ok: false, message: 'Podaj poprawny adres URL endpointu HTTPS.' });
      return;
    }

    const validatedUrl = await validateExternalHttpsUrl(endpointUrl.trim());
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'DilloCrocodillo-MTCGrupa-Connector/1.0',
    };

    if (authToken && typeof authToken === 'string' && authToken.trim().length > 0) {
      const safeToken = authToken.trim().slice(0, 512);
      if (authMode === 'bearer_header') {
        headers['Authorization'] = `Bearer ${safeToken}`;
      } else if (authMode === 'api_key_header') {
        headers['X-API-Key'] = safeToken;
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(validatedUrl.toString(), {
        method: 'GET',
        headers,
        signal: controller.signal,
        redirect: 'error',
      });
      const latencyMs = Date.now() - start;
      const contentType = response.headers.get('content-type') || '';
      const rawText = (await response.text()).slice(0, 12000);

      let previewKeys: string[] = [];
      let isJson = false;
      if (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(rawText);
          isJson = true;
          if (Array.isArray(parsed)) {
            previewKeys = [`array[${parsed.length}]`];
          } else if (parsed && typeof parsed === 'object') {
            previewKeys = Object.keys(parsed).slice(0, 12);
          }
        } catch {
          isJson = false;
        }
      }

      if (!response.ok) {
        res.json({
          ok: false,
          httpStatus: response.status,
          latencyMs,
          message: `Serwer zewnętrzny odpowiedział statusem HTTP ${response.status}.`,
        });
        return;
      }

      res.json({
        ok: true,
        httpStatus: response.status,
        latencyMs,
        isJson,
        previewKeys,
        message: isJson
          ? `Połączenie HTTPS nawiązane (HTTP ${response.status}, ${latencyMs} ms, JSON zweryfikowany).`
          : `Połączenie HTTPS nawiązane (HTTP ${response.status}, ${latencyMs} ms).`,
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    const latencyMs = Date.now() - start;
    const errMsg =
      error instanceof Error
        ? error.name === 'AbortError'
          ? 'Przekroczono czas oczekiwania na odpowiedź API (6 s).'
          : error.message
        : 'Nie udało się połączyć z zewnętrznym API.';
    res.json({
      ok: false,
      latencyMs,
      message: errMsg,
    });
  }
});

/**
 * IUCN Red List Species Proxy (with 5s timeout & verified fallback when IUCN_API_KEY is not configured).
 */
const IUCN_FALLBACK_DATA: Record<string, { category: string; trend: string; criteria: string; assessmentYear: string }> = {
  'Crocodylus niloticus': { category: 'LC', trend: 'Stable', criteria: 'IUCN Red List / CITES II', assessmentYear: '2019' },
  'Alligator mississippiensis': { category: 'LC', trend: 'Increasing', criteria: 'IUCN Red List / CITES II', assessmentYear: '2019' },
  'Alligator sinensis': { category: 'CR', trend: 'Decreasing', criteria: 'A2cd; C2a(i); D · CITES I', assessmentYear: '2018' },
  'Melanosuchus niger': { category: 'CD', trend: 'Increasing', criteria: 'Conservation Dependent · CITES I', assessmentYear: '2018' },
  'Caiman crocodilus': { category: 'LC', trend: 'Stable', criteria: 'IUCN Red List / CITES II', assessmentYear: '2019' },
  'Crocodylus porosus': { category: 'LC', trend: 'Increasing', criteria: 'IUCN Red List / CITES II', assessmentYear: '2021' },
  'Gavialis gangeticus': { category: 'CR', trend: 'Increasing', criteria: 'A2bcde · CITES I', assessmentYear: '2019' },
  'Osteolaemus tetraspis': { category: 'VU', trend: 'Unknown', criteria: 'A2cd · CITES I', assessmentYear: '2020' },
};

app.get('/api/species/iucn', async (req, res) => {
  const species = String(req.query.species || '').trim().slice(0, 120);
  if (!species) {
    res.json({ ok: true, mode: 'local_fallback', speciesMap: IUCN_FALLBACK_DATA });
    return;
  }

  const iucnKey = process.env.IUCN_API_KEY?.trim();
  const fallback = IUCN_FALLBACK_DATA[species] || {
    category: 'DD',
    trend: 'Unknown',
    criteria: 'Oczekuje na synchronizację IUCN',
    assessmentYear: '2024',
  };

  if (!iucnKey) {
    res.json({ ok: true, mode: 'local_fallback', species, data: fallback });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://apiv3.iucnredlist.org/api/v3/species/${encodeURIComponent(species)}?token=${encodeURIComponent(iucnKey)}`;
    const upstream = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (upstream.ok) {
      const json = (await upstream.json()) as {
        result?: Array<{ category?: string; population_trend?: string; criteria?: string; assessment_date?: string }>;
      };
      const row = json.result?.[0];
      if (row) {
        res.json({
          ok: true,
          mode: 'iucn_live_api',
          species,
          data: {
            category: row.category || fallback.category,
            trend: row.population_trend || fallback.trend,
            criteria: row.criteria || fallback.criteria,
            assessmentYear: (row.assessment_date || fallback.assessmentYear).slice(0, 4),
          },
        });
        return;
      }
    }
    res.json({ ok: true, mode: 'local_fallback', species, data: fallback });
  } catch {
    res.json({ ok: true, mode: 'local_fallback', species, data: fallback });
  } finally {
    clearTimeout(timeout);
  }
});

/**
 * AI Manufaktura & 3D Tech-Pack Product Generator (gemini-4-hydrogen with structured JSON schema).
 */
app.post('/api/ai/marketplace-generate', async (req, res) => {
  try {
    const { prompt, category, genderAge, collection, brandSpec, linkedReptileCode } = req.body as {
      prompt?: string;
      category?: string;
      genderAge?: string;
      collection?: string;
      linkedReptileCode?: string;
      brandSpec?: {
        brandCode?: string;
        printMethod?: string;
        materialBase?: string;
        ecoCertification?: string;
        stitchSpacingMm?: number;
        logoOffsetFromSeamMm?: number;
        dimensionTemplate?: string;
        primaryColorHex?: string;
        secondaryColorHex?: string;
        accentColorHex?: string;
      };
    };

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
      res.status(400).json({ ok: false, message: 'Opisz projekt odzieży lub produktu (min. 4 znaki).' });
      return;
    }

    const buildFallbackTechPack = () => {
      const cleanPrompt = prompt.trim().slice(0, 120);
      const skuSuffix = Math.floor(300 + Math.random() * 699);
      const sku = `DC-MNF-${skuSuffix}`;
      const ecoCert =
        brandSpec?.ecoCertification || 'OEKO-TEX Standard 100 + Hemp Origin EU';
      const factorySalt = crypto
        .createHash('sha256')
        .update(`DCD-CHAIN|${sku}|${ecoCert}|${Date.now()}`)
        .digest('hex')
        .slice(0, 40);

      return {
        name: `DCD ${collection || 'Street Tactical'} — ${cleanPrompt.slice(0, 46)}`,
        sku,
        dropName: 'Drop 02 · Manufaktura EU (Szablon)',
        pricePln: 369,
        variants: ['S', 'M', 'L', 'XL'],
        description: `Projekt manufakturowy przygotowany zgodnie ze stałymi wytycznymi ${brandSpec?.brandCode || 'DCD'}: ${cleanPrompt}. Wzmocniona konstrukcja z kieszenią na tag Phygital NFC NTAG 424 DNA.`,
        presentationCopy:
          'Limitowana seria taktyczna DCD · DilloCrocodillo z certyfikowanym włóknem konopnym i weryfikacją blockchain.',
        materials:
          brandSpec?.materialBase || '65% konopie organiczne EU 480 g/m² / 35% bawełna czesana / Cordura',
        seamSpec: `Ścieg ${brandSpec?.stitchSpacingMm ?? 3.2} mm · odstęp logo od szwu ${brandSpec?.logoOffsetFromSeamMm ?? 18} mm · ${brandSpec?.printMethod || 'sitodruk'}`,
        labelMeta: 'PRODUCED IN EUROPE & USA // STREET TACTICAL SYSTEM',
        ecoCertification: ecoCert,
        techPack3dSpec: `Wykrój ${brandSpec?.dimensionTemplate || 'Regular Tactical Cut'}, potrójne ryglowanie szwów, paleta ${brandSpec?.primaryColorHex || '#090B09'} / ${brandSpec?.secondaryColorHex || '#CEC38E'} / ${brandSpec?.accentColorHex || '#CBE834'}.`,
        memcoinBonusAmount: 250,
        patronageSharePct: 12,
        imagePrompt: `Studio dark charcoal tactical streetwear product photo, ${cleanPrompt}, subtle DCD sand-gold stitch accents, no grenades`,
        memcoinTicker: '$DCD',
        blockchainCertHash: `0xDCD${factorySalt}`,
      };
    };

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        ok: true,
        mode: 'local_fallback',
        generated: buildFallbackTechPack(),
      });
      return;
    }

    const ai = getGeminiClient();
    const specSummary = brandSpec
      ? `Marka: ${brandSpec.brandCode || 'DCD'}, metoda: ${brandSpec.printMethod || 'sitodruk'}, baza: ${brandSpec.materialBase || 'konopie organiczne 480g'}, certyfikat: ${brandSpec.ecoCertification || 'OEKO-TEX + Hemp EU'}, szew: ${brandSpec.stitchSpacingMm || 3.2} mm, odstęp logo od szwu: ${brandSpec.logoOffsetFromSeamMm || 18} mm, paleta: ${brandSpec.primaryColorHex || '#090B09'} / ${brandSpec.secondaryColorHex || '#CEC38E'} / ${brandSpec.accentColorHex || '#CBE834'}, szablon wymiarowy: ${brandSpec.dimensionTemplate || 'Regular Tactical Cut'}.`
      : 'DCD Street Tactical System · Konopie EU & Bawełna Organiczna · Bez motywu granatu.';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Wygeneruj kompletny projekt produktu dla kolekcji DCD · DilloCrocodillo (MTC Grupa) w stylu undergran tactical / streetwear / militaria / survival (BEZ motywu granatu).
Prompt projektanta: "${prompt.trim().slice(0, 600)}"
Kategoria: ${category || 'bluzy'}, Płeć/Wiek: ${genderAge || 'unisex'}, Kolekcja: ${collection || 'DCD Street Tactical'}, Powiązany gad: ${linkedReptileCode || 'DC-NIL-001'}.
Stałe parametry szwalni: ${specSummary}

Zwróć zwięzły, konkretny JSON po polsku z opracowaniem technicznym 3D Tech-Pack, specyfikacją szwów, certyfikacją konopną/ekologiczną, propozycją tokena $DCD (Memcoin Welcome Bonus) oraz profesjonalnym promptem wizualnym dla generatora zdjęć produktu.`,
        config: {
          systemInstruction:
            'Jesteś starszym konstruktorem odzieży taktycznej i dyrektorem kreatywnym manufaktury DCD · DilloCrocodillo. Pisz zwięźle i technicznie po polsku. Nigdy nie dodawaj motywów granatów ani broni wybuchowej.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: 'Nazwa produktu max 90 znaków' },
              sku: { type: Type.STRING, description: 'Kod SKU np. DC-MNF-301' },
              dropName: { type: Type.STRING, description: 'Nazwa dropu lub krótkiej serii manufakturowej' },
              pricePln: { type: Type.NUMBER, description: 'Sugerowana cena detaliczna w PLN (120-1600)' },
              variants: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Lista 3-5 wariantów rozmiarowych lub edycyjnych',
              },
              description: { type: Type.STRING, description: 'Opis handlowy i użytkowy produktu' },
              presentationCopy: { type: Type.STRING, description: 'Krótka nota kolekcjonerska do prezentacji' },
              materials: { type: Type.STRING, description: 'Skład materiałowy np. włókno konopne 480g + Cordura' },
              seamSpec: { type: Type.STRING, description: 'Parametry szwów, gęstości ściegu i odstępu logo' },
              labelMeta: { type: Type.STRING, description: 'Tekst na metkę taktyczną np. PRODUCED IN EUROPE & USA // DCD' },
              ecoCertification: { type: Type.STRING, description: 'Certyfikat pochodzenia ekologicznego / konopnego' },
              techPack3dSpec: {
                type: Type.STRING,
                description: 'Opracowanie techniczne projekcji 3D (wykrój, gramatura, wzmocnienia, strefa NFC)',
              },
              memcoinBonusAmount: {
                type: Type.NUMBER,
                description: 'Liczba powitalnych tokenów $DCD przypisanych do modelu (np. 250)',
              },
              patronageSharePct: {
                type: Type.NUMBER,
                description: 'Procent wsparcia dla powiązanego gada (10 do 15)',
              },
              imagePrompt: {
                type: Type.STRING,
                description: 'Angielski prompt studyjnej fotografii produktu dark tactical streetwear without grenades',
              },
            },
            required: [
              'name',
              'sku',
              'dropName',
              'pricePln',
              'variants',
              'description',
              'presentationCopy',
              'materials',
              'seamSpec',
              'labelMeta',
              'ecoCertification',
              'techPack3dSpec',
              'memcoinBonusAmount',
              'patronageSharePct',
              'imagePrompt',
            ],
          },
        },
      });

      const raw = response.text;
      if (!raw) {
        throw new Error('Model Gemini nie zwrócił danych projektu.');
      }
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const factorySalt = crypto
        .createHash('sha256')
        .update(`DCD-CHAIN|${parsed.sku}|${parsed.ecoCertification}|${Date.now()}`)
        .digest('hex')
        .slice(0, 40);

      res.json({
        ok: true,
        mode: 'gemini_live',
        generated: {
          ...parsed,
          memcoinTicker: '$DCD',
          blockchainCertHash: `0xDCD${factorySalt}`,
        },
      });
    } catch {
      res.json({
        ok: true,
        mode: 'local_fallback',
        generated: buildFallbackTechPack(),
      });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd generatora AI Manufaktura.',
    });
  }
});

/**
 * AI Product Image Generator / Modifier (gemini-3.1-flash-lite-image).
 * Writes generated PNG cleanly to /public./assets/ai/ and returns short relative URL (no base64 in Firestore).
 */
app.post('/api/ai/product-image', async (req, res) => {
  try {
    const { prompt, baseImagePath, brandColors } = req.body as {
      prompt?: string;
      baseImagePath?: string;
      brandColors?: string;
    };

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
      res.status(400).json({ ok: false, message: 'Podaj opis grafiki produktu do wygenerowania.' });
      return;
    }

    const fallbackUrl =
      baseImagePath && baseImagePath.startsWith('/')
        ? baseImagePath
        : './assets/aistudio/1796683596947_8f829048.jpg';

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        ok: true,
        mode: 'fallback_studio_asset',
        imageUrl: fallbackUrl,
        message: 'Tryb fallback (brak opcjonalnego płatnego klucza API) — użyto bezpiecznej grafiki studyjnej.',
      });
      return;
    }

    const ai = getGeminiClient();
    const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];

    // Safe workspace asset read with strict path containment guard
    if (baseImagePath && typeof baseImagePath === 'string' && baseImagePath.startsWith('/')) {
      const publicRoot = path.resolve(__dirname, 'public');
      const srcAssetsRoot = path.resolve(__dirname, 'src', 'assets');
      const cleanedRel = baseImagePath.replace(/^\/+/, '');
      const candidatePublic = path.resolve(publicRoot, cleanedRel);
      const candidateRoot = path.resolve(__dirname, cleanedRel);

      let chosenPath: string | null = null;
      if (candidatePublic.startsWith(publicRoot + path.sep) && fs.existsSync(candidatePublic)) {
        chosenPath = candidatePublic;
      } else if (candidateRoot.startsWith(srcAssetsRoot + path.sep) && fs.existsSync(candidateRoot)) {
        chosenPath = candidateRoot;
      }

      if (chosenPath) {
        const ext = path.extname(chosenPath).toLowerCase();
        const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        const imgB64 = fs.readFileSync(chosenPath).toString('base64');
        parts.push({ inlineData: { data: imgB64, mimeType } });
      }
    }

    parts.push({
      text: `Commercial studio product photography on deep matte charcoal #090B09 background for streetwear tactical brand DCD DilloCrocodillo. Locked brand accents: ${brandColors || '#090B09 charcoal, #CEC38E sand gold, #CBE834 tactical lime, #10B981 emerald'}. Strict rule: NO grenades, NO explosives, NO weapons. High detail textile stitching and tactile material texture. Subject: ${prompt.trim().slice(0, 500)}`,
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: '4:3',
          },
        },
      });

      let savedUrl: string | null = null;
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
          const filename = `ai_prod_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
          const outFile = path.resolve(aiAssetsDir, filename);
          if (!outFile.startsWith(aiAssetsDir + path.sep)) {
            throw new Error('Nieprawidłowa ścieżka zapisu pliku obrazu.');
          }
          fs.writeFileSync(outFile, Buffer.from(part.inlineData.data, 'base64'));
          savedUrl = `./assets/ai/${filename}`;
          break;
        }
      }

      if (!savedUrl) {
        res.json({
          ok: true,
          mode: 'fallback_studio_asset',
          imageUrl: fallbackUrl,
          message: 'Użyto bezpiecznej grafiki studyjnej (model graficzny wymaga płatnego limitu API).',
        });
        return;
      }

      res.json({ ok: true, mode: 'gemini_image', imageUrl: savedUrl });
    } catch {
      res.json({
        ok: true,
        mode: 'fallback_studio_asset',
        imageUrl: fallbackUrl,
        message: 'Użyto bezpiecznej grafiki studyjnej (brak aktywnej kwoty dla modelu obrazów).',
      });
    }
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Błąd generowania obrazu produktu AI.';
    res.status(500).json({ ok: false, message: errMsg });
  }
});

/**
 * Daily Reptile Institution & Wildlife Reserve Discovery Scout Agent (gemini-4-hydrogen).
 */
app.post('/api/agents/reptile-scout', async (req, res) => {
  try {
    const { regionFocus } = req.body as { regionFocus?: string };
    const fallbackDiscoveries = [
      {
        institutionName: 'ZOO Toruń — Ogród Zoobotaniczny (Strefa Herpetologii)',
        country: 'Polska',
        habitatType: 'zoo',
        targetSpecies: 'Caiman crocodilus (Kajman okularowy)',
        apiReadinessNote: 'Kandydat do partnerstwa Species360 / lokalnego kanału eksportu telemetrii.',
        suggestedEndpoint: 'https://zoo.torun.pl/api/crocodilia-telemetry',
        contactChannel: 'biuro@zoo.torun.pl',
      },
      {
        institutionName: 'ZOO Opole — Pawilon Gadów i Płazów',
        country: 'Polska',
        habitatType: 'zoo',
        targetSpecies: 'Paleosuchus palpebrosus (Kajman karłowaty)',
        apiReadinessNote: 'Program edukacyjny oraz możliwość publikacji okresowych raportów żywienia.',
        suggestedEndpoint: 'https://zoo.opole.pl/api/patronage-feed',
        contactChannel: 'sekretariat@zoo.opole.pl',
      },
      {
        institutionName: 'Madras Crocodile Bank Trust (MCBT)',
        country: 'Indie',
        habitatType: 'wildlife',
        targetSpecies: 'Gavialis gangeticus (Gawial gangesowy)',
        apiReadinessNote: 'Wiodący ośrodek ochrony gawiali i krokodyli błotnych z bazą obserwacji GBIF.',
        suggestedEndpoint: 'https://madrascrocodilebank.org/api/telemetry',
        contactChannel: 'info@madrascrocodilebank.org',
      },
      {
        institutionName: 'La Ferme aux Crocodiles — Réserve Tropicale',
        country: 'Francja',
        habitatType: 'zoo',
        targetSpecies: 'Crocodylus niloticus / Tomistoma schlegelii',
        apiReadinessNote: 'Największy europejski rezerwat krokodyli z gotowymi danymi mikroklimatu.',
        suggestedEndpoint: 'https://lafermeauxcrocodiles.com/api/v1/habitats',
        contactChannel: 'contact@lafermeauxcrocodiles.com',
      },
    ];

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({ ok: true, mode: 'local_fallback', discoveries: fallbackDiscoveries });
      return;
    }

    const ai = getGeminiClient();

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Zaproponuj 4 realnie istniejące ogrody zoologiczne, instytuty herpetologiczne lub rezerwaty krokodyli/kajmanów/aligatorów/gawiali (region: ${regionFocus || 'Europa i Świat'}) jako kandydatów do programu partnerskiego API oraz systemu Opiekunów Cyfrowych DCD · DilloCrocodillo.`,
        config: {
          systemInstruction:
            'Jesteś agentem badawczym ds. ochrony rzędu Crocodilia. Zwracaj realistyczne instytucje, gatunki, potencjalne punkty integracji API (Species360/GBIF/telemetria) oraz publiczne kanały kontaktu po polsku.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                institutionName: { type: Type.STRING },
                country: { type: Type.STRING },
                habitatType: { type: Type.STRING, description: 'zoo lub wildlife' },
                targetSpecies: { type: Type.STRING },
                apiReadinessNote: { type: Type.STRING },
                suggestedEndpoint: { type: Type.STRING },
                contactChannel: { type: Type.STRING },
              },
              required: [
                'institutionName',
                'country',
                'habitatType',
                'targetSpecies',
                'apiReadinessNote',
                'suggestedEndpoint',
                'contactChannel',
              ],
            },
          },
        },
      });

      const raw = response.text;
      if (!raw) throw new Error('Agent nie zwrócił kandydatów.');
      const items = JSON.parse(raw) as Array<Record<string, string>>;
      res.json({ ok: true, mode: 'gemini_live', discoveries: items });
    } catch {
      res.json({ ok: true, mode: 'local_fallback', discoveries: fallbackDiscoveries });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd agenta wyszukującego ogrody ZOO.',
    });
  }
});

/**
 * Save cropped/touched-up/edited design graphic PNG cleanly under /public./assets/ai/ (up to 6MB JSON).
 */
app.post('/api/ai/save-slice', (req, res) => {
  try {
    const body = req.body as {
      imageDataUrl?: string;
      sliceName?: string;
      dataUrl?: string;
      namePrefix?: string;
    };
    const rawDataUrl = body.imageDataUrl || body.dataUrl;
    const rawName = body.sliceName || body.namePrefix || 'graphic';

    if (!rawDataUrl || typeof rawDataUrl !== 'string') {
      res.status(400).json({ ok: false, message: 'Brak danych grafiki do zapisania.' });
      return;
    }

    const match = rawDataUrl.match(/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ ok: false, message: 'Dozwolone wyłącznie obrazy PNG, JPEG, WebP lub SVG.' });
      return;
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1] === 'svg+xml' ? 'svg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4_000_000) {
      res.status(413).json({ ok: false, message: 'Plik grafiki przekracza limit 4 MB.' });
      return;
    }

    const safeSlug = rawName
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 32);
    const filename = `slice_${safeSlug}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.${ext}`;
    const outFile = path.resolve(aiAssetsDir, filename);
    if (!outFile.startsWith(aiAssetsDir + path.sep)) {
      throw new Error('Nieprawidłowa ścieżka zapisu pliku.');
    }

    fs.writeFileSync(outFile, buffer);
    res.json({ ok: true, imageUrl: `./assets/ai/${filename}` });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd zapisu wyciętej grafiki.',
    });
  }
});

/**
 * Fashion AI Graphic Generator: supports both Text-to-Graphic and Image+Text-to-Graphic,
 * plus batch generation of 1, 2, or 3 distinct variants to choose from.
 * Saves outputs cleanly under /public./assets/ai/ and returns short relative URLs.
 */
app.post('/api/ai/fashion-graphic', async (req, res) => {
  try {
    const {
      mode,
      prompt,
      sourceImageDataUrl,
      garmentTarget,
      stylePreset,
      aspectRatio,
      brandColors,
      variantsCount,
    } = req.body as {
      mode?: 'text_to_graphic' | 'image_and_text';
      prompt?: string;
      sourceImageDataUrl?: string;
      garmentTarget?: string;
      stylePreset?: string;
      aspectRatio?: '1:1' | '4:3' | '3:4';
      brandColors?: { primary?: string; secondary?: string; accent?: string };
      variantsCount?: number;
    };

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      res.status(400).json({ ok: false, message: 'Podaj opis grafiki odzieżowej (min. 3 znaki).' });
      return;
    }

    const primaryHex = brandColors?.primary || '#0B0A07';
    const secondaryHex = brandColors?.secondary || '#E4CA86';
    const accentHex = brandColors?.accent || '#DFB85B';
    const safePrompt = prompt.trim().slice(0, 500);
    const targetLabel = garmentTarget || 'bluza';
    const baseStyleLabel = stylePreset || 'tactical_stencil';
    const validRatio = aspectRatio === '4:3' || aspectRatio === '3:4' ? aspectRatio : '1:1';
    const count = Math.max(1, Math.min(3, Math.round(Number(variantsCount) || 1)));

    const variantPresetsPool = [
      { id: baseStyleLabel, label: 'Wariant A · Główny Wzór' },
      { id: baseStyleLabel === 'embroidery_patch' ? 'tactical_stencil' : 'embroidery_patch', label: 'Wariant B · Naszywka / Haft 3D' },
      { id: baseStyleLabel === 'hemp_minimal' ? 'cyber_croc' : 'hemp_minimal', label: 'Wariant C · Minimal / Geometria' },
    ];
    const requestedVariants = variantPresetsPool.slice(0, count);

    const buildVectorFallbackUrl = (variantIndex: number, presetId: string) => {
      const escapedTitle = safePrompt
        .replace(/[<>&"']/g, ' ')
        .slice(0, 36)
        .toUpperCase();
      const subtitle = `DCD // ${targetLabel.toUpperCase().slice(0, 18)} · ${presetId.toUpperCase()}`;

      let shapeMarkup = '';
      if (variantIndex === 1) {
        // Octagonal Tactical Shield Badge
        shapeMarkup = `
  <polygon points="180,68 420,68 532,180 532,420 420,532 180,532 68,420 68,180" fill="${primaryHex}" fill-opacity="0.94" stroke="${accentHex}" stroke-width="6"/>
  <polygon points="194,88 406,88 512,194 512,406 406,512 194,512 88,406 88,194" fill="none" stroke="${secondaryHex}" stroke-width="2" stroke-dasharray="14 6"/>
  <path d="M148 292 L222 246 L278 262 L338 242 L448 286 L402 324 L176 324 Z" fill="none" stroke="${accentHex}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M236 250 L254 222 L274 252 L298 220 L318 248 L342 224 L360 254" fill="none" stroke="${secondaryHex}" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="384" cy="284" r="7" fill="${accentHex}"/>`;
      } else if (variantIndex === 2) {
        // Diamond Minimalist Geometric Crest
        shapeMarkup = `
  <polygon points="300,56 544,300 300,544 56,300" fill="${primaryHex}" fill-opacity="0.93" stroke="${secondaryHex}" stroke-width="5"/>
  <polygon points="300,88 512,300 300,512 88,300" fill="none" stroke="${accentHex}" stroke-width="2.5"/>
  <path d="M168 310 Q235 232 308 264 T438 296 Q380 332 300 332 T168 310 Z" fill="none" stroke="${accentHex}" stroke-width="6"/>
  <line x1="210" y1="286" x2="386" y2="286" stroke="${secondaryHex}" stroke-width="2.5" stroke-dasharray="6 5"/>
  <circle cx="366" cy="274" r="6" fill="${secondaryHex}"/>`;
      } else {
        // Circular Tactical Crocodile Crest
        shapeMarkup = `
  <circle cx="300" cy="300" r="245" fill="${primaryHex}" fill-opacity="0.93" stroke="${accentHex}" stroke-width="5.5"/>
  <circle cx="300" cy="300" r="224" fill="url(#bgGlow)" stroke="${secondaryHex}" stroke-width="1.6" stroke-dasharray="10 6"/>
  <path d="M128 318c34-24 68-62 126-66 48-4 92 14 142 26 24 6 52 8 68 20-26 20-72 28-132 28H198c-28 0-52-4-70-8Z" fill="none" stroke="${accentHex}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M210 264l20-28 24 22 24-28 24 22 24-26 20 28" fill="none" stroke="${secondaryHex}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="394" cy="292" r="7" fill="${accentHex}"/>`;
      }

      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${primaryHex}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="600" fill="none"/>
  ${shapeMarkup}
  <line x1="158" y1="364" x2="442" y2="364" stroke="${secondaryHex}" stroke-opacity="0.45" stroke-width="2"/>
  <text x="300" y="182" text-anchor="middle" fill="${secondaryHex}" font-family="monospace" font-size="14" letter-spacing="3">${subtitle}</text>
  <text x="300" y="408" text-anchor="middle" fill="#F5EFE0" font-family="sans-serif" font-weight="700" font-size="20" letter-spacing="1.5">${escapedTitle}</text>
  <text x="300" y="446" text-anchor="middle" fill="${accentHex}" font-family="monospace" font-size="13" letter-spacing="3">CROCODILIA CONSERVATION · DCD</text>
</svg>`;
      const filename = `graphic_studio_v${variantIndex}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.svg`;
      const outFile = path.resolve(aiAssetsDir, filename);
      if (!outFile.startsWith(aiAssetsDir + path.sep)) {
        throw new Error('Nieprawidłowa ścieżka pliku grafiki.');
      }
      fs.writeFileSync(outFile, svgContent, 'utf-8');
      return `./assets/ai/${filename}`;
    };

    if (!process.env.GEMINI_API_KEY?.trim()) {
      const variants = requestedVariants.map((vp, idx) => ({
        label: vp.label,
        stylePreset: vp.id,
        imageUrl: buildVectorFallbackUrl(idx, vp.id),
        mode: 'studio_vector_fallback',
      }));
      res.json({
        ok: true,
        mode: 'studio_vector_fallback',
        imageUrl: variants[0].imageUrl,
        variants,
        message:
          variants.length > 1
            ? `Wygenerowano ${variants.length} wzory przykładowe DCD do wyboru (tryb studyjny lokalny).`
            : 'Wygenerowano wektorowy wzór studyjny DCD.',
      });
      return;
    }

    const ai = getGeminiClient();
    const sharedImageParts: Array<{ inlineData: { data: string; mimeType: string } }> = [];

    if (sourceImageDataUrl && typeof sourceImageDataUrl === 'string') {
      const b64Match = sourceImageDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (b64Match) {
        const mimeType = b64Match[1] === 'jpg' ? 'image/jpeg' : `image/${b64Match[1]}`;
        sharedImageParts.push({ inlineData: { data: b64Match[2], mimeType } });
      } else if (sourceImageDataUrl.startsWith('/')) {
        const publicRoot = path.resolve(__dirname, 'public');
        const srcAssetsRoot = path.resolve(__dirname, 'src', 'assets');
        const cleanedRel = sourceImageDataUrl.replace(/^\/+/, '');
        const candidatePublic = path.resolve(publicRoot, cleanedRel);
        const candidateRoot = path.resolve(__dirname, cleanedRel);

        let chosenPath: string | null = null;
        if (candidatePublic.startsWith(publicRoot + path.sep) && fs.existsSync(candidatePublic)) {
          chosenPath = candidatePublic;
        } else if (candidateRoot.startsWith(srcAssetsRoot + path.sep) && fs.existsSync(candidateRoot)) {
          chosenPath = candidateRoot;
        }
        if (chosenPath && !chosenPath.endsWith('.svg')) {
          const ext = path.extname(chosenPath).toLowerCase();
          const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          const imgB64 = fs.readFileSync(chosenPath).toString('base64');
          sharedImageParts.push({ inlineData: { data: imgB64, mimeType } });
        }
      }
    }

    const styleInstructionMap: Record<string, string> = {
      tactical_stencil: 'sharp tactical stencil print artwork, clean bold edges, high-contrast vector print style',
      embroidery_patch: '3D raised tactical embroidery patch artwork with dense satin stitch texture',
      hemp_minimal: 'minimalist organic luxury heraldic print badge, refined thin lines and geometric crocodile osteoderm',
      cyber_croc: 'technical anatomical crocodile emblem with topographic contour grid and crisp stencil typography',
    };

    const generateSingleVariant = async (
      vp: { id: string; label: string },
      variantIdx: number
    ): Promise<{ label: string; stylePreset: string; imageUrl: string; mode: string }> => {
      const stylePrompt = styleInstructionMap[vp.id] || styleInstructionMap.tactical_stencil;
      const compositionAngle =
        variantIdx === 0
          ? 'Centered bold emblem composition.'
          : variantIdx === 1
          ? 'Octagonal woven patch composition with stitched border.'
          : 'Minimalist geometric split-contour emblem composition.';
      const modeNote =
        mode === 'image_and_text' && sharedImageParts.length > 0
          ? 'Transform and refine the provided reference graphic according to the designer instruction, keeping it cleanly centered as an isolated garment print/emblem graphic on a solid flat #0B0A07 background.'
          : 'Create an isolated, centered apparel print / embroidery graphic on a solid flat #0B0A07 background ready to place onto garments.';

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [
        ...sharedImageParts,
        {
          text: `${modeNote} ${compositionAngle} Brand: DCD DilloCrocodillo. Target item: ${targetLabel}. Style: ${stylePrompt}. Palette: ${primaryHex} dark obsidian, ${secondaryHex} sand ivory, ${accentHex} savanna gold. Strict rule: NO grenades, NO explosives, NO weapons. Designer prompt: ${safePrompt}`,
        },
      ];

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: validRatio,
            },
          },
        });

        for (const part of response.candidates?.[0]?.content?.parts ?? []) {
          if (part.thought) continue;
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType || 'image/png';
            const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
            const filename = `graphic_ai_v${variantIdx}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
            const outFile = path.resolve(aiAssetsDir, filename);
            if (!outFile.startsWith(aiAssetsDir + path.sep)) {
              throw new Error('Nieprawidłowa ścieżka zapisu grafiki.');
            }
            fs.writeFileSync(outFile, Buffer.from(part.inlineData.data, 'base64'));
            return {
              label: vp.label,
              stylePreset: vp.id,
              imageUrl: `./assets/ai/${filename}`,
              mode: 'gemini_image',
            };
          }
        }
      } catch {
        // Fall through cleanly to vector studio variant
      }

      return {
        label: vp.label,
        stylePreset: vp.id,
        imageUrl: buildVectorFallbackUrl(variantIdx, vp.id),
        mode: 'studio_vector_fallback',
      };
    };

    const variants = await Promise.all(
      requestedVariants.map((vp, idx) => generateSingleVariant(vp, idx))
    );

    const anyGemini = variants.some((v) => v.mode === 'gemini_image');
    res.json({
      ok: true,
      mode: anyGemini ? 'gemini_image' : 'studio_vector_fallback',
      imageUrl: variants[0].imageUrl,
      variants,
      message: anyGemini
        ? `Wygenerowano ${variants.length} ${variants.length === 1 ? 'wzór AI' : 'wzory AI do wyboru'}.`
        : `Wygenerowano ${variants.length} ${variants.length === 1 ? 'wzór studyjny DCD' : 'wzory studyjne DCD do wyboru'}.`,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd generatora grafik AI.',
    });
  }
});

/**
 * Helper: safely resolve a data:image/* DataURL OR a local ./assets/... file path into Gemini inlineData.
 */
function resolveImageToInlinePart(
  source?: string
): { data: string; mimeType: string } | null {
  if (!source || typeof source !== 'string') return null;
  const b64Match = source.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (b64Match) {
    const mimeType = b64Match[1] === 'jpg' ? 'image/jpeg' : `image/${b64Match[1]}`;
    return { data: b64Match[2], mimeType };
  }
  if (source.startsWith('/')) {
    const publicRoot = path.resolve(__dirname, 'public');
    const srcAssetsRoot = path.resolve(__dirname, 'src', 'assets');
    const cleanedRel = source.replace(/^\/+/, '');
    const candidatePublic = path.resolve(publicRoot, cleanedRel);
    const candidateRoot = path.resolve(__dirname, cleanedRel);
    let chosenPath: string | null = null;
    if (candidatePublic.startsWith(publicRoot + path.sep) && fs.existsSync(candidatePublic)) {
      chosenPath = candidatePublic;
    } else if (candidateRoot.startsWith(srcAssetsRoot + path.sep) && fs.existsSync(candidateRoot)) {
      chosenPath = candidateRoot;
    }
    if (chosenPath && !chosenPath.endsWith('.svg')) {
      const ext = path.extname(chosenPath).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      return { data: fs.readFileSync(chosenPath).toString('base64'), mimeType };
    }
  }
  return null;
}

/**
 * AI Visual Pattern Recognition, 3D Figurine Auto-Designer & 5-7 Plush Catalog Sheet Extractor.
 * Recognizes the motif inside an uploaded garment/photo OR detects 5-7 plushies on a catalog sheet.
 */
app.post('/api/ai/analyze-catalog-and-design', async (req, res) => {
  try {
    const {
      imageDataUrl,
      mode,
      targetCategory,
      subModel,
      plushSizesCm,
      promptHint,
      brandColors,
    } = req.body as {
      imageDataUrl?: string;
      mode?: 'auto_product' | 'figurine_3d' | 'plush_catalog_sheet';
      targetCategory?: string;
      subModel?: string;
      plushSizesCm?: string[];
      promptHint?: string;
      brandColors?: { primary?: string; secondary?: string; accent?: string };
    };

    const imagePart = resolveImageToInlinePart(imageDataUrl);
    if (!imagePart) {
      res.status(400).json({ ok: false, message: 'Wgraj obraz PNG, JPG lub WebP do rozpoznania przez AI.' });
      return;
    }

    const analysisMode = mode || 'auto_product';
    const sizesNote = Array.isArray(plushSizesCm) && plushSizesCm.length > 0 ? plushSizesCm.join(', ') : '30 cm, 40 cm, 200 cm';

    const buildDefaultCatalogBears = () => [
      {
        label: 'Miś Kolekcjonerski #1 · River Obsidian',
        colorway: 'Matowa czerń i złoty haft',
        characterBio: 'Pluszak sztruksowy DCD z kieszonką NFC NTAG 424 w łapce.',
        xPct: 3,
        yPct: 6,
        wPct: 30,
        hPct: 43,
      },
      {
        label: 'Miś Kolekcjonerski #2 · Olive Tactical',
        colorway: 'Oliwka wojskowa i beżowy pysk',
        characterBio: 'Edycja terenowa z naszywką Crocodilia na piersi.',
        xPct: 35,
        yPct: 6,
        wPct: 30,
        hPct: 43,
      },
      {
        label: 'Miś Kolekcjonerski #3 · Savanna Sand',
        colorway: 'Piaskowy sztruks i złote przeszycia',
        characterBio: 'Limitowany miś kolekcjonerski z certyfikatem konopnym.',
        xPct: 67,
        yPct: 6,
        wPct: 30,
        hPct: 43,
      },
      {
        label: 'Miś Kolekcjonerski #4 · Delta Moss',
        colorway: 'Ciemna zieleń mchu i szew kontrastowy',
        characterBio: 'Seria Delta z wszytą metką PRODUCED IN EUROPE & USA.',
        xPct: 3,
        yPct: 52,
        wPct: 30,
        hPct: 43,
      },
      {
        label: 'Miś Kolekcjonerski #5 · Natural Hemp',
        colorway: 'Naturalne konopie i czarny haft DCD',
        characterBio: 'Ekologiczny pluszak z włókna konopnego.',
        xPct: 35,
        yPct: 52,
        wPct: 30,
        hPct: 43,
      },
      {
        label: 'Miś Kolekcjonerski #6 · Obsidian Gold VIP',
        colorway: 'Czerń i złota korona haftowana',
        characterBio: 'Wariant kolekcjonerski do 200 cm z paszportem DPP.',
        xPct: 67,
        yPct: 52,
        wPct: 30,
        hPct: 43,
      },
    ];

    const fallbackResult = {
      recognizedMotif:
        analysisMode === 'plush_catalog_sheet'
          ? 'Strona katalogowa kolekcji 6 pluszowych misiów DCD w różnych wariantach kolorystycznych.'
          : 'Rozpoznano główny emblemat i ornament z przesłanego zdjęcia produktu.',
      extractedDesignPrompt:
        promptHint?.trim() ||
        'Złoto-piaskowy emblemat kolekcjonerski inspirowany przesłanym wzorem w estetyce DCD DilloCrocodillo, czyste tło studyjne',
      figurine3dConcept:
        'Rzeźbiona figurka kolekcjonerska 3D (18 cm, bio-żywica matowy grafit + złote detale pancerza), z rozpoznanym motywem wtopionym na torsie i bazie NFC.',
      suggestedProductTitle:
        analysisMode === 'figurine_3d'
          ? 'Figurka Kolekcjonerska 3D · DCD Custom Sculpt'
          : analysisMode === 'plush_catalog_sheet'
          ? 'Kolekcja Pluszaków DCD 30 / 40 / 200 cm'
          : `DCD ${targetCategory || 'Projekt'} · ${subModel || 'Edycja Limitowana'}`,
      suggestedMaterials:
        analysisMode === 'figurine_3d'
          ? 'Bio-żywica kolekcjonerska matowa + akcenty mosiądzu + baza CNC NFC'
          : 'Włókno konopne 55% + bawełna organiczna / sztruks premium + metka NTAG 424',
      suggestedPricePln: analysisMode === 'figurine_3d' ? 289 : 249,
      detectedCatalogItems: analysisMode === 'plush_catalog_sheet' ? buildDefaultCatalogBears() : [],
    };

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        ok: true,
        mode: 'local_fallback',
        analysis: fallbackResult,
        isolatedMotifUrl: null,
        realisticRenderUrl: null,
      });
      return;
    }

    const ai = getGeminiClient();
    let analysis = { ...fallbackResult };

    try {
      const visionPrompt =
        analysisMode === 'plush_catalog_sheet'
          ? `Przeanalizuj dokładnie przesłany arkusz/zdjęcie katalogowe pluszaków/misiów.
1. Wykryj od 5 do 7 pojedynczych misiów/pluszaków widocznych na stronie. Dla każdego podaj nazwę, kolorystykę, krótki opis oraz dokładne znormalizowane współrzędne ramki [xPct, yPct, wPct, hPct] w procentach 0..100 (xPct = lewa krawędź %, yPct = górna krawędź %, wPct = szerokość %, hPct = wysokość %).
2. Zaproponuj wspólną nazwę kolekcji dla rozmiarów ${sizesNote} oraz materiał sztruksowo-konopny.
Wskazówka użytkownika: ${promptHint || 'brak'}`
          : `Przeanalizuj przesłane zdjęcie (np. zdjęcie koszulki z nadrukiem, grafiki lub wzoru).
1. Rozpoznaj dokładny WZÓR/MOTYW widoczny na grafice/ubraniu (ignoruj tło pokoju i pusty materiał koszulki, skup się na samym emblemacie/napisie/symbolu).
2. Napisz po angielsku bardzo precyzyjny prompt (extractedDesignPrompt) opisujący wyłącznie wyizolowany wzór/motyw tak, aby wygenerować z niego czystą grafikę lub przenieść go na realistyczny produkt 3D.
3. Zaproponuj projekt RZEŹBIONEJ FIGURKI 3D inspirowanej tym wzorem (figurine3dConcept), nazwę produktu (${targetCategory || 'produkt'}, model: ${subModel || 'standard'}), materiały i cenę w PLN.
Wskazówka użytkownika: ${promptHint || 'brak'}`;

      const visionRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: imagePart },
            { text: visionPrompt },
          ],
        },
        config: {
          systemInstruction:
            'Jesteś dyrektorem kreatywnym, projektantem zabawek 3D Art Toy oraz technologiem odzieży marki DCD · DilloCrocodillo. Analizujesz obrazy precyzyjnie i zwracasz czysty JSON po polsku (jedynie extractedDesignPrompt po angielsku). Nigdy nie dodawaj motywów granatów ani broni.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recognizedMotif: { type: Type.STRING },
              extractedDesignPrompt: { type: Type.STRING },
              figurine3dConcept: { type: Type.STRING },
              suggestedProductTitle: { type: Type.STRING },
              suggestedMaterials: { type: Type.STRING },
              suggestedPricePln: { type: Type.NUMBER },
              detectedCatalogItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    colorway: { type: Type.STRING },
                    characterBio: { type: Type.STRING },
                    xPct: { type: Type.NUMBER },
                    yPct: { type: Type.NUMBER },
                    wPct: { type: Type.NUMBER },
                    hPct: { type: Type.NUMBER },
                  },
                  required: ['label', 'colorway', 'characterBio', 'xPct', 'yPct', 'wPct', 'hPct'],
                },
              },
            },
            required: [
              'recognizedMotif',
              'extractedDesignPrompt',
              'figurine3dConcept',
              'suggestedProductTitle',
              'suggestedMaterials',
              'suggestedPricePln',
              'detectedCatalogItems',
            ],
          },
        },
      });

      if (visionRes.text) {
        const parsed = JSON.parse(visionRes.text) as typeof fallbackResult;
        analysis = {
          ...fallbackResult,
          ...parsed,
          detectedCatalogItems:
            analysisMode === 'plush_catalog_sheet' && (!parsed.detectedCatalogItems || parsed.detectedCatalogItems.length < 2)
              ? buildDefaultCatalogBears()
              : parsed.detectedCatalogItems || [],
        };
      }
    } catch {
      // Fall back cleanly to deterministic analysis
    }

    // Generate clean isolated motif artwork OR realistic 3D figurine / product render when key supports images
    let isolatedMotifUrl: string | null = null;
    let realisticRenderUrl: string | null = null;
    const primaryHex = brandColors?.primary || '#0B0A07';
    const accentHex = brandColors?.accent || '#DFB85B';

    if (analysisMode !== 'plush_catalog_sheet') {
      try {
        const motifRes = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: {
            parts: [
              { inlineData: imagePart },
              {
                text: `Extract and recreate ONLY the central print emblem/artwork motif seen in this photo onto a solid clean flat ${primaryHex} background (no T-shirt fabric, no room background, no hanger, centered isolated high-contrast graphic ready for textile printing and 3D sculpt embossing). Motif summary: ${analysis.extractedDesignPrompt}`,
              },
            ],
          },
          config: { imageConfig: { aspectRatio: '1:1' } },
        });

        for (const part of motifRes.candidates?.[0]?.content?.parts ?? []) {
          if (part.thought) continue;
          if (part.inlineData?.data) {
            const ext = (part.inlineData.mimeType || '').includes('jpeg') ? 'jpg' : 'png';
            const filename = `motif_iso_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.${ext}`;
            const outFile = path.resolve(aiAssetsDir, filename);
            if (outFile.startsWith(aiAssetsDir + path.sep)) {
              fs.writeFileSync(outFile, Buffer.from(part.inlineData.data, 'base64'));
              isolatedMotifUrl = `./assets/ai/${filename}`;
            }
            break;
          }
        }
      } catch {
        // Ignore if image generation quota unavailable
      }

      try {
        const isFigurine = analysisMode === 'figurine_3d' || targetCategory === 'figurki_3d';
        const renderPrompt = isFigurine
          ? `Photorealistic studio product photograph of a luxury designer 3D vinyl/bio-resin collector figurine (${analysis.figurine3dConcept}), standing on an anodized hexagonal obsidian NFC plinth, matte charcoal #141513 and brushed gold ${accentHex} finish, integrating the recognized motif (${analysis.extractedDesignPrompt}) sculpted directly into the chest armor/jacket of the character. Moody dark studio rim lighting, sharp 85mm product photography, ultra-realistic textures, NOT a flat 2D drawing.`
          : `Photorealistic commercial dark-studio product photograph of ${targetCategory || 'streetwear apparel'} (${subModel || 'regular cut'}) in matte obsidian/hemp fabric, featuring the recognized artwork (${analysis.extractedDesignPrompt}) realistically screen-printed/embroidered onto the garment with woven hemp DCD tag, dramatic studio lighting on #0B0A07 charcoal backdrop.`;

        const renderRes = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: {
            parts: [
              { inlineData: imagePart },
              { text: renderPrompt },
            ],
          },
          config: { imageConfig: { aspectRatio: '1:1' } },
        });

        for (const part of renderRes.candidates?.[0]?.content?.parts ?? []) {
          if (part.thought) continue;
          if (part.inlineData?.data) {
            const ext = (part.inlineData.mimeType || '').includes('jpeg') ? 'jpg' : 'png';
            const filename = `real_prod_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.${ext}`;
            const outFile = path.resolve(aiAssetsDir, filename);
            if (outFile.startsWith(aiAssetsDir + path.sep)) {
              fs.writeFileSync(outFile, Buffer.from(part.inlineData.data, 'base64'));
              realisticRenderUrl = `./assets/ai/${filename}`;
            }
            break;
          }
        }
      } catch {
        // Fallback to studio photographic composite on client
      }
    }

    res.json({
      ok: true,
      mode: isolatedMotifUrl || realisticRenderUrl ? 'gemini_live' : 'gemini_vision_analysis',
      analysis,
      isolatedMotifUrl,
      realisticRenderUrl,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd rozpoznawania wzoru / katalogu AI.',
    });
  }
});

/**
 * Point-Based Spot Correction Editor: applies text corrections to numbered X/Y pin markers on the artwork.
 */
app.post('/api/ai/spot-edit-graphic', async (req, res) => {
  try {
    const { imageDataUrl, prompt, markers, brandColors } = req.body as {
      imageDataUrl?: string;
      prompt?: string;
      markers?: Array<{ id: number; xPct: number; yPct: number; note: string }>;
      brandColors?: { primary?: string; secondary?: string; accent?: string };
    };

    const imagePart = resolveImageToInlinePart(imageDataUrl);
    if (!imagePart) {
      res.status(400).json({ ok: false, message: 'Brak obrazu bazowego do poprawek punktowych.' });
      return;
    }

    const markerList = Array.isArray(markers) ? markers : [];
    const markerSummary = markerList
      .map((m) => `Pin #${m.id} at (${Math.round(m.xPct)}% from left, ${Math.round(m.yPct)}% from top): "${(m.note || '').trim()}"`)
      .join('; ');

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        ok: true,
        mode: 'local_annotation',
        imageUrl: null,
        appliedSummary: markerSummary || prompt || 'Zapisano znaczniki korekty lokalnie.',
        message: 'Zapisano punkty poprawek lokalnie (do generacji pikselowej wymagany klucz Gemini Image).',
      });
      return;
    }

    const ai = getGeminiClient();
    const accentHex = brandColors?.accent || '#DFB85B';
    try {
      const editInstruction = `Perform precise spot image editing on the provided graphic while keeping unedited areas intact.
Spot marker instructions (normalized X% from left, Y% from top): ${markerSummary || 'No specific pins; apply global instruction'}.
Overall edit instruction: ${(prompt || 'Clean up background and sharpen motif edges in DCD gold/obsidian palette').slice(0, 450)}.
Brand accent reference: ${accentHex}. Strict rule: NO explosives or grenades.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [
            { inlineData: imagePart },
            { text: editInstruction },
          ],
        },
        config: { imageConfig: { aspectRatio: '1:1' } },
      });

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const ext = (part.inlineData.mimeType || '').includes('jpeg') ? 'jpg' : 'png';
          const filename = `spot_edit_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
          const outFile = path.resolve(aiAssetsDir, filename);
          if (outFile.startsWith(aiAssetsDir + path.sep)) {
            fs.writeFileSync(outFile, Buffer.from(part.inlineData.data, 'base64'));
            res.json({
              ok: true,
              mode: 'gemini_image',
              imageUrl: `./assets/ai/${filename}`,
              appliedSummary: markerSummary || prompt || 'Poprawiono zaznaczone punkty.',
            });
            return;
          }
        }
      }
    } catch {
      // Fall through cleanly
    }

    res.json({
      ok: true,
      mode: 'local_annotation',
      imageUrl: null,
      appliedSummary: markerSummary || prompt || 'Zapisano punkty poprawek.',
      message: 'Zapisano instrukcje punktowe (brak aktywnej kwoty modelu obrazów — użyj warstw/gumki do szybkiej korekty).',
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd edycji punktowej AI.',
    });
  }
});

/**
 * Realistic Studio Product Render Endpoint: generates a photorealistic product mockup for any category + subModel.
 */
app.post('/api/ai/realistic-product-mockup', async (req, res) => {
  try {
    const {
      artworkUrl,
      category,
      subModel,
      garmentColorName,
      garmentColorHex,
      placementZone,
      plushSizesCm,
      motifSummary,
    } = req.body as {
      artworkUrl?: string;
      category?: string;
      subModel?: string;
      garmentColorName?: string;
      garmentColorHex?: string;
      placementZone?: string;
      plushSizesCm?: string[];
      motifSummary?: string;
    };

    const artPart = resolveImageToInlinePart(artworkUrl);
    if (!process.env.GEMINI_API_KEY?.trim() || !artPart) {
      res.json({
        ok: true,
        mode: 'studio_composite',
        imageUrl: null,
        message: 'Renderowanie studyjne na bazie rzeczywistej fotografii DCD.',
      });
      return;
    }

    const ai = getGeminiClient();
    const cat = category || 'bluzy';
    const cut = subModel || 'standard';
    const colorDesc = `${garmentColorName || 'River Obsidian'} (${garmentColorHex || '#141513'})`;
    const sizesStr = Array.isArray(plushSizesCm) && plushSizesCm.length ? plushSizesCm.join('/') : '30/40/200 cm';

    const categorySceneMap: Record<string, string> = {
      koszulki: `heavyweight organic hemp-cotton streetwear T-shirt (${cut} fit) in ${colorDesc}, studio flat-lay / mannequin photography with realistic fabric folds and crisp screenprint of the provided motif on ${placementZone || 'chest'}`,
      bluzy: `heavyweight 480gsm organic hemp sweatshirt (${cut} style — ${cut.toLowerCase().includes('bez') ? 'crewneck without hood' : 'structured hood'}) in ${colorDesc}, luxury dark studio product photo with realistic embroidered/printed motif and woven DCD sleeve NFC label`,
      kurtki: `tactical streetwear jacket (${cut} style — windbreaker / bomber / transitional field jacket) in ${colorDesc}, photorealistic dark studio product photo with crisp embroidered patch of the provided motif and storm zipper details`,
      spodnie: `streetwear ${cut} pants (cargo / sweatpants / denim jeans) in ${colorDesc}, photorealistic studio flat-lay photography with articulated seams and embroidered motif patch on thigh pocket`,
      czapki: `structured ${cut} cap in ${colorDesc}, photorealistic dark studio product photograph with 3D raised embroidery of the provided motif on the front crown`,
      maskotki: `luxury corduroy-hemp collectible plush bear mascot (edition sizes ${sizesStr}) in ${colorDesc}, photorealistic studio product photo wearing stitched tactical vest/emblem featuring the provided motif and woven NFC tag`,
      figurki_3d: `photorealistic commercial product photograph of a high-end sculpted 3D vinyl/bio-resin Art Toy collector figurine (${cut}) standing on an anodized hexagonal NFC base, matte ${colorDesc} with brushed savanna gold accents, integrating the recognized motif from the reference artwork naturally sculpted onto its torso and insignia (NOT a flat pasted sticker)`,
    };

    const sceneDesc =
      categorySceneMap[cat] ||
      `photorealistic commercial dark-studio product photograph of ${cat} (${cut}) in ${colorDesc} for luxury streetwear brand DCD DilloCrocodillo featuring the provided motif cleanly applied on a matte charcoal #0B0A07 background`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [
            { inlineData: artPart },
            {
              text: `${sceneDesc}. Background: deep matte obsidian studio #0B0A07 with subtle warm rim light. Motif details: ${(motifSummary || 'DCD Crocodilia tactical crest').slice(0, 260)}. Strict rule: NO grenades or explosives. Ultra-realistic commercial photography.`,
            },
          ],
        },
        config: { imageConfig: { aspectRatio: '1:1' } },
      });

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const ext = (part.inlineData.mimeType || '').includes('jpeg') ? 'jpg' : 'png';
          const filename = `mockup_real_${cat}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.${ext}`;
          const outFile = path.resolve(aiAssetsDir, filename);
          if (outFile.startsWith(aiAssetsDir + path.sep)) {
            fs.writeFileSync(outFile, Buffer.from(part.inlineData.data, 'base64'));
            res.json({
              ok: true,
              mode: 'gemini_image',
              imageUrl: `./assets/ai/${filename}`,
            });
            return;
          }
        }
      }
    } catch {
      // Fall back to instant real-photo composite
    }

    res.json({
      ok: true,
      mode: 'studio_composite',
      imageUrl: null,
      message: 'Użyto studyjnego kompozytu fotograficznego DCD.',
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd renderowania rzeczywistego podglądu.',
    });
  }
});

/**
 * AI Catalog Agent (Cannabis Wear Batch Generator):
 * Accepts a series of uploaded graphics and generates a complete cohesive collection
 * across selected core categories (koszulki, bluzy, czapki) with unified visual effects.
 */
app.post('/api/ai/catalog-agent-generate', async (req, res) => {
  try {
    const {
      graphics,
      categories,
      collectionName,
      effectPreset,
      colorWayName,
      colorWayHex,
      hoodieCut,
      documentBrief,
      generateAiProductPhotos,
    } = req.body as {
      graphics?: Array<{ id: string; fileName: string; customLabel?: string; imageUrl: string }>;
      categories?: Array<'koszulki' | 'bluzy' | 'czapki'>;
      collectionName?: string;
      effectPreset?: 'cultivar_rack' | 'herb_grid' | 'tactical_capsule';
      colorWayName?: string;
      colorWayHex?: string;
      hoodieCut?: string;
      documentBrief?: string;
      generateAiProductPhotos?: boolean;
    };

    const safeGraphics = Array.isArray(graphics) ? graphics.slice(0, 12) : [];
    if (safeGraphics.length === 0) {
      res.status(400).json({ ok: false, message: 'Wgraj co najmniej jedną grafikę do serii Agenta Katalogowego.' });
      return;
    }

    const activeCats: Array<'koszulki' | 'bluzy' | 'czapki'> =
      Array.isArray(categories) && categories.length > 0
        ? categories.filter((c): c is 'koszulki' | 'bluzy' | 'czapki' =>
            c === 'koszulki' || c === 'bluzy' || c === 'czapki'
          )
        : ['koszulki', 'bluzy', 'czapki'];

    if (activeCats.length === 0) {
      res.status(400).json({ ok: false, message: 'Wybierz co najmniej jedną kategorię (Koszulki, Bluzy, Czapki).' });
      return;
    }

    const safeCollection = (collectionName || 'CULTIVAR SERIES // CANNABIS WEAR').trim().slice(0, 80);
    const safeColorName = (colorWayName || 'Off-White Tactical').trim();
    const safeColorHex = (colorWayHex || '#EDEAE2').trim();
    const safeHoodieCut = (hoodieCut || 'Z kapturem (Hoodie)').trim();
    const safeEffect = effectPreset || 'cultivar_rack';

    const DEFAULT_CULTIVAR_PALETTES = [
      { accentHex: '#6F9C3D', mood: 'Emerald Leaf & Heritage Gold' },
      { accentHex: '#7A4C8A', mood: 'Blackberry Royal Velvet' },
      { accentHex: '#B69D72', mood: 'Savanna Ivory & Cream Crest' },
      { accentHex: '#C96F28', mood: 'Amber Tangie Citrus' },
      { accentHex: '#3B6F9C', mood: 'Cobalt Frost Tactical' },
      { accentHex: '#8E2A3B', mood: 'Burgundy Reserve' },
    ];

    const cleanFileTitle = (fileName: string, idx: number, customLabel?: string) => {
      if (customLabel && customLabel.trim().length > 1) {
        return customLabel.trim().toUpperCase().slice(0, 40);
      }
      const base = fileName
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/^(slice_|graphic_|upload_|image_)/i, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      if (!base || /^[0-9a-f]{6,}$/i.test(base)) {
        const presetNames = ['JACK HERER', 'BLACKBERRY KUSH', 'WEDDING CAKE', 'TANGIE', 'SOUR DIESEL', 'OG KUSH', 'GRANDDADDY PURPLE', 'AMNESIA HAZE'];
        return presetNames[idx % presetNames.length];
      }
      return base.toUpperCase().slice(0, 40);
    };

    const buildFallbackItems = () =>
      safeGraphics.map((g, idx) => {
        const cultivarTitle = cleanFileTitle(g.fileName, idx, g.customLabel);
        const palette = DEFAULT_CULTIVAR_PALETTES[idx % DEFAULT_CULTIVAR_PALETTES.length];
        const shortSlug = cultivarTitle.replace(/[^A-Z0-9]/g, '').slice(0, 5) || `CV${idx + 1}`;
        return {
          graphicId: g.id,
          sourceImageUrl: g.imageUrl,
          cultivarTitle,
          backCrestHeadline: 'DILLOCROCODILLO',
          backBannerYear: 'EST. 2026',
          frontChestBadge: 'DCD',
          accentHex: palette.accentHex,
          moodSummary: `${palette.mood} · Kolekcja Cannabis Wear z herbem i tabliczką kolekcjonerską.`,
          products: activeCats.map((cat) => {
            const isTee = cat === 'koszulki';
            const isHoodie = cat === 'bluzy';
            const baseSku = `DC-${isTee ? 'TSH' : isHoodie ? 'BLZ' : 'CAP'}-${shortSlug}${idx + 1}`;
            const pricePln = isTee ? 200 : isHoodie ? (safeHoodieCut.toLowerCase().includes('bez') ? 320 : 380) : 200;
            const subCategory = isTee ? 'Oversize Boxy' : isHoodie ? safeHoodieCut : '6-Panel Haft 3D';
            const title = isTee
              ? `T-Shirt ${cultivarTitle} · Cultivar Series`
              : isHoodie
              ? `${safeHoodieCut.split('(')[0].trim()} ${cultivarTitle} · Cannabis Wear`
              : `Czapka ${cultivarTitle} · Haft Wypukły 3D`;
            const description = isTee
              ? `Koszulka kolekcjonerska (${safeColorName}) z serii ${safeCollection}. Przód: subtelny emblemat DCD na lewej piersi. Tył: duży nadruk ${cultivarTitle} w estetyce ${palette.mood} (sitodruk HD + metka konopna NFC).`
              : isHoodie
              ? `Bluza Heavyweight 520g (${subCategory}, ${safeColorName}) z serii ${safeCollection}. Przód: taktyczne logo DCD. Tył: pełny herb ${cultivarTitle} z certyfikatem konopnym i kieszenią NFC NTAG 424.`
              : `Czapka z daszkiem 6-Panel (${safeColorName}) z serii ${safeCollection}. Przód: wypukły haft 3D motywu ${cultivarTitle}. Tył: łukowy haft DILLOCROCODILLO 2026 + regulowane zapięcie metalowe.`;

            return {
              category: cat,
              subCategory,
              sku: baseSku.slice(0, 32),
              name: title.slice(0, 120),
              pricePln,
              description,
              techniqueNote: isTee
                ? 'Sitodruk wodny przód + pełny tył (bez nadprodukcji)'
                : isHoodie
                ? 'Haft 3D przód + Sitodruk / DTF tył · Gramatura 520g'
                : 'Haft Wypukły 3D przód + Haft tył „DILLOCROCODILLO 2026”',
              aiRenderUrl: null as string | null,
            };
          }),
        };
      });

    let items = buildFallbackItems();
    let engineMode = 'studio_catalog_composite';

    if (process.env.GEMINI_API_KEY?.trim()) {
      const ai = getGeminiClient();

      try {
        const visionParts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
        const graphicIndexNotes: string[] = [];

        safeGraphics.forEach((g, idx) => {
          const part = resolveImageToInlinePart(g.imageUrl);
          if (part) {
            visionParts.push({ inlineData: part });
          }
          graphicIndexNotes.push(
            `Grafika #${idx + 1} (id=${g.id}, plik="${g.fileName}", własnaNazwa="${g.customLabel || ''}")`
          );
        });

        visionParts.push({
          text: `Jesteś Agentem Katalogowym marki DCD DilloCrocodillo (Street Tactical System · Cannabis Wear · Cultivar Series).
Otrzymałeś serię ${safeGraphics.length} grafik: ${graphicIndexNotes.join(' | ')}.
Wybrane kategorie kolekcji: ${activeCats.join(', ')} (krój bluzy: ${safeHoodieCut}).
Kolor bazy kolekcji: ${safeColorName} (${safeColorHex}).
Nazwa kolekcji: ${safeCollection}. Efekt wizualny: ${safeEffect}.
${documentBrief ? `Wytyczne projektanta: ${documentBrief.slice(0, 700)}` : ''}

Dla KAŻDEJ z ${safeGraphics.length} grafik rozpoznaj motyw przewodni (odmiana / emblemat / zwierzę / symbol botaniczny), podaj nazwę serii/odmiany (cultivarTitle), wiodący kolor akcentu HEX (accentHex), krótki opis estetyki (moodSummary) oraz spójny tytuł/opis po polsku dla produktu w tej serii. Zachowaj kolejność 1..${safeGraphics.length}. Nigdy nie dodawaj motywów granatów ani broni.`,
        });

        const visionResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts: visionParts },
          config: {
            systemInstruction:
              'Jesteś starszym dyrektorem kreatywnym kolekcji odzieżowych DCD Cannabis Wear / Cultivar Series. Zwracasz czysty JSON dopasowujący serię grafik do gotowego katalogu odzieżowego (koszulki z przodem DCD i dużym tyłem, bluzy 520g oraz czapki z haftem 3D).',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  graphicId: { type: Type.STRING },
                  cultivarTitle: { type: Type.STRING },
                  accentHex: { type: Type.STRING },
                  moodSummary: { type: Type.STRING },
                  tshirtHeadline: { type: Type.STRING },
                  tshirtDesc: { type: Type.STRING },
                  hoodieHeadline: { type: Type.STRING },
                  hoodieDesc: { type: Type.STRING },
                  capHeadline: { type: Type.STRING },
                  capDesc: { type: Type.STRING },
                },
                required: [
                  'graphicId',
                  'cultivarTitle',
                  'accentHex',
                  'moodSummary',
                  'tshirtHeadline',
                  'tshirtDesc',
                  'hoodieHeadline',
                  'hoodieDesc',
                  'capHeadline',
                  'capDesc',
                ],
              },
            },
          },
        });

        if (visionResponse.text) {
          const parsed = JSON.parse(visionResponse.text) as Array<{
            graphicId?: string;
            cultivarTitle?: string;
            accentHex?: string;
            moodSummary?: string;
            tshirtHeadline?: string;
            tshirtDesc?: string;
            hoodieHeadline?: string;
            hoodieDesc?: string;
            capHeadline?: string;
            capDesc?: string;
          }>;

          items = items.map((baseItem, idx) => {
            const match = parsed.find((p) => p.graphicId === baseItem.graphicId) || parsed[idx];
            if (!match) return baseItem;
            const cultivarTitle = (
              safeGraphics[idx]?.customLabel?.trim() ||
              match.cultivarTitle ||
              baseItem.cultivarTitle
            )
              .toUpperCase()
              .slice(0, 42);

            return {
              ...baseItem,
              cultivarTitle,
              accentHex: /^#[0-9A-Fa-f]{6}$/.test(match.accentHex || '')
                ? match.accentHex!
                : baseItem.accentHex,
              moodSummary: match.moodSummary || baseItem.moodSummary,
              products: baseItem.products.map((prod) => {
                if (prod.category === 'koszulki') {
                  return {
                    ...prod,
                    name: (match.tshirtHeadline || prod.name).slice(0, 120),
                    description: (match.tshirtDesc || prod.description).slice(0, 600),
                  };
                }
                if (prod.category === 'bluzy') {
                  return {
                    ...prod,
                    name: (match.hoodieHeadline || prod.name).slice(0, 120),
                    description: (match.hoodieDesc || prod.description).slice(0, 600),
                  };
                }
                return {
                  ...prod,
                  name: (match.capHeadline || prod.name).slice(0, 120),
                  description: (match.capDesc || prod.description).slice(0, 600),
                };
              }),
            };
          });
          engineMode = 'gemini_catalog_vision';
        }
      } catch {
        // Retain deterministic fallback items cleanly
      }

      // Optional photorealistic AI renders per graphic x category when toggled by user
      if (generateAiProductPhotos) {
        const renderPromises: Array<Promise<void>> = [];
        items.forEach((item, idx) => {
          const srcPart = resolveImageToInlinePart(item.sourceImageUrl);
          if (!srcPart) return;
          item.products.forEach((prod) => {
            renderPromises.push(
              (async () => {
                try {
                  const catPrompt =
                    prod.category === 'koszulki'
                      ? `Photorealistic boutique apparel showcase of an ${safeColorName} (${safeColorHex}) heavyweight T-shirt hanging on a wooden hanger against a textured matte concrete studio wall (Cultivar Series aesthetic). Show front left-chest small "DCD" logo and large crisp back graphic integrating the provided illustration (${item.cultivarTitle}), with subtle brass nameplate underneath. High-detail commercial fashion photography.`
                      : prod.category === 'bluzy'
                      ? `Photorealistic dark concrete studio product photograph of a heavyweight 520gsm ${safeHoodieCut} sweatshirt in ${safeColorName} (${safeColorHex}), featuring small embroidered "DCD" emblem on front chest and the provided graphic (${item.cultivarTitle}) printed large on the back, woven hemp NFC sleeve label. Dramatic studio rim light.`
                      : `Photorealistic dark concrete studio product photograph showing front and rear views of a structured 6-panel tactical cap in ${safeColorName} (${safeColorHex}), featuring 3D raised embroidery of the central crocodile/botanical motif from the provided artwork on the front crown and curved embroidery "DILLOCROCODILLO 2026" on the back.`;

                  const imgRes = await ai.models.generateContent({
                    model: 'gemini-3.1-flash-lite-image',
                    contents: {
                      parts: [
                        { inlineData: srcPart },
                        {
                          text: `${catPrompt} Strict rule: NO explosives or grenades. Ultra-clean commercial catalog photo.`,
                        },
                      ],
                    },
                    config: { imageConfig: { aspectRatio: '1:1' } },
                  });

                  for (const part of imgRes.candidates?.[0]?.content?.parts ?? []) {
                    if (part.thought) continue;
                    if (part.inlineData?.data) {
                      const ext = (part.inlineData.mimeType || '').includes('jpeg') ? 'jpg' : 'png';
                      const fname = `cat_${prod.category}_${idx}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.${ext}`;
                      const out = path.resolve(aiAssetsDir, fname);
                      if (out.startsWith(aiAssetsDir + path.sep)) {
                        fs.writeFileSync(out, Buffer.from(part.inlineData.data, 'base64'));
                        prod.aiRenderUrl = `./assets/ai/${fname}`;
                        engineMode = 'gemini_catalog_image_live';
                      }
                      break;
                    }
                  }
                } catch {
                  // Leave aiRenderUrl null so frontend uses sharp Studio composite
                }
              })()
            );
          });
        });

        await Promise.all(renderPromises);
      }
    }

    res.json({
      ok: true,
      mode: engineMode,
      collectionName: safeCollection,
      effectPreset: safeEffect,
      colorWayName: safeColorName,
      colorWayHex: safeColorHex,
      items,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd Agenta Katalogowego kolekcji.',
    });
  }
});

/**
 * One-Click Multi-Workshop Collection Assembly Synchronizer (gemini-4-hydrogen).
 * Aligns color codes, thread HEX, seam offsets, NFC serial prefixes and BOM across separate sewing/label/accessory workshops.
 */
app.post('/api/ai/collection-assemble', async (req, res) => {
  try {
    const {
      collectionName,
      dropCode,
      conceptPrompt,
      linkedReptileCode,
      graphicUrl,
      garmentColorHex,
      placementZone,
      brandSpec,
      workshops,
    } = req.body as {
      collectionName?: string;
      dropCode?: string;
      conceptPrompt?: string;
      linkedReptileCode?: string;
      graphicUrl?: string;
      garmentColorHex?: string;
      placementZone?: string;
      brandSpec?: {
        brandCode?: string;
        printMethod?: string;
        materialBase?: string;
        ecoCertification?: string;
        stitchSpacingMm?: number;
        logoOffsetFromSeamMm?: number;
        dimensionTemplate?: string;
        primaryColorHex?: string;
        secondaryColorHex?: string;
        accentColorHex?: string;
        pantoneNotes?: string;
      };
      workshops?: Array<{
        workshopKey: string;
        workshopName: string;
        factoryPartner: string;
        providerKey: string;
        craftType: string;
        defaultCategory: string;
        defaultPricePln: number;
      }>;
    };

    const safeCol = (collectionName || 'DCD Delta Synchronized Drop').trim().slice(0, 80);
    const safeDrop = (dropCode || 'LOT-DCD-2026-03').trim().toUpperCase().slice(0, 32);
    const safePrompt = (conceptPrompt || 'Spójna kolekcja taktyczna DCD z chipem NFC i metką konopną').trim().slice(0, 500);
    const selectedWorkshops = Array.isArray(workshops) && workshops.length > 0 ? workshops : [];

    if (selectedWorkshops.length === 0) {
      res.status(400).json({ ok: false, message: 'Wybierz co najmniej jedną pracownię do montażu kolekcji.' });
      return;
    }

    const primaryHex = garmentColorHex || brandSpec?.primaryColorHex || '#0B0A07';
    const secondaryHex = brandSpec?.secondaryColorHex || '#E4CA86';
    const accentHex = brandSpec?.accentColorHex || '#DFB85B';
    const stitchMm = brandSpec?.stitchSpacingMm ?? 3.2;
    const offsetMm = brandSpec?.logoOffsetFromSeamMm ?? 18;
    const nfcPrefix = `NFC-${safeDrop.replace(/[^A-Z0-9]/g, '').slice(0, 12)}`;
    const certHash = `0xDCD${crypto
      .createHash('sha256')
      .update(`${safeCol}|${safeDrop}|${primaryHex}|${accentHex}|${offsetMm}|${Date.now()}`)
      .digest('hex')
      .slice(0, 40)}`;

    const buildFallbackAssembly = () => ({
      assemblyLotCode: safeDrop,
      collectionName: safeCol,
      unifiedColorRule: `Baza tkaniny ${primaryHex} · Nić/nadruk ${secondaryHex} · Akcent/haft ${accentHex} (Pantone: ${brandSpec?.pantoneNotes || 'River Obsidian / Savanna Gold'}, tolerancja ΔE < 1.0 we wszystkich pracowniach)`,
      unifiedSeamAndPlacementRule: `Ścieg ${stitchMm} mm · Odstęp grafiki/metki od szwu dokładnie ${offsetMm} mm · Strefa referencyjna: ${placementZone || 'front_chest'}`,
      unifiedNfcLabelBinding: `Wspólny prefiks serii ${nfcPrefix}-XXX · Chip NTAG 424 DNA przypisany 1:1 do partii ${safeDrop} i gada ${linkedReptileCode || 'DC-NIL-001'}`,
      ecoMaterialHarmony: brandSpec?.ecoCertification || 'GOTS + OEKO-TEX Standard 100 + European Hemp Origin',
      masterAssemblyHash: certHash,
      workshopSpecs: selectedWorkshops.map((w, idx) => {
        const skuCode = `DC-${safeDrop.slice(-4)}-${String(idx + 1).padStart(2, '0')}`;
        return {
          workshopKey: w.workshopKey,
          workshopName: w.workshopName,
          factoryPartner: w.factoryPartner,
          providerKey: w.providerKey,
          craftType: w.craftType,
          category: w.defaultCategory,
          productTitle: `${safeCol} · ${w.workshopName.split('(')[0].trim()}`,
          sku: skuCode,
          placementSpec: `${placementZone || 'Przód / Klatka'} · offset od szwu ${offsetMm} mm · wyrównanie osiowe względem metki ${nfcPrefix}`,
          stitchAndThreadSpec: `Ścieg ${stitchMm} mm · Nić barwiona pod ${secondaryHex} / ${accentHex} · wzorzec ${brandSpec?.printMethod || 'sitodruk'}`,
          colorMatchSpec: `Tkanina/Baza ${primaryHex} + Akcent ${accentHex} (ΔE ≤ 1.0 względem wzorca głównego ${safeDrop})`,
          labelAndNfcSync: `Wszyć/sparować metkę partii ${nfcPrefix} (odstęp ${offsetMm} mm) · Hash DPP: ${certHash.slice(0, 16)}...`,
          materials: brandSpec?.materialBase || 'Konopie 55% + Bawełna Organiczna 45% / Cordura Recyklingowana',
          qcTolerance: `Tolerancja wymiarowa ±2 mm · zgodność koloru i pozycjonowania z grafiką główną (${graphicUrl || 'studio-master'})`,
          retailPricePln: w.defaultPricePln,
        };
      }),
    });

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        ok: true,
        mode: 'local_fallback',
        assembly: buildFallbackAssembly(),
      });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Przygotuj zunifikowaną specyfikację montażową kolekcji "${safeCol}" (kod partii: ${safeDrop}) dla wielu osobnych pracowni i szwalni tak, aby bluzy, t-shirty, metki NFC, czapki i akcesoria szyte w RÓŻNYCH zakładach zgrywały się w 100% kolorem, nicią, pozycjonowaniem grafiki i kodowaniem NFC.
Koncept kolekcji: "${safePrompt}"
Gad patronowany: ${linkedReptileCode || 'DC-NIL-001'}
Strefa grafiki głównej: ${placementZone || 'front_chest'}
Parametry zablokowane marki: baza ${primaryHex}, piasek ${secondaryHex}, akcent ${accentHex}, ścieg ${stitchMm} mm, offset logo/metki od szwu ${offsetMm} mm, materiał ${brandSpec?.materialBase || 'konopie 55% + bawełna 45%'}, certyfikat ${brandSpec?.ecoCertification || 'OEKO-TEX + Hemp EU'}.
Lista pracowni do zgrania: ${JSON.stringify(selectedWorkshops)}

Zwróć JSON po polsku, w którym KAŻDA pracownia z listy ma własny wpis w workshopSpecs z dokładnym dopasowaniem do wspólnego LOT ${safeDrop} i prefiksu NFC ${nfcPrefix}.`,
        config: {
          systemInstruction:
            'Jesteś głównym technologiem produkcji i koordynatorem szwalni DCD · DilloCrocodillo. Tworzysz precyzyjne karty montażowe dla niezależnych pracowni (szwalnia bluz, pracownia metek NFC, pracownia akcesoriów) tak, aby gotowe elementy z różnych fabryk pasowały do siebie jak jeden produkt. Nigdy nie dodawaj motywów broni ani granatów.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              unifiedColorRule: { type: Type.STRING },
              unifiedSeamAndPlacementRule: { type: Type.STRING },
              unifiedNfcLabelBinding: { type: Type.STRING },
              ecoMaterialHarmony: { type: Type.STRING },
              workshopSpecs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    workshopKey: { type: Type.STRING },
                    productTitle: { type: Type.STRING },
                    sku: { type: Type.STRING },
                    placementSpec: { type: Type.STRING },
                    stitchAndThreadSpec: { type: Type.STRING },
                    colorMatchSpec: { type: Type.STRING },
                    labelAndNfcSync: { type: Type.STRING },
                    materials: { type: Type.STRING },
                    qcTolerance: { type: Type.STRING },
                    retailPricePln: { type: Type.NUMBER },
                  },
                  required: [
                    'workshopKey',
                    'productTitle',
                    'sku',
                    'placementSpec',
                    'stitchAndThreadSpec',
                    'colorMatchSpec',
                    'labelAndNfcSync',
                    'materials',
                    'qcTolerance',
                    'retailPricePln',
                  ],
                },
              },
            },
            required: [
              'unifiedColorRule',
              'unifiedSeamAndPlacementRule',
              'unifiedNfcLabelBinding',
              'ecoMaterialHarmony',
              'workshopSpecs',
            ],
          },
        },
      });

      const raw = response.text;
      if (!raw) throw new Error('Brak odpowiedzi AI dla montażu kolekcji.');
      const parsed = JSON.parse(raw) as {
        unifiedColorRule: string;
        unifiedSeamAndPlacementRule: string;
        unifiedNfcLabelBinding: string;
        ecoMaterialHarmony: string;
        workshopSpecs: Array<{
          workshopKey: string;
          productTitle: string;
          sku: string;
          placementSpec: string;
          stitchAndThreadSpec: string;
          colorMatchSpec: string;
          labelAndNfcSync: string;
          materials: string;
          qcTolerance: string;
          retailPricePln: number;
        }>;
      };

      const fallbackBase = buildFallbackAssembly();
      const mergedWorkshops = selectedWorkshops.map((w, idx) => {
        const aiRow = parsed.workshopSpecs?.find((r) => r.workshopKey === w.workshopKey);
        const fbRow = fallbackBase.workshopSpecs[idx];
        return {
          ...fbRow,
          ...(aiRow || {}),
          workshopKey: w.workshopKey,
          workshopName: w.workshopName,
          factoryPartner: w.factoryPartner,
          providerKey: w.providerKey,
          craftType: w.craftType,
          category: w.defaultCategory,
          retailPricePln: Math.max(49, Math.round(Number(aiRow?.retailPricePln) || w.defaultPricePln)),
        };
      });

      res.json({
        ok: true,
        mode: 'gemini_live',
        assembly: {
          assemblyLotCode: safeDrop,
          collectionName: safeCol,
          unifiedColorRule: parsed.unifiedColorRule || fallbackBase.unifiedColorRule,
          unifiedSeamAndPlacementRule:
            parsed.unifiedSeamAndPlacementRule || fallbackBase.unifiedSeamAndPlacementRule,
          unifiedNfcLabelBinding: parsed.unifiedNfcLabelBinding || fallbackBase.unifiedNfcLabelBinding,
          ecoMaterialHarmony: parsed.ecoMaterialHarmony || fallbackBase.ecoMaterialHarmony,
          masterAssemblyHash: certHash,
          workshopSpecs: mergedWorkshops,
        },
      });
    } catch {
      res.json({
        ok: true,
        mode: 'local_fallback',
        assembly: buildFallbackAssembly(),
      });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd montażu kolekcji AI.',
    });
  }
});

/**
 * Daily Supervisor & Social/POD Queue Agent (prepares drafts ONLY — requires Admin approval before publishing/sending).
 */
app.post('/api/agents/daily-supervisor', async (req, res) => {
  try {
    const { focusCollection, topProductName, topProductSku } = req.body as {
      focusCollection?: string;
      topProductName?: string;
      topProductSku?: string;
    };

    const col = focusCollection || 'DCD Street Tactical & T-shirty Haft 3D';
    const prodName = topProductName || 'Bluza Taktyczna Delta DCD';
    const sku = topProductSku || 'DC-HD-001';
    const todayStr = new Date().toISOString().slice(0, 10);

    const fallbackQueue = [
      {
        itemType: 'social_post',
        channel: 'Facebook Profil',
        title: `Prezentacja kolekcji ${col} (${prodName})`,
        content: `Nowy zrzut ${col} bez nadprodukcji — szyte w Europie na indywidualne zlecenie z włókna konopnego i chipem NFC DPP. Sprawdź w Marketplace DCD (${sku}). 12% zysku wspiera żyjące gady ZOO! #DilloCrocodillo #StreetTactical`,
        linkedSku: sku,
        marginPct: 46,
      },
      {
        itemType: 'social_post',
        channel: 'Grupy FB',
        title: `Post na grupy streetwear & militaria: ${prodName}`,
        content: `Szukasz ciężkiej bawełny i haftu 3D bez masówki? Krótka seria ${prodName} (${sku}) z weryfikacją NFC i certyfikatem ekologicznym. Produkcja na bieżąco POD bez magazynu. Kto testuje?`,
        linkedSku: sku,
        marginPct: 48,
      },
      {
        itemType: 'social_post',
        channel: 'TikTok',
        title: `Scenariusz rolki 15s: Skan NFC + Szwajcarska precyzja szwu`,
        content: `HOOK (0-3s): Zbliż telefon do metki w rękawie. TREŚĆ (3-12s): Każdy element ${prodName} otwiera cyfrowy paszport DPP i pokazuje witalność gada w ZOO. CTA (12-15s): Link w bio DCD Marketplace.`,
        linkedSku: sku,
        marginPct: 46,
      },
      {
        itemType: 'social_post',
        channel: 'Instagram',
        title: `Karuzela IG: Detale haftu 3D & sitodruku (${sku})`,
        content: `Slajd 1: ${prodName} na matowym graficie #090B09. Slajd 2: Zbliżenie na ścieg 3.2 mm i metkę PRODUCED IN EUROPE & USA. Slajd 3: Karta Phygital NFC. #DCD #StreetwearPL #Conservation`,
        linkedSku: sku,
        marginPct: 45,
      },
      {
        itemType: 'social_post',
        channel: 'X (Twitter)',
        title: `Wątek X: Zero-overproduction + Phygital DPP (${sku})`,
        content: `Model bez nadprodukcji DCD: 0 magazynu, szwalnia white-label EU na kliknięcie, certyfikowane konopie i 10-15% zysku z dropów dla Crocodilia w polskich ZOO. #Phygital #CrocodiliaOS`,
        linkedSku: sku,
        marginPct: 46,
      },
      {
        itemType: 'factory_order',
        channel: 'Szwalnia POD',
        title: `Zlecenie testowe bez MOQ · Partia ${sku}`,
        content: `Przygotowano dyspozycję white-label POD dla ${prodName} (${sku}): brak minimum nakładowego, marża netto 46%, automatyczna metka DCD i nadruk wodny / haft 3D. Wymaga akceptacji przed wysłaniem do szwalni.`,
        linkedSku: sku,
        marginPct: 46,
      },
    ];

    const fallbackTasks = [
      {
        category: 'urzad',
        title: `Weryfikacja limitu działalności nierejestrowanej (do 10 000 zł / kwartał)`,
        counterpart: 'Księgowość / Ewidencja uproszczona DCD',
        contactInfo: 'Ewidencja sprzedaży kwartalnej DCD · Daniel Leśniak (667 040 109)',
        summary: `Codzienne podsumowanie na dzień ${todayStr}: sprawdzenie sumy przychodu kwartalnego przed ewentualnym przekroczeniem progu 10 000 PLN.`,
        dueDate: todayStr,
        requiresPhysicalContact: true,
      },
      {
        category: 'partner_zoo_szwalnia',
        title: `Kontakt osobisty ws. wzorów haftu 3D i metek konopnych`,
        counterpart: 'Atelier Konopne Łódź / Partner ZOO',
        contactInfo: 'Telefon / spotkanie w szwalni (do potwierdzenia przez Twórcę)',
        summary: `Odbiór fizycznych próbek ściegu 3.2 mm oraz potwierdzenie zgody na wizerunek osobnika z herpetarium.`,
        dueDate: todayStr,
        requiresPhysicalContact: true,
      },
    ];

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({
        ok: true,
        mode: 'local_fallback',
        queueItems: fallbackQueue,
        personalTasks: fallbackTasks,
      });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Przygotuj dzienny pakiet szkiców dla Administratora DCD · DilloCrocodillo (bez nadprodukcji, szwalnia white-label bez MOQ, kolekcja: "${col}", flagowy produkt: "${prodName}" SKU ${sku}).
Zwróć JSON zawierający:
1) queueItems: 6 szkiców (po 1 dla kanałów: "Facebook Profil", "Grupy FB", "TikTok", "Instagram", "X (Twitter)" oraz 1 "Szwalnia POD").
2) personalTasks: 2 zadania wymagające kontaktu fizycznego lub spraw osobistych Twórcy (urząd / kontrola limitu 10 000 zł na kwartał / szwalnia / klient).`,
        config: {
          systemInstruction:
            'Jesteś agentem operacyjnym DCD Apparel & Publishing. Zawsze tworzysz wyłącznie szkice czekające na akceptację Administratora. Pisz konkretnie po polsku.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              queueItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemType: { type: Type.STRING },
                    channel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    linkedSku: { type: Type.STRING },
                    marginPct: { type: Type.NUMBER },
                  },
                  required: ['itemType', 'channel', 'title', 'content', 'linkedSku', 'marginPct'],
                },
              },
              personalTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    counterpart: { type: Type.STRING },
                    contactInfo: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    dueDate: { type: Type.STRING },
                    requiresPhysicalContact: { type: Type.BOOLEAN },
                  },
                  required: [
                    'category',
                    'title',
                    'counterpart',
                    'contactInfo',
                    'summary',
                    'dueDate',
                    'requiresPhysicalContact',
                  ],
                },
              },
            },
            required: ['queueItems', 'personalTasks'],
          },
        },
      });

      const raw = response.text;
      if (!raw) throw new Error('Brak odpowiedzi z Gemini.');
      const parsed = JSON.parse(raw) as {
        queueItems?: typeof fallbackQueue;
        personalTasks?: typeof fallbackTasks;
      };
      res.json({
        ok: true,
        mode: 'gemini_live',
        queueItems: parsed.queueItems?.length ? parsed.queueItems : fallbackQueue,
        personalTasks: parsed.personalTasks?.length ? parsed.personalTasks : fallbackTasks,
      });
    } catch {
      res.json({
        ok: true,
        mode: 'local_fallback',
        queueItems: fallbackQueue,
        personalTasks: fallbackTasks,
      });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd dziennego agenta operacyjnego.',
    });
  }
});

/**
 * External Sewing House / Foundry / POD Fulfillment Order Dispatcher (with SSRF guard & blockchain audit hash).
 */
app.post('/api/fulfillment/test-order', async (req, res) => {
  try {
    const { providerKey, partnerFactory, endpointUrl, authMode, authToken, payloadSummary } = req.body as {
      providerKey?: string;
      partnerFactory?: string;
      endpointUrl?: string;
      authMode?: 'none' | 'bearer_header' | 'api_key_header';
      authToken?: string;
      payloadSummary?: string;
    };

    const batchRef = `MNF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const blockchainHash = `0xDCD${crypto
      .createHash('sha256')
      .update(`${providerKey || 'pod'}|${partnerFactory || 'EU'}|${batchRef}|${payloadSummary || ''}`)
      .digest('hex')
      .slice(0, 40)}`;

    if (endpointUrl && endpointUrl.trim().length > 0) {
      const validatedUrl = await validateExternalHttpsUrl(endpointUrl.trim());
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'DilloCrocodillo-Manufaktura-API/1.0',
      };
      if (authToken && authToken.trim()) {
        if (authMode === 'bearer_header') headers['Authorization'] = `Bearer ${authToken.trim().slice(0, 512)}`;
        if (authMode === 'api_key_header') headers['X-API-Key'] = authToken.trim().slice(0, 512);
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const upstream = await fetch(validatedUrl.toString(), {
          method: 'POST',
          headers,
          body: JSON.stringify({ batchRef, providerKey, partnerFactory, payloadSummary, blockchainHash }),
          signal: controller.signal,
          redirect: 'error',
        });
        res.json({
          ok: upstream.ok,
          mode: 'live_api',
          batchRef,
          blockchainHash,
          message: upstream.ok
            ? `Wysłano zlecenie ${batchRef} do API dostawcy (HTTP ${upstream.status}).`
            : `Endpoint dostawcy odpowiedział kodem HTTP ${upstream.status}.`,
        });
        return;
      } finally {
        clearTimeout(timeout);
      }
    }

    res.json({
      ok: true,
      mode: 'sandbox_dispatch',
      batchRef,
      blockchainHash,
      message: `Wygenerowano specyfikację produkcyjną ${batchRef} w trybie sandbox (podpis blockchain ${blockchainHash.slice(0, 14)}...).`,
    });
  } catch (error) {
    res.status(400).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd wysyłki zlecenia do szwalni/odlewni.',
    });
  }
});

/**
 * Online payment session creation.
 * Supports Stripe REST API when STRIPE_SECRET_KEY is configured on server,
 * otherwise returns an explicit, verified test gateway session (never pretends to charge a real card).
 */
app.post('/api/payments/create-session', async (req, res) => {
  try {
    const { orderNumber, totalPln, paymentMethod, customerEmail } = req.body as {
      orderNumber?: string;
      totalPln?: number;
      paymentMethod?: string;
      customerEmail?: string;
    };

    if (
      !orderNumber ||
      typeof orderNumber !== 'string' ||
      typeof totalPln !== 'number' ||
      !Number.isFinite(totalPln) ||
      totalPln < 1 ||
      totalPln > 500000
    ) {
      res.status(400).json({ ok: false, message: 'Nieprawidłowe dane płatności.' });
      return;
    }

    const allowedMethods = new Set(['card', 'blik', 'p24', 'apple_pay']);
    const method = paymentMethod && allowedMethods.has(paymentMethod) ? paymentMethod : 'blik';
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();

    if (stripeKey) {
      const appUrl = process.env.APP_URL || 'http://localhost:3000';
      const bodyParams = new URLSearchParams();
      bodyParams.set('mode', 'payment');
      bodyParams.set('currency', 'pln');
      bodyParams.set('success_url', `${appUrl}/?payment=success&order=${encodeURIComponent(orderNumber)}`);
      bodyParams.set('cancel_url', `${appUrl}/?payment=cancel&order=${encodeURIComponent(orderNumber)}`);
      if (customerEmail && typeof customerEmail === 'string') {
        bodyParams.set('customer_email', customerEmail.slice(0, 160));
      }
      bodyParams.set('line_items[0][price_data][currency]', 'pln');
      bodyParams.set('line_items[0][price_data][unit_amount]', String(Math.round(totalPln * 100)));
      bodyParams.set('line_items[0][price_data][product_data][name]', `Zamówienie DilloCrocodillo ${orderNumber}`);
      bodyParams.set('line_items[0][quantity]', '1');

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: bodyParams.toString(),
      });

      if (stripeRes.ok) {
        const session = (await stripeRes.json()) as { id: string; url?: string };
        res.json({
          ok: true,
          mode: 'stripe_checkout',
          paymentRef: session.id,
          checkoutUrl: session.url || null,
          message: 'Utworzono sesję Stripe Checkout.',
        });
        return;
      }
    }

    // Transparent test gateway session (when STRIPE_SECRET_KEY is not configured)
    const token = crypto.randomBytes(6).toString('hex').toUpperCase();
    const methodCode = method.toUpperCase().replace('_', '');
    res.json({
      ok: true,
      mode: 'test_gateway',
      paymentRef: `TEST-${methodCode}-${token}`,
      checkoutUrl: null,
      message: 'Autoryzowano w trybie testowym bramki płatniczej (brak obciążenia karty).',
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd tworzenia sesji płatności.',
    });
  }
});

/**
 * Cryptographic SHA-256 DPP verification hash helper endpoint (also reproducible client-side via Web Crypto).
 */
app.post('/api/phygital/sign-dpp', (req, res) => {
  const { nfcUid, serialNumber, productSku, dropName } = req.body as {
    nfcUid?: string;
    serialNumber?: string;
    productSku?: string;
    dropName?: string;
  };
  if (!nfcUid || !serialNumber) {
    res.status(400).json({ ok: false, message: 'Brak wymaganych pól do podpisu DPP.' });
    return;
  }
  const canonical = `MTC-GRUPA|DILLOCROCODILLO|${String(nfcUid).trim().toUpperCase()}|${String(serialNumber).trim()}|${String(productSku || '').trim()}|${String(dropName || '').trim()}`;
  const hash = crypto.createHash('sha256').update(canonical).digest('hex');
  res.json({ ok: true, dppHash: `sha256:${hash}` });
});

/**
 * AI Partnership Letters & Global API Key / Consent Generator (Zoos, Research Institutes, Foundations).
 */
app.post('/api/agents/partnership-letters', async (req, res) => {
  try {
    const {
      organizationName,
      organizationType,
      countryScope,
      targetContact,
      documentPurpose,
      language,
      targetSpecies,
      customInstructions,
    } = req.body as {
      organizationName?: string;
      organizationType?: string;
      countryScope?: string;
      targetContact?: string;
      documentPurpose?: string;
      language?: 'pl' | 'en' | 'pl_en';
      targetSpecies?: string;
      customInstructions?: string;
    };

    const org = (organizationName || 'Partner ZOO / Instytut Badawczy').trim().slice(0, 140);
    const orgType = (organizationType || 'Ogród Zoologiczny / Ośrodek Badawczy').trim();
    const country = (countryScope || 'Global / Europa').trim();
    const contact = (targetContact || 'Dział Współpracy i Kuratorstwa Gadów').trim();
    const purpose = (documentPurpose || 'api_key_and_consent').trim();
    const lang = language === 'en' || language === 'pl_en' ? language : 'pl';
    const species = (targetSpecies || 'Crocodylia (Krokodyle, Kajmany, Aligatory, Gawiale)').trim();
    const extra = (customInstructions || '').trim().slice(0, 400);

    const buildFallbackLetter = () => {
      const refNo = `DCD-DOC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 899)}`;
      if (lang === 'en') {
        return {
          subject: `[${refNo}] Partnership Request: API Telemetry Key & Conservation Media Consent — ${org}`,
          body: `Ref: ${refNo} | Date: ${new Date().toISOString().slice(0, 10)}\nTo: ${org} (${country})\nAttn: ${contact}\n\nDear Directors and Curators,\n\nWe are contacting you on behalf of DCD · DilloCrocodillo (MTC Grupa), an international conservation, telemetry, and Digital Product Passport (DPP) platform dedicated exclusively to the order Crocodilia (${species}).\n\nPurpose of this official application (${purpose}):\n1. Read-only API Key / Telemetry Endpoint access (or Species360 / GBIF / ZIMS summary feed) to showcase verified ex-situ/in-situ care updates with strict conservation-first security delays.\n2. Official non-exclusive consent to credit ${org} as partner institution and assign 10–15% net patronage revenue from Digital Guardian Passes and DCD collections to verified reptile welfare.\n${extra ? `\nAdditional note: ${extra}\n` : ''}\nWe remain at your full disposal for a formal MoU and data-protection addendum.\n\nRespectfully,\nDaniel Leśniak — Founder, DCD · DilloCrocodillo (MTC Grupa)\nTel: +48 667 040 109 | Portal: https://dillocrocodillo.org`,
          keyChecklist: [
            'Wniosek o klucz API tylko do odczytu (READ-ONLY) z zachowaniem opóźnienia ochronnego',
            'Zgoda wizerunkowa i atrybucja instytucji w Atlasie ZOO DCD',
            'Deklaracja 10–15% wsparcia patronackiego na ochronę Crocodilia',
          ],
          recommendedAction: 'Wyślij e-mail lub zapisz w dokumentacji i oznacz status jako Wysłane.',
        };
      }

      const bilingSuffix =
        lang === 'pl_en'
          ? `\n\n--- ENGLISH SUMMARY FOR GLOBAL PARTNERS ---\nRef: ${refNo} | DCD · DilloCrocodillo (MTC Grupa) formally requests a read-only telemetry API key and non-exclusive educational image/credit consent for ${org} (${species}), coupled with 10–15% conservation patronage allocation. Contact: Daniel Leśniak (+48 667 040 109).`
          : '';

      return {
        subject: `[${refNo}] Wniosek o współpracę, zgodę wizerunkową i klucz API (${org})`,
        body: `Znak pisma: ${refNo} | Data: ${new Date().toISOString().slice(0, 10)}\nAdresat: ${org} (${orgType} · ${country})\nDo rąk: ${contact}\n\nSzanowna Dyrekcjo oraz Zespole Kuratorski,\n\nW imieniu platformy przyrodniczo-technologicznej DCD · DilloCrocodillo (MTC Grupa) zwracamy się z oficjalnym wnioskiem o przystąpienie ${org} do globalnej sieci partnerskiej ochrony i edukacji rzędu Crocodilia (${species}).\n\nZakres niniejszego wniosku (${purpose}):\n1. Pozyskanie klucza API / kanału odczytu danych (READ-ONLY) lub integracji z bazą Species360 / GBIF / iNaturalist z pełnym poszanowaniem zasad ochrony gatunków (maskowanie dokładnych koordynatów in-situ i opóźnienie publikacji).\n2. Udzielenie zgody na prezentację danych edukacyjnych oraz wskazanie ${org} jako Oficjalnego Partnera w Atlasie ZOO & Gatunki wraz z programem Opiekunów Cyfrowych (przekazanie 10–15% marży patronackiej na wybrane gady).\n3. Możliwość współtworzenia projektów badawczych, transmisji edukacyjnych oraz wspólnych certyfikatów Phygital DPP.\n${extra ? `\nUwagi szczegółowe: ${extra}\n` : ''}\nProsimy o informację zwrotną lub przekazanie kontaktu do działu IT / edukacji celem podpisania bezpłatnego porozumienia partnerskiego.${bilingSuffix}\n\nZ poważaniem,\nDaniel Leśniak — Twórca DCD · DilloCrocodillo (MTC Grupa)\nTel.: +48 667 040 109`,
        keyChecklist: [
          'Zabezpieczono klauzulę READ-ONLY i ochronę wrażliwych danych lokalizacji',
          'Zawarto zapis o wsparciu patronackim 10–15% dla osobników placówki',
          'Gotowe do wysyłki globalnej (PL / EN / Dwujęzyczne)',
        ],
        recommendedAction: 'Zapisz pismo w dokumentacji DCD i wyślij do podmiotu.',
      };
    };

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({ ok: true, mode: 'local_fallback', letter: buildFallbackLetter() });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Napisz oficjalne, profesjonalne pismo / wniosek partnerski w imieniu platformy DCD · DilloCrocodillo (MTC Grupa, twórca Daniel Leśniak, tel. +48 667 040 109) do podmiotu: "${org}" (typ: ${orgType}, zasięg/kraj: ${country}, kontakt: ${contact}).
Cel pisma: ${purpose}. Gatunki docelowe: ${species}. Język pisma: ${lang === 'en' ? 'wyłącznie angielski (global formal)' : lang === 'pl_en' ? 'polski z pełnym tłumaczeniem/streszczeniem angielskim' : 'polski formalny'}.
Dodatkowe wytyczne: "${extra || 'pozyskanie zgody na publikację/wizerunek oraz klucza API do odczytu danych osobników i przyłączenie do rozwoju platformy'}".`,
        config: {
          systemInstruction:
            'Jesteś dyplomatą ds. partnerstw naukowych i prawnikiem ds. współpracy z ogrodami zoologicznymi, instytutami badawczymi i fundacjami przyrodniczymi na świecie. Zwracaj precyzyjny, elegancki dokument gotowy do wysłania.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
              keyChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendedAction: { type: Type.STRING },
            },
            required: ['subject', 'body', 'keyChecklist', 'recommendedAction'],
          },
        },
      });
      const raw = response.text;
      if (!raw) throw new Error('Brak treści pisma AI.');
      const parsed = JSON.parse(raw) as ReturnType<typeof buildFallbackLetter>;
      res.json({ ok: true, mode: 'gemini_live', letter: parsed });
    } catch {
      res.json({ ok: true, mode: 'local_fallback', letter: buildFallbackLetter() });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd generatora pism partnerskich.',
    });
  }
});

/**
 * One-Click Batch Documentation Generator for ALL Entities Found Across Platform Systems.
 */
app.post('/api/agents/partnership-batch', async (req, res) => {
  try {
    const { entities, documentPurpose, language, sharedTermsNote } = req.body as {
      entities?: Array<{
        id: string;
        name: string;
        entityKind: string;
        country: string;
        region?: string;
        contactChannel: string;
        suggestedEndpoint?: string;
        targetSpecies?: string;
      }>;
      documentPurpose?: string;
      language?: 'pl' | 'en' | 'pl_en';
      sharedTermsNote?: string;
    };

    const list = Array.isArray(entities) ? entities.slice(0, 60) : [];
    if (list.length === 0) {
      res.status(400).json({ ok: false, message: 'Brak podmiotów w systemie do przygotowania dokumentacji.' });
      return;
    }

    const batchId = `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const lang = language === 'en' || language === 'pl_en' ? language : 'pl';
    const purpose = (documentPurpose || 'api_key_request').trim();
    const terms = (sharedTermsNote || 'Współpraca globalna DCD: zgoda wizerunkowa + klucz API READ-ONLY + 10–15% wsparcia na ochronę Crocodilia.').trim();

    const documents = list.map((ent, idx) => {
      const docRef = `${batchId}-${String(idx + 1).padStart(2, '0')}`;
      const isGlobal =
        lang === 'en' ||
        (lang === 'pl_en' && !ent.country.toLowerCase().includes('polsk'));
      const speciesStr = ent.targetSpecies || 'Crocodylia';
      const subject = isGlobal
        ? `[${docRef}] DCD Global Conservation & API Key Application — ${ent.name}`
        : `[${docRef}] Oficjalny Wniosek DCD o Zgodę, Partnerstwo i Klucz API — ${ent.name}`;

      const bodyContent = isGlobal
        ? `DOC ID: ${docRef} | BATCH: ${batchId}\nDATE: ${new Date().toISOString().slice(0, 10)}\nTO: ${ent.name} (${ent.entityKind} · ${ent.country})\nCONTACT/CHANNEL: ${ent.contactChannel || 'Official Partnership Office'}\nENDPOINT CANDIDATE: ${ent.suggestedEndpoint || 'To be assigned'}\nSPECIES FOCUS: ${speciesStr}\n\nDear Partners,\n\nDCD · DilloCrocodillo (MTC Grupa) formally invites ${ent.name} to connect with our global Crocodilia telemetry, education and Digital Guardian platform.\n\nScope & Mutual Terms:\n- ${terms}\n- Read-only telemetry / media attribution consent & verified conservation badge.\n- Automatic security blur & publication delay for sensitive habitats.\n\nFounder Contact: Daniel Leśniak | Tel: +48 667 040 109 | Email: rec.global2@gmail.com`
        : `ZNAK DOKUMENTACJI: ${docRef} | PAKIET: ${batchId}\nDATA: ${new Date().toISOString().slice(0, 10)}\nADRESAT: ${ent.name} (${ent.entityKind} · ${ent.country})\nKANAŁ KONTAKTU: ${ent.contactChannel || 'Sekretariat / Dział Współpracy'}\nDOCELOWY ENDPOINT API: ${ent.suggestedEndpoint || 'Do ustalenia po nadaniu klucza'}\nGATUNKI DOCELOWE: ${speciesStr}\n\nSzanowni Państwo,\n\nPlatforma DCD · DilloCrocodillo (MTC Grupa) przesyła kompletny wniosek dokumentacyjny o przyłączenie ${ent.name} do sieci partnerskiej oraz o udostępnienie klucza API i zgody na prezentację danych edukacyjnych.\n\nWarunki współpracy:\n- ${terms}\n- Bezpieczny tryb READ-ONLY z pełną atrybucją instytucji oraz wsparciem patronackim 10–15%.\n- Pełna zgodność z wytycznymi CITES/IUCN i ochroną lokalizacji wrażliwych.\n\nKontakt bezpośredni: Daniel Leśniak | Tel.: +48 667 040 109 | E-mail: rec.global2@gmail.com`;

      return {
        entityId: ent.id,
        docRef,
        organizationName: ent.name,
        countryScope: ent.country,
        contactTarget: ent.contactChannel || ent.suggestedEndpoint || 'Sekretariat / Dział API',
        recordType:
          ent.entityKind.toLowerCase().includes('fundacj') || ent.entityKind.toLowerCase().includes('instytut')
            ? 'research_foundation'
            : purpose === 'zoo_consent'
            ? 'zoo_consent'
            : 'api_key_request',
        subject: subject.slice(0, 178),
        bodyContent: bodyContent.slice(0, 3900),
      };
    });

    res.json({
      ok: true,
      batchId,
      totalPrepared: documents.length,
      documents,
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd przygotowania masowej dokumentacji.',
    });
  }
});

/**
 * Agent Prawo, Księgowość & Strategia Reklamowa.
 */
app.post('/api/agents/legal-accounting-strategy', async (req, res) => {
  try {
    const {
      ordersRevenuePln,
      ordersCount,
      activeProductsCount,
      reptilesCount,
      mediaLicensesCount,
      businessForm,
      questionFocus,
    } = req.body as {
      ordersRevenuePln?: number;
      ordersCount?: number;
      activeProductsCount?: number;
      reptilesCount?: number;
      mediaLicensesCount?: number;
      businessForm?: string;
      questionFocus?: string;
    };

    const rev = Number(ordersRevenuePln) || 0;
    const ordCount = Number(ordersCount) || 0;
    const prodCount = Number(activeProductsCount) || 0;
    const repCount = Number(reptilesCount) || 0;
    const licCount = Number(mediaLicensesCount) || 0;
    const form = (businessForm || 'Działalność nierejestrowana / przejście na JDG PL').trim();
    const focus = (questionFocus || 'Kompleksowy audyt prawa, księgowości i strategii reklamowej').trim();

    const buildFallbackBrief = () => ({
      legalSummary: `Audyt prawny DCD (${form}): ${licCount} aktywnych zgód mediowych dla ${repCount} gadów. Wymagana każdorazowa zgoda ZOO przed komercyjnym użyciem zdjęć konkretnych osobników, klauzula RODO dla profili społecznościowych i zachowanie zasady Conservation-First (blur in-situ). Znakowanie produktów tekstem PRODUCED IN EUROPE & USA wyłącznie zgodnie z rzeczywistą pracownią POD.`,
      accountingTaxStatus: `Przychód zarejestrowany: ${rev.toLocaleString('pl-PL')} PLN (${ordCount} zamówień, ${prodCount} aktywnych SKU). Przy działalności nierejestrowanej kontroluj kwartalny/miesięczny limit przychodu należnego (do 10 000 PLN/kwartał wg weryfikacji ewidencji) oraz ewidencjonuj osobno datki na cele statutowe/twórcze (BLIK/przelew z regulaminem datku) i przychód ze sprzedaży Marketplace (paragon/rachunek uproszczony lub FV przy JDG).`,
      advertisingStrategySummary: `Strategia reklamowa pod ${focus}: 45% budżetu w wideo organiczno-reklamowe (TikTok/Reels pokazujące skan metki NFC -> paszport DPP gada), 35% w Meta Ads kierowane do pasjonatów streetwearu/militariów/herpetologii, 20% w partnerstwa B2B z ogrodami ZOO i markami outdoor/eco.`,
      legalChecklist: [
        'Oddzielna ewidencja przychodu Marketplace vs. dobrowolnych datków na wsparcie projektu',
        'Aktualne zgody wizerunkowe ZOO oraz licencje CC-BY w rejestrze mediaLicenses',
        'Regulamin sklepu, zwroty 14 dni dla konsumenta (wyjątek: produkty personalizowane/NFC na zamówienie)',
        'Polityka prywatności RODO obejmująca profile społecznościowe i czat DCD',
      ],
      accountingChecklist: [
        `Bieżąca kontrola limitu przychodu (${rev.toLocaleString('pl-PL')} PLN) i ewidencja sprzedaży dziennej`,
        'Dokumentowanie kosztów szwalni POD (faktury od Atelier/Manufaktur) pod przyszłe rozliczenie podatkowe',
        'Wyodrębnienie 10–15% alokacji patronackiej na rzecz ogrodów ZOO jako kosztów/darowizn celowych',
      ],
      strategicAdChannels: [
        { channel: 'Meta Ads (FB + IG)', objective: 'Konwersja na dropy odzieży z tagiem NFC', budgetSharePct: 35, kpiNote: 'ROAS > 3.2x · CTR > 2.1%' },
        { channel: 'TikTok & Reels', objective: 'Viralowe demo skanu NFC i kart krokodyli', budgetSharePct: 40, kpiNote: 'Koszt 1000 wyświetleń < 6 PLN' },
        { channel: 'Google Search & Shopping', objective: 'Ruch na frazy streetwear tactical + karty NFC', budgetSharePct: 15, kpiNote: 'CPC < 1.10 PLN' },
        { channel: 'Partnerstwa ZOO & PR', objective: 'Wspólne akcje edukacyjne i patronaty', budgetSharePct: 10, kpiNote: 'Pozyskanie min. 2 nowych ZOO / mies.' },
      ],
      recommendedTasks: [
        {
          category: 'urzad',
          title: 'Przegląd księgowy progu przychodu i ewidencji datków BLIK',
          counterpart: 'Księgowość DCD / Ewidencja uproszczona',
          summary: `Sprawdzenie zestawienia przychodu (${rev} PLN) oraz rozdzielenia darowizn od sprzedaży Marketplace.`,
        },
        {
          category: 'partner_zoo_szwalnia',
          title: 'Weryfikacja załączników licencyjnych ZOO przed kampanią reklamową',
          counterpart: 'Dział Prawny / Kuratorzy ZOO',
          summary: 'Potwierdzenie zgód wizerunkowych przed uruchomieniem płatnych kreacji Meta/TikTok.',
        },
      ],
    });

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({ ok: true, mode: 'local_fallback', brief: buildFallbackBrief() });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Przeprowadź analizę jako Agent Prawo, Księgowość i Strateg Reklamowy dla polskiej platformy e-commerce + conservation DCD · DilloCrocodillo (MTC Grupa).
Dane bieżące: przychód z zamówień=${rev} PLN, liczba zamówień=${ordCount}, aktywne produkty=${prodCount}, osobniki w bazie=${repCount}, licencje mediowe=${licCount}.
Forma prawna/etap: ${form}. Pytanie/cel użytkownika: "${focus}".`,
        config: {
          systemInstruction:
            'Jesteś starszym doradcą ds. prawa polskiego/UE, księgowości e-commerce (w tym działalności nierejestrowanej i JDG, RODO, prawa autorskiego, CITES) oraz strategiem reklamowym marek streetwear & conservation. Pisz konkretnie i praktycznie po polsku.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              legalSummary: { type: Type.STRING },
              accountingTaxStatus: { type: Type.STRING },
              advertisingStrategySummary: { type: Type.STRING },
              legalChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              accountingChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
              strategicAdChannels: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    channel: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    budgetSharePct: { type: Type.NUMBER },
                    kpiNote: { type: Type.STRING },
                  },
                  required: ['channel', 'objective', 'budgetSharePct', 'kpiNote'],
                },
              },
              recommendedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    counterpart: { type: Type.STRING },
                    summary: { type: Type.STRING },
                  },
                  required: ['category', 'title', 'counterpart', 'summary'],
                },
              },
            },
            required: [
              'legalSummary',
              'accountingTaxStatus',
              'advertisingStrategySummary',
              'legalChecklist',
              'accountingChecklist',
              'strategicAdChannels',
              'recommendedTasks',
            ],
          },
        },
      });
      const raw = response.text;
      if (!raw) throw new Error('Brak analizy AI.');
      res.json({ ok: true, mode: 'gemini_live', brief: JSON.parse(raw) });
    } catch {
      res.json({ ok: true, mode: 'local_fallback', brief: buildFallbackBrief() });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd agenta Prawo i Księgowość.',
    });
  }
});

/**
 * Daily Global Discovery Sync Agent: Checks & finds new individual crocodiles, zoos, research institutes & foundations.
 */
app.post('/api/agents/daily-discovery-sync', async (req, res) => {
  try {
    const { scope, existingCodes } = req.body as {
      scope?: string;
      existingCodes?: string[];
    };

    const existingSet = new Set((existingCodes || []).map((c) => c.toUpperCase()));
    const todayStr = new Date().toISOString().slice(0, 10);
    const seedNum = Math.floor(400 + Math.random() * 490);
    const makeUniqueCode = (prefix: string, n: number) => {
      let c = `${prefix}-${n}`;
      while (existingSet.has(c)) c = `${prefix}-${n + Math.floor(Math.random() * 90 + 10)}`;
      existingSet.add(c);
      return c;
    };

    const buildFallbackSync = () => ({
      checkedAt: new Date().toISOString(),
      dailySyncReport: `Codzienna weryfikacja (${todayStr} · zakres: ${scope || 'Świat, Polska, Ośrodki Badawcze'}): wykryto 3 nowe osobniki Crocodilia gotowe do dodania na mapę live oraz 4 nowe instytucje partnerskie (ogrody ZOO, fundacje i ośrodki badawcze).`,
      newSpecimens: [
        {
          code: makeUniqueCode('DC-GAV', seedNum),
          name: 'Ganga-V',
          speciesPl: 'Gawial gangesowy',
          speciesLatin: 'Gavialis gangeticus',
          speciesGroup: 'gawiale',
          habitatType: 'ex-situ',
          institutionName: 'Zoo Praha — Pavilon Čambal',
          country: 'Czechy',
          regionLabel: 'Praga, Europa Środkowa',
          lat: 50.1169,
          lng: 14.4061,
          citesStatus: 'CITES I',
          shortSummary: 'Samiec gawiala objęty europejskim programem EEP ochrony krytycznie zagrożonych osobników.',
        },
        {
          code: makeUniqueCode('DC-CAI', seedNum + 1),
          name: 'Orinoco-Atlas',
          speciesPl: 'Krokodyl orinokański',
          speciesLatin: 'Crocodylus intermedius',
          speciesGroup: 'krokodyle',
          habitatType: 'in-situ',
          institutionName: 'Fundación Omacha / Orinoco Reserve',
          country: 'Kolumbia',
          regionLabel: 'Basen Orinoko (obszar chroniony blur)',
          lat: 4.5709,
          lng: -69.5,
          citesStatus: 'CITES I',
          shortSummary: 'Młody osobnik monitorowany telemetrycznie przez stację badawczą w basenie rzeki Orinoko.',
        },
        {
          code: makeUniqueCode('DC-SIN', seedNum + 2),
          name: 'Yangtze-Kai',
          speciesPl: 'Aligator chiński',
          speciesLatin: 'Alligator sinensis',
          speciesGroup: 'aligatory',
          habitatType: 'ex-situ',
          institutionName: 'Wuhu Alligator Research Reserve',
          country: 'Chiny',
          regionLabel: 'Anhui Research Center',
          lat: 30.952,
          lng: 118.38,
          citesStatus: 'CITES I',
          shortSummary: 'Osobnik z programu reintrodukcji i monitoringu genetycznego gatunku krytycznie zagrożonego.',
        },
      ],
      newInstitutions: [
        {
          institutionName: 'IUCN SSC Crocodile Specialist Group (CSG) — Regional Desk',
          country: 'Szwajcaria / Global',
          habitatType: 'wildlife',
          targetSpecies: 'Wszystkie 27 gatunków Crocodylia',
          apiReadinessNote: 'Globalna sieć naukowców i fundacji ochrony krokodyli — kandydat do wymiany raportów statusu i patronatów.',
          suggestedEndpoint: 'https://www.iucncsg.org/api/status-reports',
          contactChannel: 'csg@iucncsg.org',
        },
        {
          institutionName: 'Zoo Praha — Pavilon Čambal (Gharial Center)',
          country: 'Czechy',
          habitatType: 'zoo',
          targetSpecies: 'Gavialis gangeticus (Gawial gangesowy)',
          apiReadinessNote: 'Wiodący europejski ośrodek hodowli gawiali z gotową dokumentacją edukacyjną ZIMS/Species360.',
          suggestedEndpoint: 'https://www.zoopraha.cz/api/expedition-telemetry',
          contactChannel: 'pr@zoopraha.cz',
        },
        {
          institutionName: 'St. Augustine Alligator Farm Zoological Park',
          country: 'USA',
          habitatType: 'zoo',
          targetSpecies: 'Wszystkie znane gatunki Crocodilia (ex-situ)',
          apiReadinessNote: 'Jedyna placówka posiadająca niemal pełne spektrum gatunków rzędu Crocodylia na potrzeby badań i edukacji.',
          suggestedEndpoint: 'https://www.alligatorfarm.com/api/crocodilia-catalog',
          contactChannel: 'education@alligatorfarm.com',
        },
        {
          institutionName: 'Fundacja & Ośrodek Herpetologii Tropikalnej (Amazonia Research)',
          country: 'Peru / Ameryka Południowa',
          habitatType: 'wildlife',
          targetSpecies: 'Melanosuchus niger & Paleosuchus trigonatus',
          apiReadinessNote: 'Fundacja terenowa poszukująca partnerów patronackich i finansowania mikroczipów telemetrycznych.',
          suggestedEndpoint: 'https://amazon-herp-research.org/api/v1/sightings',
          contactChannel: 'grants@amazon-herp-research.org',
        },
      ],
    });

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({ ok: true, mode: 'local_fallback', ...buildFallbackSync() });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Wykonaj codzienny raport aktualizacji na dzień ${todayStr} (zakres: ${scope || 'Global: ZOO, rezerwaty, ośrodki badawcze, fundacje'}).
Zaproponuj:
1) newSpecimens: 3 nowe, realnie ugruntowane gatunkowo osobniki Crocodilia (krokodyle/kajmany/aligatory/gawiale) z kodami niepowtarzającymi ${Array.from(existingSet).slice(0, 15).join(', ')}.
2) newInstitutions: 4 nowe ogrody zoologiczne, ośrodki badawcze lub fundacje ochrony przyrody na świecie gotowe do zaproszenia na platformę.
3) dailySyncReport: krótkie podsumowanie dzisiejszej aktualizacji po polsku.`,
        config: {
          systemInstruction:
            'Jesteś autonomicznym agentem badawczym monitorującym ogrody ZOO, fundacje i ośrodki herpetologiczne na świecie. Zwracaj poprawne współrzędne geograficzne, statusy CITES/IUCN oraz realistyczne kanały kontaktu.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dailySyncReport: { type: Type.STRING },
              newSpecimens: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    name: { type: Type.STRING },
                    speciesPl: { type: Type.STRING },
                    speciesLatin: { type: Type.STRING },
                    speciesGroup: { type: Type.STRING },
                    habitatType: { type: Type.STRING },
                    institutionName: { type: Type.STRING },
                    country: { type: Type.STRING },
                    regionLabel: { type: Type.STRING },
                    lat: { type: Type.NUMBER },
                    lng: { type: Type.NUMBER },
                    citesStatus: { type: Type.STRING },
                    shortSummary: { type: Type.STRING },
                  },
                  required: [
                    'code', 'name', 'speciesPl', 'speciesLatin', 'speciesGroup', 'habitatType',
                    'institutionName', 'country', 'regionLabel', 'lat', 'lng', 'citesStatus', 'shortSummary',
                  ],
                },
              },
              newInstitutions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    institutionName: { type: Type.STRING },
                    country: { type: Type.STRING },
                    habitatType: { type: Type.STRING },
                    targetSpecies: { type: Type.STRING },
                    apiReadinessNote: { type: Type.STRING },
                    suggestedEndpoint: { type: Type.STRING },
                    contactChannel: { type: Type.STRING },
                  },
                  required: [
                    'institutionName', 'country', 'habitatType', 'targetSpecies',
                    'apiReadinessNote', 'suggestedEndpoint', 'contactChannel',
                  ],
                },
              },
            },
            required: ['dailySyncReport', 'newSpecimens', 'newInstitutions'],
          },
        },
      });
      const raw = response.text;
      if (!raw) throw new Error('Brak danych z codziennego skanera AI.');
      const parsed = JSON.parse(raw) as Omit<ReturnType<typeof buildFallbackSync>, 'checkedAt'>;
      res.json({
        ok: true,
        mode: 'gemini_live',
        checkedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch {
      res.json({ ok: true, mode: 'local_fallback', ...buildFallbackSync() });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd codziennego skanera AI.',
    });
  }
});

/**
 * Advertising, Partners & Sponsors Acquisition Agent.
 */
app.post('/api/agents/ads-partners-sponsors', async (req, res) => {
  try {
    const { focusIndustry, targetAudience, budgetPln, flagshipOffer } = req.body as {
      focusIndustry?: string;
      targetAudience?: string;
      budgetPln?: number;
      flagshipOffer?: string;
    };

    const industry = (focusIndustry || 'Outdoor, Militaria Tactical, Eco Textile & Web3 Conservation').trim();
    const audience = (targetAudience || 'Miłośnicy gadów, streetwearu, militariów i kolekcjonerzy NFC').trim();
    const budget = Number(budgetPln) || 2500;
    const offer = (flagshipOffer || 'Kolekcja DCD Heavyweight + Karty Phygital NFC DPP').trim();

    const buildFallbackCampaigns = () => ({
      campaignHeadline: `Plan Wzrostu DCD · ${industry}`,
      adCreatives: [
        {
          channel: 'Facebook Profil',
          title: `Limitowana seria ${offer} + Patronat Crocodilia`,
          copy: `Zeskanuj metkę w rękawie i poznaj historię żywego gada, którego wspierasz. 12% zysku z każdego elementu ${offer} trafia na ochronę krokodyli i aligatorów w ogrodach ZOO. Sprawdź kolekcję na żywo!`,
          cta: 'Zobacz w Marketplace DCD',
        },
        {
          channel: 'TikTok',
          title: 'Wideo 15s: Jak NFC w bluzie DCD łączy modę z ochroną przyrody',
          copy: `Ujęcie 1: Zbliżenie telefonu do metki NFC na rękawie. Ujęcie 2: Otwarcie karty paszportu DPP i mapy krokodyli na żywo. Ujęcie 3: Szczegół haftu 3D i certyfikatu konopnego. CTA: Zbuduj swój paszport Opiekuna!`,
          cta: 'Odkryj Karty DCD',
        },
        {
          channel: 'Instagram',
          title: 'Karuzela Sponsorów & Edycji Kolekcjonerskiej Phygital',
          copy: `Połączenie odzieży tactical z prawdziwą telemetrią przyrodniczą. Szukamy marek outdoor i ekologicznych pracowni do współtworzenia kolejnego dropu DCD.`,
          cta: 'Zostań Partnerem Dropu',
        },
      ],
      sponsorPackages: [
        {
          tierName: 'Sponsor Główny Ekspedycji / Dropu',
          suggestedContributionPln: Math.max(2500, budget * 2),
          targetSector: industry,
          deliverables: 'Wspólne logo na karcie Phygital NFC + seria limitowana odzieży co-branded + posty na portalach społecznościowych.',
          pitchEmailSubject: `Propozycja partnerstwa strategicznego DCD · ${offer}`,
          pitchMessage: `Zapraszamy Państwa markę z sektora ${industry} do objęcia patronatem nowej serii ${offer}. Oferujemy unikatową ekspozycję w systemie kart NFC, wzmianki w Atlasie ZOO oraz raport wpływu ESG z realną ochroną gatunków CITES.`,
        },
        {
          tierName: 'Partner Technologiczny / Materiałowy (Eco & Cordura)',
          suggestedContributionPln: Math.max(1200, budget),
          targetSector: 'Szwalnie, producenci dzianin konopnych, elektronika NFC',
          deliverables: 'Certyfikowany podpis w sekcji DPP przy każdym produkcie + stała wizytówka dostawcy w Marketplace.',
          pitchEmailSubject: 'Współpraca B2B — certyfikowane surowce i tagi NFC w ekosystemie DCD',
          pitchMessage: 'Jako partner surowcowy lub technologiczny DCD · DilloCrocodillo otrzymują Państwo bezpośrednią widoczność w Cyfrowym Paszporcie Produktu (DPP) każdego sprzedanego egzemplarza.',
        },
      ],
    });

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({ ok: true, mode: 'local_fallback', plan: buildFallbackCampaigns() });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Jako Agent Reklamy, Partnerów i Sponsorów dla platformy DCD · DilloCrocodillo przygotuj gotowe kreacje reklamowe oraz pakiety sponsorskie/partnerskie.
Branża docelowa partnerów: ${industry}. Grupa odbiorców reklam: ${audience}. Budżet referencyjny: ${budget} PLN. Główna oferta: ${offer}.`,
        config: {
          systemInstruction:
            'Jesteś dyrektorem ds. reklamy, sponsoringu korporacyjnego i partnerstw B2B dla marki streetwearowo-konserwatorskiej DCD · DilloCrocodillo. Pisz przekonująco, konkretnie po polsku.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              campaignHeadline: { type: Type.STRING },
              adCreatives: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    channel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    copy: { type: Type.STRING },
                    cta: { type: Type.STRING },
                  },
                  required: ['channel', 'title', 'copy', 'cta'],
                },
              },
              sponsorPackages: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tierName: { type: Type.STRING },
                    suggestedContributionPln: { type: Type.NUMBER },
                    targetSector: { type: Type.STRING },
                    deliverables: { type: Type.STRING },
                    pitchEmailSubject: { type: Type.STRING },
                    pitchMessage: { type: Type.STRING },
                  },
                  required: [
                    'tierName',
                    'suggestedContributionPln',
                    'targetSector',
                    'deliverables',
                    'pitchEmailSubject',
                    'pitchMessage',
                  ],
                },
              },
            },
            required: ['campaignHeadline', 'adCreatives', 'sponsorPackages'],
          },
        },
      });
      const raw = response.text;
      if (!raw) throw new Error('Brak planu reklamowo-sponsorsiego AI.');
      res.json({ ok: true, mode: 'gemini_live', plan: JSON.parse(raw) });
    } catch {
      res.json({ ok: true, mode: 'local_fallback', plan: buildFallbackCampaigns() });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd agenta reklamy i sponsorów.',
    });
  }
});

/**
 * Admin AI Assistant for Editing Website Copy, Hero Graphics & UI Interface Parameters.
 */
app.post('/api/agents/site-interface-ai', async (req, res) => {
  try {
    const { instruction, currentConfig } = req.body as {
      instruction?: string;
      currentConfig?: Record<string, unknown>;
    };

    if (!instruction || typeof instruction !== 'string' || instruction.trim().length < 3) {
      res.status(400).json({ ok: false, message: 'Opisz jakie zmiany na stronie, w grafikach lub interfejsie ma przygotować AI.' });
      return;
    }

    const instr = instruction.trim().slice(0, 600);
    const cur = currentConfig || {};

    const buildFallbackEdit = () => {
      const lower = instr.toLowerCase();
      const patch: Record<string, unknown> = {};
      if (lower.includes('baner') || lower.includes('promo') || lower.includes('pasek')) {
        patch.showPromoBanner = true;
        patch.promoBannerText = `DCD LIVE: ${instr.slice(0, 120)}`;
      }
      if (lower.includes('zaokrąg') || lower.includes('radius') || lower.includes('kart')) {
        patch.cardRadiusPx = lower.includes('ostr') ? 6 : 18;
      }
      if (lower.includes('zielon') || lower.includes('emerald') || lower.includes('szmaragd')) {
        patch.accentColorHex = '#10B981';
      } else if (lower.includes('piask') || lower.includes('bursztyn') || lower.includes('złot')) {
        patch.accentColorHex = '#DFB85B';
      }
      if (lower.includes('nagłów') || lower.includes('tytuł') || lower.includes('hero')) {
        patch.heroTitle = `${instr.slice(0, 88)}`;
      }
      if (lower.includes('o nas') || lower.includes('about')) {
        patch.aboutLead = `${String(cur.aboutLead || 'DCD · DilloCrocodillo')} — ${instr.slice(0, 180)}`;
      }

      return {
        explanation: 'Przygotowano propozycję zmian treści i stylu interfejsu na podstawie polecenia (sprawdź podgląd i kliknij „Zapisz i opublikuj na żywo”).',
        patch,
        graphicPrompt: `Tactical luxury conservation hero banner background for DCD DilloCrocodillo, Nile crocodile silhouette in moody obsidian and savanna gold, ${instr.slice(0, 160)}`,
      };
    };

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.json({ ok: true, mode: 'local_fallback', proposal: buildFallbackEdit() });
      return;
    }

    const ai = getGeminiClient();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Administrator strony DCD · DilloCrocodillo chce wprowadzić następujące zmiany na stronach, w grafikach i interfejsie: "${instr}".
Obecna konfiguracja interfejsu (JSON): ${JSON.stringify(cur)}.
Zaproponuj konkretne aktualizacje pól konfiguracji (tylko te pola, które wynikają z polecenia, w granicach długości znaków) oraz krótki opis grafiki Hero do wygenerowania na wypadek zmiany tła.`,
        config: {
          systemInstruction:
            'Jesteś projektantem UI/UX i copywriterem platformy DCD · DilloCrocodillo. Przestrzegaj limitów długości znaków: heroTitle<=120, heroPrimaryCtaLabel<=40, heroSecondaryCtaLabel<=40, marketplaceTitle<=60, phygitalHeading<=120, phygitalSubtitle<=220, aboutHeadline<=120, aboutLead<=450, promoBannerText<=200, accentColorHex w formacie #RRGGBB, cardRadiusPx między 4 a 24, heroHeightMode tylko: compact | standard | tall.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
              graphicPrompt: { type: Type.STRING },
              patch: {
                type: Type.OBJECT,
                properties: {
                  heroTitle: { type: Type.STRING },
                  heroPrimaryCtaLabel: { type: Type.STRING },
                  heroSecondaryCtaLabel: { type: Type.STRING },
                  marketplaceTitle: { type: Type.STRING },
                  phygitalHeading: { type: Type.STRING },
                  phygitalSubtitle: { type: Type.STRING },
                  aboutHeadline: { type: Type.STRING },
                  aboutLead: { type: Type.STRING },
                  promoBannerText: { type: Type.STRING },
                  showPromoBanner: { type: Type.BOOLEAN },
                  accentColorHex: { type: Type.STRING },
                  cardRadiusPx: { type: Type.NUMBER },
                  heroHeightMode: { type: Type.STRING },
                },
              },
            },
            required: ['explanation', 'graphicPrompt', 'patch'],
          },
        },
      });
      const raw = response.text;
      if (!raw) throw new Error('Brak propozycji zmian AI.');
      res.json({ ok: true, mode: 'gemini_live', proposal: JSON.parse(raw) });
    } catch {
      res.json({ ok: true, mode: 'local_fallback', proposal: buildFallbackEdit() });
    }
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd asystenta edycji strony AI.',
    });
  }
});

interface AdminSnapshotPayload {
  dbSeeded?: boolean;
  products?: Array<{
    sku?: string;
    name?: string;
    category?: string;
    pricePln?: number;
    stock?: number;
    isActive?: boolean;
    linkedReptileCode?: string;
    fulfillmentProvider?: string;
  }>;
  reptiles?: Array<{ code?: string; name?: string; speciesGroup?: string }>;
  orders?: Array<{ orderNumber?: string; status?: string; totalPln?: number }>;
  connectors?: Array<{ id?: string; name?: string; status?: string }>;
  fulfillmentConnectors?: Array<{ id?: string; name?: string; status?: string }>;
  publicProfiles?: Array<{ uid?: string; displayName?: string; avatarUrl?: string }>;
  siteConfig?: Record<string, unknown>;
}

const MARKETPLACE_EXPECTED_CATEGORIES = [
  'koszulki',
  'bluzy',
  'kurtki',
  'spodnie',
  'czapki',
  'maskotki',
  'figurki_3d',
  'militaria',
  'farby_spraye',
  'akcesoria',
  'akcesoria_palacze',
  'upominki',
  'phygital',
];

function computeSystemDiagnostics(snapshot: AdminSnapshotPayload | undefined) {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  const iucnConfigured = Boolean(process.env.IUCN_API_KEY?.trim());

  let avatarFilesCount = 0;
  let aiFilesCount = 0;
  try {
    avatarFilesCount = fs.readdirSync(avatarAssetsDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).length;
  } catch {
    avatarFilesCount = 0;
  }
  try {
    aiFilesCount = fs.readdirSync(aiAssetsDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).length;
  } catch {
    aiFilesCount = 0;
  }

  const products = Array.isArray(snapshot?.products) ? snapshot.products : [];
  const activeProducts = products.filter((p) => p.isActive !== false);
  const coveredCategories = new Set(activeProducts.map((p) => String(p.category || '')));
  const missingCategories = MARKETPLACE_EXPECTED_CATEGORIES.filter((c) => !coveredCategories.has(c));
  const lowStockProducts = activeProducts.filter((p) => typeof p.stock === 'number' && p.stock <= 3);
  const zeroPriceProducts = activeProducts.filter((p) => typeof p.pricePln !== 'number' || p.pricePln <= 0);
  const unlinkedProducts = activeProducts.filter((p) => !p.linkedReptileCode);

  const connectors = Array.isArray(snapshot?.connectors) ? snapshot.connectors : [];
  const fulfillment = Array.isArray(snapshot?.fulfillmentConnectors) ? snapshot.fulfillmentConnectors : [];
  const errorConnectors = connectors.filter((c) => c.status === 'error');
  const disconnectedFulfillment = fulfillment.filter((c) => c.status === 'disconnected' || c.status === 'error');

  const publicProfiles = Array.isArray(snapshot?.publicProfiles) ? snapshot.publicProfiles : [];
  const profilesWithGoogleAvatar = publicProfiles.filter((p) =>
    String(p.avatarUrl || '').includes('googleusercontent.com')
  );
  const profilesWithoutAvatar = publicProfiles.filter((p) => !String(p.avatarUrl || '').trim());

  const checks: Array<{
    id: string;
    area: 'ai' | 'marketplace' | 'system' | 'privacy' | 'connectors';
    status: 'ok' | 'warning' | 'critical';
    title: string;
    detail: string;
    autoFixHint?: string;
  }> = [];

  checks.push({
    id: 'ai-engines',
    area: 'ai',
    status: geminiConfigured || openaiConfigured ? 'ok' : 'critical',
    title: 'Silniki AI Admina (Gemini + GPChat/OpenAI)',
    detail: `Gemini 4 Hydrogen: ${geminiConfigured ? 'AKTYWNY' : 'BRAK KLUCZA'} · GPChat (OpenAI): ${
      openaiConfigured ? 'AKTYWNY' : 'NIE SKONFIGUROWANO (opcjonalny OPENAI_API_KEY)'
    }.`,
    autoFixHint: !geminiConfigured && !openaiConfigured ? 'Ustaw GEMINI_API_KEY lub OPENAI_API_KEY w zmiennych środowiskowych.' : undefined,
  });

  checks.push({
    id: 'db-seed',
    area: 'system',
    status: snapshot?.dbSeeded ? 'ok' : 'warning',
    title: 'Inicjalizacja danych bazowych Firestore',
    detail: snapshot?.dbSeeded
      ? `Baza zainicjowana (${products.length} produktów, ${(snapshot?.reptiles || []).length} gadów).`
      : 'Baza Firestore nie ma flagi seed — uruchom inicjalizację katalogu startowego.',
    autoFixHint: !snapshot?.dbSeeded ? 'Kliknij „Zainicjuj / odśwież seed Firestore”.' : undefined,
  });

  checks.push({
    id: 'marketplace-categories',
    area: 'marketplace',
    status: missingCategories.length === 0 ? 'ok' : 'warning',
    title: 'Pokrycie wszystkich 13 kategorii Marketplace',
    detail:
      missingCategories.length === 0
        ? `Wszystkie 13 kategorii Marketplace mają aktywne produkty (${activeProducts.length} aktywnych ofert).`
        : `Brakuje aktywnych produktów w kategoriach: ${missingCategories.join(', ')}.`,
    autoFixHint:
      missingCategories.length > 0
        ? 'Poproś Asystenta AI o wygenerowanie brakujących pozycji Marketplace i dodaj je jednym kliknięciem.'
        : undefined,
  });

  checks.push({
    id: 'marketplace-health',
    area: 'marketplace',
    status: zeroPriceProducts.length > 0 ? 'critical' : lowStockProducts.length > 0 || unlinkedProducts.length > 0 ? 'warning' : 'ok',
    title: 'Integralność katalogu, cen i powiązań CITES/NFC',
    detail: `Niski stan (<=3 szt.): ${lowStockProducts.length} · Błędna cena: ${zeroPriceProducts.length} · Bez przypisanego gada: ${unlinkedProducts.length}.`,
  });

  checks.push({
    id: 'connectors-status',
    area: 'connectors',
    status: errorConnectors.length > 0 ? 'critical' : disconnectedFulfillment.length > 0 ? 'warning' : 'ok',
    title: 'Konektory API ZOO oraz Szwalni / Producentów',
    detail: `Konektory ZOO z błędem: ${errorConnectors.length}/${connectors.length} · Producenci offline: ${disconnectedFulfillment.length}/${fulfillment.length}.`,
  });

  checks.push({
    id: 'community-privacy',
    area: 'privacy',
    status: profilesWithGoogleAvatar.length === 0 && avatarFilesCount >= 6 ? 'ok' : 'warning',
    title: 'Anonimizacja Społeczności (Pseudonimy + Memowe Krokodyle)',
    detail: `Awatary krokodyli na serwerze: ${avatarFilesCount} · Profile społeczności: ${publicProfiles.length} · Profile wymagające podmiany zdjęcia Google: ${profilesWithGoogleAvatar.length} · Brak awatara: ${profilesWithoutAvatar.length}.`,
  });

  const criticalCount = checks.filter((c) => c.status === 'critical').length;
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const summaryScore = Math.max(20, 100 - criticalCount * 25 - warningCount * 10);

  return {
    ok: true,
    checkedAt: new Date().toISOString(),
    envStatus: {
      geminiConfigured,
      openaiConfigured,
      stripeConfigured,
      iucnConfigured,
      avatarFilesCount,
      aiFilesCount,
    },
    summaryScore,
    marketplaceGaps: missingCategories,
    checks,
  };
}

/**
 * Admin System Diagnostics endpoint — inspects live server config, local assets, and Firestore catalog health.
 */
app.post('/api/admin/system-diagnostics', (req, res) => {
  try {
    const body = (req.body || {}) as { snapshot?: AdminSnapshotPayload };
    const report = computeSystemDiagnostics(body.snapshot);
    res.json(report);
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd diagnostyki systemowej.',
    });
  }
});

/**
 * Admin Unified AI Copilot (Gemini 4 Hydrogen via Interactions API + OpenAI/GPChat bridge)
 * for Marketplace Integration and System Diagnostics / Fixes.
 */
app.post('/api/admin/ai-copilot', async (req, res) => {
  try {
    const {
      message,
      history,
      engine = 'auto',
      mode = 'chat',
      snapshot,
    } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      engine?: 'auto' | 'gemini' | 'gpt';
      mode?: 'chat' | 'marketplace_integration' | 'system_audit';
      snapshot?: AdminSnapshotPayload;
    };

    if (!message || typeof message !== 'string' || message.trim().length < 2) {
      res.status(400).json({ ok: false, message: 'Wpisz pytanie lub polecenie dla asystenta AI.' });
      return;
    }

    const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const hasOpenAi = Boolean(process.env.OPENAI_API_KEY?.trim());

    let selectedEngine: 'gemini' | 'gpt';
    if (engine === 'gpt') {
      if (!hasOpenAi) {
        res.status(400).json({
          ok: false,
          message:
            'Brak zmiennej OPENAI_API_KEY na serwerze dla trybu GPChat (OpenAI). Skonfiguruj OPENAI_API_KEY w środowisku serwera lub przełącz silnik na Gemini.',
        });
        return;
      }
      selectedEngine = 'gpt';
    } else if (engine === 'gemini') {
      if (!hasGemini) {
        res.status(400).json({
          ok: false,
          message:
            'Brak zmiennej GEMINI_API_KEY na serwerze dla trybu Gemini. Skonfiguruj GEMINI_API_KEY w środowisku serwera.',
        });
        return;
      }
      selectedEngine = 'gemini';
    } else {
      if (hasGemini) {
        selectedEngine = 'gemini';
      } else if (hasOpenAi) {
        selectedEngine = 'gpt';
      } else {
        res.status(400).json({
          ok: false,
          message:
            'Brak kluczy GEMINI_API_KEY oraz OPENAI_API_KEY po stronie serwera. Skonfiguruj co najmniej jeden klucz w zmiennych środowiskowych.',
        });
        return;
      }
    }

    const diagnostics = computeSystemDiagnostics(snapshot);
    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map((h) => `${h.role === 'assistant' ? 'Asystent' : 'Administrator'}: ${String(h.content || '').slice(0, 700)}`)
          .join('\n')
      : '';

    const systemInstruction = `Jesteś starszym inżynierem systemowym i dyrektorem Marketplace platformy DCD · DilloCrocodillo (MTC Grupa).
Twoim zadaniem jest:
1. Analizować stan systemu (katalog 13 kategorii Marketplace, konektory szwalni/ZOO, konfigurację strony, prywatność społeczności) i wskazywać konkretne poprawki.
2. Proponować wykonywalne akcje integracji Marketplace ("marketplaceActions") z poprawnymi kategoriami (dozwolone kategorie: ${MARKETPLACE_EXPECTED_CATEGORIES.join(', ')}), kodami SKU (np. DC-KRT-901), stawką wsparcia (patronageSharePct 10-20), realistycznymi cenami w PLN oraz dostawcami (api_sewing_pod, api_militaria_survival, api_streetwear_core, api_paints_sprays, api_streetwear_accessories, api_smoker_accessories, api_3d_toys_nfc).
3. Proponować wykonywalne poprawki systemowe ("systemFixActions") typu seed_database, patch_site_config, queue_approval lub refresh_data, które administrator może zatwierdzić jednym kliknięciem.
Odpowiadaj wyłącznie po polsku, konkretnie i rzeczowo w wymaganym formacie JSON.`;

    const compactProducts = (snapshot?.products || []).slice(0, 30).map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      pricePln: p.pricePln,
      stock: p.stock,
      linkedReptileCode: p.linkedReptileCode,
    }));
    const compactReptiles = (snapshot?.reptiles || []).slice(0, 15).map((r) => ({
      code: r.code,
      name: r.name,
    }));

    const contextSummary = JSON.stringify({
      mode,
      diagnosticsScore: diagnostics.summaryScore,
      marketplaceGaps: diagnostics.marketplaceGaps,
      checks: diagnostics.checks,
      sampleProductsCount: (snapshot?.products || []).length,
      sampleProducts: compactProducts,
      availableReptiles: compactReptiles,
      siteConfig: snapshot?.siteConfig || {},
    });

    const fullPrompt = `${recentHistory ? `Dotychczasowa rozmowa:\n${recentHistory}\n\n` : ''}Aktualna telemetria systemu i Marketplace DCD:\n${contextSummary}\n\nPolecenie administratora (${mode}):\n${message.trim()}`;

    const copilotJsonSchema = {
      type: 'object',
      properties: {
        reply: { type: 'string' },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              severity: { type: 'string', enum: ['critical', 'warning', 'ok', 'info'] },
              area: { type: 'string' },
              title: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['severity', 'area', 'title', 'detail'],
          },
        },
        marketplaceActions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              actionType: { type: 'string', enum: ['create_product', 'update_product'] },
              sku: { type: 'string' },
              name: { type: 'string' },
              category: { type: 'string' },
              subCategory: { type: 'string' },
              genderAge: { type: 'string', enum: ['men', 'women', 'kids', 'unisex'] },
              collection: { type: 'string' },
              dropName: { type: 'string' },
              pricePln: { type: 'number' },
              stock: { type: 'number' },
              variants: { type: 'array', items: { type: 'string' } },
              description: { type: 'string' },
              materials: { type: 'string' },
              patronageSharePct: { type: 'number' },
              includesPhygitalNfc: { type: 'boolean' },
              linkedReptileCode: { type: 'string' },
              fulfillmentProvider: { type: 'string' },
              rationale: { type: 'string' },
            },
            required: ['actionType', 'sku', 'name', 'category', 'pricePln', 'stock', 'rationale'],
          },
        },
        systemFixActions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              fixType: {
                type: 'string',
                enum: ['seed_database', 'patch_site_config', 'queue_approval', 'refresh_data'],
              },
              title: { type: 'string' },
              description: { type: 'string' },
              siteConfigPatch: {
                type: 'object',
                properties: {
                  showPromoBanner: { type: 'boolean' },
                  promoBannerText: { type: 'string' },
                  marketplaceTitle: { type: 'string' },
                  heroTitle: { type: 'string' },
                  accentColorHex: { type: 'string' },
                },
              },
              approvalTitle: { type: 'string' },
              approvalContent: { type: 'string' },
              approvalChannel: { type: 'string' },
            },
            required: ['fixType', 'title', 'description'],
          },
        },
      },
      required: ['reply', 'findings', 'marketplaceActions', 'systemFixActions'],
    };

    let rawJsonText = '';

    if (selectedEngine === 'gemini') {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: fullPrompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: copilotJsonSchema,
        },
      });
      rawJsonText = interaction.output_text || '';
      if (!rawJsonText) {
        throw new Error('Model Gemini zwrócił pustą odpowiedź.');
      }
    } else {
      const openAiKey = process.env.OPENAI_API_KEY!.trim();
      const openAiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `${systemInstruction}\nZwróć wyłącznie obiekt JSON zgodny ze schematem: {"reply": string, "findings": [{"severity": "critical"|"warning"|"ok"|"info", "area": string, "title": string, "detail": string}], "marketplaceActions": [{"actionType": "create_product"|"update_product", "sku": string, "name": string, "category": string, "subCategory": string, "genderAge": "men"|"women"|"kids"|"unisex", "collection": string, "dropName": string, "pricePln": number, "stock": number, "variants": string[], "description": string, "materials": string, "patronageSharePct": number, "includesPhygitalNfc": boolean, "linkedReptileCode": string, "fulfillmentProvider": string, "rationale": string}], "systemFixActions": [{"fixType": "seed_database"|"patch_site_config"|"queue_approval"|"refresh_data", "title": string, "description": string, "siteConfigPatch": object, "approvalTitle": string, "approvalContent": string, "approvalChannel": string}]}.`,
            },
            {
              role: 'user',
              content: fullPrompt,
            },
          ],
          temperature: 0.3,
        }),
      });

      const openAiData = (await openAiRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!openAiRes.ok) {
        throw new Error(openAiData.error?.message || `Błąd OpenAI HTTP ${openAiRes.status}`);
      }
      rawJsonText = openAiData.choices?.[0]?.message?.content || '';
      if (!rawJsonText) {
        throw new Error('Model GPChat (OpenAI) zwrócił pustą odpowiedź.');
      }
    }

    const parsed = JSON.parse(rawJsonText) as {
      reply?: string;
      findings?: Array<{ severity?: string; area?: string; title?: string; detail?: string }>;
      marketplaceActions?: Array<Record<string, unknown>>;
      systemFixActions?: Array<Record<string, unknown>>;
    };

    res.json({
      ok: true,
      engineUsed: selectedEngine,
      modelUsed:
        selectedEngine === 'gemini'
          ? 'gemini-4-hydrogen'
          : process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
      diagnostics,
      reply: parsed.reply || 'Analiza zakończona.',
      findings: Array.isArray(parsed.findings) ? parsed.findings : [],
      marketplaceActions: Array.isArray(parsed.marketplaceActions) ? parsed.marketplaceActions : [],
      systemFixActions: Array.isArray(parsed.systemFixActions) ? parsed.systemFixActions : [],
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Błąd połączenia z asystentem AI.',
    });
  }
});

// ============================================================
// DilloMem AI Generator — Community Memes/Graphics & Admin Apparel -> Marketplace
// ============================================================

const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
  'rec.global2@gmail.com',
  'dillocrocodillo@gmail.com',
]);

interface FirebaseClientConfigFile {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

let cachedFirebaseConfig: FirebaseClientConfigFile | null = null;
function loadFirebaseClientConfig(): FirebaseClientConfigFile {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Partial<FirebaseClientConfigFile>;
  if (!raw.projectId || !raw.apiKey || !raw.firestoreDatabaseId) {
    throw new Error('Niekompletna konfiguracja firebase-applet-config.json.');
  }
  cachedFirebaseConfig = {
    projectId: raw.projectId,
    apiKey: raw.apiKey,
    firestoreDatabaseId: raw.firestoreDatabaseId,
  };
  return cachedFirebaseConfig;
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  idToken: string;
}

async function verifyFirebaseCaller(req: express.Request): Promise<VerifiedCaller | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 40) {
    return null;
  }

  const fbConfig = loadFirebaseClientConfig();
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!lookupRes.ok) {
    return null;
  }
  const lookupData = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const account = lookupData.users?.[0];
  if (!account?.localId) {
    return null;
  }
  const uid = account.localId;
  const email = (account.email || '').toLowerCase();
  const emailVerified = Boolean(account.emailVerified);

  let isAdmin = emailVerified && BOOTSTRAPPED_ADMIN_EMAILS.has(email);
  if (!isAdmin && emailVerified) {
    try {
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbConfig.projectId)}/databases/${encodeURIComponent(fbConfig.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(uid)}`;
      const adminRes = await fetch(adminDocUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (adminRes.ok) {
        isAdmin = true;
      }
    } catch {
      // Fail closed if admin lookup fails
    }
  }

  return { uid, email, emailVerified, isAdmin, idToken };
}

function parseDataUrlImage(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64 = match[2];
  // Cap raw base64 size to ~5.5MB (~4MB image)
  if (base64.length > 5_500_000) return null;
  return { mimeType: mime, base64 };
}

/**
 * POST /api/dillomem/generate
 * Community users: memes, graphics, photo edits (subject to daily quota enforced in Firestore).
 * Admins only: mode === 'apparel' for clothing/drop design studio & Marketplace publishing.
 */
const DECORATION_METHOD_PROMPTS: Record<string, string> = {
  hafty: 'dense 3D raised satin-stitch embroidery crest with metallic gold thread texture',
  druki_sito: 'bold matte high-opacity screenprint (sitodruk) ink graphic with crisp halftone edges',
  druki_mieszane: 'mixed-media apparel decoration combining raised 3D embroidery outline with screenprint (sitodruk) and metallic foil transfer layers',
  sublimacja: 'seamless full-surface vibrant sublimation textile print infused into the fabric weave',
  tloczenie_3d: 'deep debossed 3D silicone relief print with subtle specular edge highlights',
  grawer_laser: 'precision laser-etched tonal engraving artwork on heavy textile / vegan leather patch',
};

const DECORATION_METHOD_LABELS_PL: Record<string, string> = {
  hafty: 'Hafty (3D / płaski)',
  druki_sito: 'Druki sito (sitodruk)',
  druki_mieszane: 'Druki mieszane (haft + sito)',
  sublimacja: 'Sublimacja',
  tloczenie_3d: 'Tłoczenie 3D',
  grawer_laser: 'Grawer laserowy',
};

function buildDilloMemFallbackSvgDataUrl(opts: {
  mode: 'community' | 'apparel';
  title: string;
  garment: string;
  decorationLabel: string;
  aspectRatio: string;
  stylePreset: string;
}): string {
  const dims =
    opts.aspectRatio === '4:3'
      ? { w: 960, h: 720 }
      : opts.aspectRatio === '3:4'
      ? { w: 720, h: 960 }
      : opts.aspectRatio === '16:9'
      ? { w: 1024, h: 576 }
      : { w: 800, h: 800 };
  const cx = dims.w / 2;
  const cy = dims.h / 2;
  const safeTitle = opts.title.replace(/[<>&"']/g, ' ').trim().slice(0, 46).toUpperCase() || 'DILLOMEM STUDIO';
  const safeGarment = opts.garment.replace(/[<>&"']/g, ' ').trim().slice(0, 34).toUpperCase();
  const safeDeco = opts.decorationLabel.replace(/[<>&"']/g, ' ').trim().slice(0, 34).toUpperCase();
  const accent = opts.mode === 'apparel' ? '#DFB85B' : '#22C55E';
  const secondary = opts.mode === 'apparel' ? '#10B981' : '#DFB85B';

  const garmentFrame =
    opts.mode === 'apparel'
      ? `<path d="M ${cx - 195} ${cy - 170} L ${cx - 115} ${cy - 210} Q ${cx} ${cy - 165} ${cx + 115} ${cy - 210} L ${cx + 195} ${cy - 170} L ${cx + 275} ${cy - 75} L ${cx + 205} ${cy - 25} L ${cx + 165} ${cy - 75} L ${cx + 165} ${cy + 225} L ${cx - 165} ${cy + 225} L ${cx - 165} ${cy - 75} L ${cx - 205} ${cy - 25} L ${cx - 275} ${cy - 75} Z" fill="#14110B" stroke="${accent}" stroke-width="5" stroke-linejoin="round"/>
         <path d="M ${cx - 145} ${cy - 60} L ${cx - 145} ${cy + 205} L ${cx + 145} ${cy + 205} L ${cx + 145} ${cy - 60}" fill="none" stroke="${secondary}" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="8 6"/>`
      : `<rect x="44" y="44" width="${dims.w - 88}" height="${dims.h - 88}" rx="34" fill="#101A14" stroke="${accent}" stroke-width="5"/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.w} ${dims.h}" width="${dims.w}" height="${dims.h}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="46%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.28"/>
      <stop offset="65%" stop-color="${secondary}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#0B0A07" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${dims.w}" height="${dims.h}" fill="#0B0A07"/>
  <rect width="${dims.w}" height="${dims.h}" fill="url(#glow)"/>
  ${garmentFrame}
  <circle cx="${cx}" cy="${cy - 10}" r="118" fill="#0B0A07" fill-opacity="0.85" stroke="${accent}" stroke-width="4.5"/>
  <circle cx="${cx}" cy="${cy - 10}" r="102" fill="none" stroke="${secondary}" stroke-width="2" stroke-dasharray="10 6"/>
  <path d="M ${cx - 72} ${cy - 2} C ${cx - 52} ${cy - 36} ${cx - 18} ${cy - 44} ${cx + 16} ${cy - 26} C ${cx + 42} ${cy - 12} ${cx + 68} ${cy - 6} ${cx + 76} ${cy + 14} C ${cx + 50} ${cy + 28} ${cx + 18} ${cy + 30} ${cx - 24} ${cy + 30} L ${cx - 72} ${cy + 18} Z" fill="none" stroke="${accent}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M ${cx - 38} ${cy - 30} L ${cx - 26} ${cy - 52} L ${cx - 12} ${cy - 32} L ${cx + 2} ${cy - 54} L ${cx + 16} ${cy - 30} L ${cx + 30} ${cy - 50} L ${cx + 42} ${cy - 26}" fill="none" stroke="${secondary}" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="${cx + 34}" cy="${cy - 14}" r="6" fill="${accent}"/>
  <text x="${cx}" y="${dims.h - 108}" text-anchor="middle" fill="#F5EFE0" font-family="Arial Black, sans-serif" font-size="24" letter-spacing="2">${safeTitle}</text>
  <text x="${cx}" y="${dims.h - 74}" text-anchor="middle" fill="${accent}" font-family="monospace" font-size="16" letter-spacing="1.5">${opts.mode === 'apparel' ? `${safeGarment} · ${safeDeco}` : `DILLOMEM ${opts.stylePreset.toUpperCase()} · ZERO COPYRIGHT`}</text>
  <text x="${cx}" y="68" text-anchor="middle" fill="#E4CA86" font-family="monospace" font-size="14" letter-spacing="3">DILLOCROCODILLO // MTC STUDIO</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

app.post('/api/dillomem/generate', async (req, res) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({
        ok: false,
        message: 'Wymagane jest zalogowanie, aby korzystać z generatora DilloMem.',
      });
      return;
    }

    const {
      mode,
      prompt,
      stylePreset,
      aspectRatio,
      sourceImageDataUrl,
      apparelType,
      brandTone,
      decorationMethod,
    } = req.body as {
      mode?: 'community' | 'apparel';
      prompt?: string;
      stylePreset?: 'meme' | 'graphic' | 'photo';
      aspectRatio?: '1:1' | '4:3' | '3:4' | '16:9';
      sourceImageDataUrl?: string;
      apparelType?: string;
      brandTone?: string;
      decorationMethod?: string;
    };

    const resolvedMode: 'community' | 'apparel' = mode === 'apparel' ? 'apparel' : 'community';
    if (resolvedMode === 'apparel' && !caller.isAdmin) {
      res.status(403).json({
        ok: false,
        message: 'Tryb projektowania odzieży DilloMem → Marketplace jest dostępny wyłącznie dla administratora.',
      });
      return;
    }

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim().slice(0, 700) : '';
    const parsedSource =
      typeof sourceImageDataUrl === 'string' && sourceImageDataUrl.trim().startsWith('data:image/')
        ? parseDataUrlImage(sourceImageDataUrl.trim())
        : null;

    if (!cleanPrompt && !parsedSource && resolvedMode !== 'apparel') {
      res.status(400).json({
        ok: false,
        message: 'Wpisz opis grafiki lub wgraj zdjęcie z pamięci urządzenia.',
      });
      return;
    }

    if (sourceImageDataUrl && !parsedSource) {
      res.status(400).json({
        ok: false,
        message: 'Nieobsługiwany lub zbyt duży format obrazu (dozwolone: PNG, JPG, WebP do 4 MB).',
      });
      return;
    }

    const allowedRatios = new Set(['1:1', '4:3', '3:4', '16:9']);
    const safeRatio =
      aspectRatio && allowedRatios.has(aspectRatio) ? aspectRatio : resolvedMode === 'apparel' ? '4:3' : '1:1';
    const garment =
      typeof apparelType === 'string' && apparelType.trim()
        ? apparelType.trim().slice(0, 60)
        : 'Bluza Hoodie / Streetwear';
    const tone =
      typeof brandTone === 'string' && brandTone.trim()
        ? brandTone.trim().slice(0, 120)
        : 'ciemny antracyt #0B0A07, stare złoto #DFB85B, szmaragdowe akcenty';
    const decoKey =
      typeof decorationMethod === 'string' && DECORATION_METHOD_PROMPTS[decorationMethod]
        ? decorationMethod
        : 'druki_mieszane';
    const decoPrompt = DECORATION_METHOD_PROMPTS[decoKey];
    const decoLabel = DECORATION_METHOD_LABELS_PL[decoKey];

    let finalPrompt = '';
    if (resolvedMode === 'apparel') {
      finalPrompt = [
        `Commercial luxury streetwear studio product mockup photography on clean matte dark obsidian #0B0A07 background for DilloCrocodillo.`,
        `Garment / product type: ${garment}.`,
        `Decoration & print technique: ${decoPrompt}.`,
        `Color palette: ${tone}.`,
        `Photorealistic heavy cotton / technical textile folds, crisp placement, subtle rim lighting, zero watermark, zero weapons, zero explicit content.`,
        parsedSource
          ? `Apply and integrate the uploaded reference graphic cleanly onto the garment as a cohesive printed/embroidered centerpiece.`
          : '',
        cleanPrompt
          ? `Design direction: ${cleanPrompt}`
          : 'Design direction: iconic crocodile streetwear emblem with refined gold accents.',
      ]
        .filter(Boolean)
        .join(' ');
    } else {
      const presetText =
        stylePreset === 'graphic'
          ? 'Bold modern editorial graphic illustration, crisp contrast, high visual polish, clean composition.'
          : stylePreset === 'photo'
            ? 'Photorealistic cinematic photography, natural lighting, authentic textures, sharp focus.'
            : 'Expressive viral internet meme visual style, witty crocodile/urban streetwear humor, punchy composition, leave clean breathing space for top/bottom meme captions.';
      finalPrompt = [
        `Create a single clean visual asset suitable for JPG sharing in the DilloCrocodillo community gallery.`,
        `Safety rules: absolutely NO nudity, NO erotic content, NO hate speech, NO violence, NO graphic harm, NO illegal content, NO real human personal data.`,
        presetText,
        parsedSource
          ? 'Transform and stylize the uploaded image according to the prompt while preserving its recognizable main subject.'
          : '',
        cleanPrompt || 'Playful confident crocodile wearing streetwear sunglasses in a stylish urban evening setting.',
      ]
        .filter(Boolean)
        .join(' ');
    }

    let imageData: string | null = null;
    let mimeType = 'image/png';
    let engine = 'gemini_interactions';

    try {
      const ai = getGeminiClient();
      const interactionInput = parsedSource
        ? [
            {
              type: 'image' as const,
              data: parsedSource.base64,
              mime_type: parsedSource.mimeType,
            },
            {
              type: 'text' as const,
              text: finalPrompt,
            },
          ]
        : finalPrompt;

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-3.1-flash-lite-image',
          input: interactionInput,
          response_format: {
            type: 'image',
            aspect_ratio: safeRatio,
          },
          store: false,
        });

        const directImg = (interaction as unknown as { output_image?: { data?: string; mime_type?: string } }).output_image;
        if (directImg?.data) {
          imageData = directImg.data;
          mimeType = directImg.mime_type || 'image/png';
        } else {
          const steps = (interaction as unknown as {
            steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string; mime_type?: string }> }>;
          }).steps;
          for (const step of steps ?? []) {
            if (step.type === 'model_output') {
              for (const block of step.content ?? []) {
                if (block.type === 'image' && block.data) {
                  imageData = block.data;
                  mimeType = block.mime_type || 'image/png';
                  break;
                }
              }
            }
            if (imageData) break;
          }
        }
      } catch {
        // Fall through to models.generateContent
      }

      if (!imageData) {
        engine = 'gemini_generate_content';
        const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = parsedSource
          ? [{ inlineData: { data: parsedSource.base64, mimeType: parsedSource.mimeType } }, { text: finalPrompt }]
          : [{ text: finalPrompt }];
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: safeRatio === '16:9' ? '4:3' : safeRatio,
            },
          },
        });
        for (const part of response.candidates?.[0]?.content?.parts ?? []) {
          if (part.thought) continue;
          if (part.inlineData?.data) {
            imageData = part.inlineData.data;
            mimeType = part.inlineData.mimeType || 'image/png';
            break;
          }
        }
      }
    } catch {
      // Fallback handled cleanly below
    }

    if (!imageData) {
      const fallbackDataUrl = buildDilloMemFallbackSvgDataUrl({
        mode: resolvedMode,
        title: cleanPrompt || garment,
        garment,
        decorationLabel: decoLabel,
        aspectRatio: safeRatio,
        stylePreset: stylePreset || 'meme',
      });
      res.json({
        ok: true,
        mode: resolvedMode,
        engine: 'studio_vector_fallback',
        imageUrl: fallbackDataUrl,
        mimeType: 'image/svg+xml',
        message: 'Wygenerowano podgląd studyjny DCD Studio (fallback offline/API).',
      });
      return;
    }

    const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
    const normalizedMime = ext === 'jpg' ? 'image/jpeg' : 'image/png';
    const prefix = resolvedMode === 'apparel' ? 'dillomem_apparel' : 'dillomem';
    const filename = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const outFile = path.resolve(aiAssetsDir, filename);
    let savedPublicUrl = `data:${normalizedMime};base64,${imageData}`;
    try {
      if (outFile.startsWith(aiAssetsDir + path.sep)) {
        fs.writeFileSync(outFile, Buffer.from(imageData, 'base64'));
        savedPublicUrl = `./assets/ai/${filename}`;
      }
    } catch {
      // Keep inline dataUrl fallback so image preview ALWAYS works
    }

    res.json({
      ok: true,
      mode: resolvedMode,
      engine,
      imageUrl: `data:${normalizedMime};base64,${imageData}`,
      serverUrl: savedPublicUrl,
      mimeType: normalizedMime,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Błąd generowania grafiki DilloMem AI.';
    res.status(500).json({ ok: false, message: msg });
  }
});

/**
 * POST /api/dillomem/product-copy
 * Admin-only: generates structured Polish Marketplace listing metadata from an apparel design prompt.
 */
app.post('/api/dillomem/product-copy', async (req, res) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({
        ok: false,
        message: 'Wymagane jest zalogowanie kontem administratora.',
      });
      return;
    }
    if (!caller.isAdmin) {
      res.status(403).json({
        ok: false,
        message: 'Automatyczny opis i publikacja odzieży do Marketplace są dostępne wyłącznie dla administratora.',
      });
      return;
    }

    const { prompt, apparelType, imageUrl, decorationMethod, pricePln } = req.body as {
      prompt?: string;
      apparelType?: string;
      imageUrl?: string;
      decorationMethod?: string;
      pricePln?: number;
    };

    const cleanPrompt = typeof prompt === 'string' ? prompt.trim().slice(0, 700) : '';
    const cleanType = typeof apparelType === 'string' ? apparelType.trim().slice(0, 80) : 'odzież streetwear';
    const cleanImage = typeof imageUrl === 'string' ? imageUrl.trim().slice(0, 300) : '';
    const decoLabel =
      typeof decorationMethod === 'string' && DECORATION_METHOD_LABELS_PL[decorationMethod]
        ? DECORATION_METHOD_LABELS_PL[decorationMethod]
        : 'Druki mieszane (haft + sito)';
    const preferredPrice =
      typeof pricePln === 'number' && Number.isFinite(pricePln) && pricePln > 0
        ? Math.round(pricePln)
        : 289;

    const buildFallbackCopy = () => {
      const cat = cleanType.toLowerCase().includes('bluz')
        ? 'bluzy'
        : cleanType.toLowerCase().includes('kurtk')
        ? 'kurtki'
        : cleanType.toLowerCase().includes('spodn')
        ? 'spodnie'
        : cleanType.toLowerCase().includes('czapk')
        ? 'czapki'
        : cleanType.toLowerCase().includes('maskot')
        ? 'maskotki'
        : cleanType.toLowerCase().includes('figur')
        ? 'figurki_3d'
        : cleanType.toLowerCase().includes('karta') || cleanType.toLowerCase().includes('phygital')
        ? 'phygital'
        : cleanType.toLowerCase().includes('koszul')
        ? 'koszulki'
        : 'streetwear';
      return {
        name: `DCD ${cleanType} · ${cleanPrompt ? cleanPrompt.slice(0, 36) : 'Crocodilia Drop'}`,
        sku: `DCD-DM-${String(Date.now()).slice(-4)}`,
        category: cat,
        subCategory: `${cleanType} · ${decoLabel}`,
        dropName: 'DILLOMEM STUDIO 2026',
        pricePln: preferredPrice,
        variants: ['S', 'M', 'L', 'XL'],
        description: `${cleanType} z autorskiej linii DilloCrocodillo Studio. Zdobienie: ${decoLabel}. ${
          cleanPrompt || 'Limitowany motyw krokodyla z możliwością sparowania Phygital NFC / DPP.'
        }`,
        materials: `100% ciężka bawełna organiczna 320 gsm · technika zdobienia: ${decoLabel}`,
        tags: ['dillomem', 'streetwear', 'phygital', decorationMethod || 'druki_mieszane'],
        patronageSharePct: 15,
        memcoinBonusAmount: Math.max(40, Math.round(preferredPrice * 0.3)),
        includesPhygitalNfc: true,
      };
    };

    const schema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        sku: { type: 'string' },
        category: {
          type: 'string',
          enum: ['koszulki', 'bluzy', 'kurtki', 'spodnie', 'czapki', 'streetwear', 'maskotki', 'figurki_3d', 'akcesoria', 'upominki', 'phygital'],
        },
        subCategory: { type: 'string' },
        dropName: { type: 'string' },
        pricePln: { type: 'number' },
        variants: { type: 'array', items: { type: 'string' } },
        description: { type: 'string' },
        materials: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        patronageSharePct: { type: 'number' },
        memcoinBonusAmount: { type: 'number' },
        includesPhygitalNfc: { type: 'boolean' },
      },
      required: [
        'name',
        'sku',
        'category',
        'subCategory',
        'dropName',
        'pricePln',
        'variants',
        'description',
        'materials',
        'tags',
        'patronageSharePct',
        'memcoinBonusAmount',
        'includesPhygitalNfc',
      ],
    };

    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'Jesteś redaktorem i strategiem katalogu DilloCrocodillo Marketplace. Twórz wyłącznie profesjonalne, atrakcyjne, rzeczowe opisy produktów streetwear w języku polskim, zgodne ze schematem JSON. Bez treści zabronionych.',
        input: `Wygeneruj kompletny opis produktu do Marketplace DilloCrocodillo.\nRodzaj produktu: ${cleanType}\nTechnika zdobienia: ${decoLabel}\nPreferowana cena PLN: ${preferredPrice}\nOpis projektu DilloMem: ${cleanPrompt || 'Kolekcja DilloMem streetwear z motywem krokodyla'}\nŚcieżka podglądu: ${cleanImage || 'brak'}\nWymogi: sku w formacie DCD-DM-XXXX, zachowaj technikę zdobienia w opisie i materiałach.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const rawText = interaction.output_text || '';
      if (rawText) {
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        res.json({ ok: true, copy: { ...parsed, pricePln: parsed.pricePln || preferredPrice } });
        return;
      }
    } catch {
      // Fall back cleanly to deterministic copy
    }

    res.json({ ok: true, copy: buildFallbackCopy(), fallback: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Błąd generowania opisu produktu AI.';
    res.status(500).json({ ok: false, message: msg });
  }
});

// ============================================================
// VideoMem WebRTC Room Signaling (SSE + POST)
// ============================================================

interface VideoMemPeerClient {
  peerId: string;
  nick: string;
  res: express.Response;
}

const videoMemRooms = new Map<string, Map<string, VideoMemPeerClient>>();

function sanitizeRoomId(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

app.get('/api/videomem/room/:roomId/events', (req, res) => {
  const roomId = sanitizeRoomId(req.params.roomId || '');
  const peerId = String(req.query.peerId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const nick = String(req.query.nick || 'Dillo_Croco_User').trim().slice(0, 48);

  if (!roomId || roomId.length < 4 || !peerId) {
    res.status(400).json({ ok: false, message: 'Nieprawidłowy identyfikator pokoju lub uczestnika.' });
    return;
  }

  let room = videoMemRooms.get(roomId);
  if (!room) {
    if (videoMemRooms.size >= 200) {
      const oldestKey = videoMemRooms.keys().next().value;
      if (oldestKey) videoMemRooms.delete(oldestKey);
    }
    room = new Map();
    videoMemRooms.set(roomId, room);
  }
  if (room.size >= 4 && !room.has(peerId)) {
    res.status(429).json({ ok: false, message: 'Pokój Video Mem jest pełny (maks. 4 osoby).' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const existingPeers = Array.from(room.values())
    .filter((p) => p.peerId !== peerId)
    .map((p) => ({ peerId: p.peerId, nick: p.nick }));

  room.set(peerId, { peerId, nick, res });

  res.write(`data: ${JSON.stringify({ type: 'welcome', peers: existingPeers })}\n\n`);
  for (const peer of room.values()) {
    if (peer.peerId !== peerId) {
      try {
        peer.res.write(`data: ${JSON.stringify({ type: 'peer_joined', peerId, nick })}\n\n`);
      } catch {
        // Ignore stale socket
      }
    }
  }

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    const currentRoom = videoMemRooms.get(roomId);
    if (!currentRoom) return;
    currentRoom.delete(peerId);
    for (const peer of currentRoom.values()) {
      try {
        peer.res.write(`data: ${JSON.stringify({ type: 'peer_left', peerId })}\n\n`);
      } catch {
        // Ignore broken stream
      }
    }
    if (currentRoom.size === 0) {
      videoMemRooms.delete(roomId);
    }
  });
});

app.post('/api/videomem/room/:roomId/signal', (req, res) => {
  const roomId = sanitizeRoomId(req.params.roomId || '');
  const { fromPeerId, toPeerId, signalType, payload } = req.body as {
    fromPeerId?: string;
    toPeerId?: string;
    signalType?: 'offer' | 'answer' | 'ice' | 'effect' | 'meme';
    payload?: unknown;
  };
  const safeFrom = String(fromPeerId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const safeTo = toPeerId ? String(toPeerId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : '';
  const allowedTypes = new Set(['offer', 'answer', 'ice', 'effect', 'meme']);

  if (!roomId || !safeFrom || !signalType || !allowedTypes.has(signalType)) {
    res.status(400).json({ ok: false, message: 'Nieprawidłowy sygnał Video Mem.' });
    return;
  }

  const room = videoMemRooms.get(roomId);
  if (!room) {
    res.json({ ok: true, delivered: 0 });
    return;
  }

  const serialized = JSON.stringify({
    type: 'signal',
    fromPeerId: safeFrom,
    signalType,
    payload,
  });

  let delivered = 0;
  for (const peer of room.values()) {
    if (peer.peerId === safeFrom) continue;
    if (safeTo && peer.peerId !== safeTo) continue;
    try {
      peer.res.write(`data: ${serialized}\n\n`);
      delivered += 1;
    } catch {
      // Ignore closed socket
    }
  }
  res.json({ ok: true, delivered });
});

// ============================================================
// Friends Real-Time Presence & Direct Call Invitations (SSE)
// ============================================================

interface CallSessionTicket {
  uid: string;
  expiresAt: number;
}

interface ActiveDirectCall {
  callId: string;
  roomId: string;
  callerUid: string;
  callerNick: string;
  callerAvatar: string;
  calleeUid: string;
  callType: 'video' | 'audio';
  status: 'ringing' | 'accepted';
  createdAt: number;
  ringTimer?: ReturnType<typeof setTimeout>;
}

const callSessionTickets = new Map<string, CallSessionTicket>();
const presenceSockets = new Map<string, Set<express.Response>>();
const activeDirectCalls = new Map<string, ActiveDirectCall>();

function pruneExpiredCallTickets() {
  const now = Date.now();
  for (const [k, v] of callSessionTickets.entries()) {
    if (v.expiresAt <= now) callSessionTickets.delete(k);
  }
  if (callSessionTickets.size > 500) {
    const excess = callSessionTickets.size - 400;
    let i = 0;
    for (const k of callSessionTickets.keys()) {
      callSessionTickets.delete(k);
      i += 1;
      if (i >= excess) break;
    }
  }
}

function sendPresenceEvent(uid: string, event: Record<string, unknown>): number {
  const sockets = presenceSockets.get(uid);
  if (!sockets || sockets.size === 0) return 0;
  const frame = `data: ${JSON.stringify(event)}\n\n`;
  let delivered = 0;
  for (const socket of sockets) {
    try {
      socket.write(frame);
      delivered += 1;
    } catch {
      sockets.delete(socket);
    }
  }
  if (sockets.size === 0) {
    presenceSockets.delete(uid);
  }
  return delivered;
}

function broadcastPresenceChange(uid: string, online: boolean) {
  const frame = `data: ${JSON.stringify({ type: online ? 'presence:online' : 'presence:offline', uid })}\n\n`;
  for (const [targetUid, sockets] of presenceSockets.entries()) {
    if (targetUid === uid) continue;
    for (const socket of sockets) {
      try {
        socket.write(frame);
      } catch {
        sockets.delete(socket);
      }
    }
    if (sockets.size === 0) {
      presenceSockets.delete(targetUid);
    }
  }
}

function sanitizeAvatarUrl(raw: unknown): string {
  const str = String(raw || '').trim();
  if (str.startsWith('./assets/') || str.startsWith('https://')) {
    return str.slice(0, 260);
  }
  return './assets/avatars/croc_meme_1.jpg';
}

function clearActiveCall(callId: string) {
  const existing = activeDirectCalls.get(callId);
  if (!existing) return null;
  if (existing.ringTimer) clearTimeout(existing.ringTimer);
  activeDirectCalls.delete(callId);
  return existing;
}

app.post('/api/calls/session', async (req, res) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, message: 'Wymagane logowanie.' });
      return;
    }
    pruneExpiredCallTickets();
    const ticket = crypto.randomBytes(24).toString('hex');
    callSessionTickets.set(ticket, {
      uid: caller.uid,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    res.json({
      ok: true,
      ticket,
      onlineUids: Array.from(presenceSockets.keys()),
    });
  } catch {
    res.status(500).json({ ok: false, message: 'Błąd tworzenia sesji połączeń.' });
  }
});

app.get('/api/calls/events', (req, res) => {
  pruneExpiredCallTickets();
  const ticket = String(req.query.ticket || '').trim();
  const session = callSessionTickets.get(ticket);
  if (!session || session.expiresAt <= Date.now()) {
    res.status(401).json({ ok: false, message: 'Nieprawidłowy lub wygasły bilet sesji.' });
    return;
  }

  // Consume ticket once so URLs cannot be replayed
  callSessionTickets.delete(ticket);

  const uid = session.uid;
  let sockets = presenceSockets.get(uid);
  const wasOffline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set();
    presenceSockets.set(uid, sockets);
  }
  if (sockets.size >= 6) {
    const oldest = sockets.values().next().value;
    if (oldest) sockets.delete(oldest);
  }
  sockets.add(res);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `data: ${JSON.stringify({
      type: 'init',
      onlineUids: Array.from(presenceSockets.keys()),
    })}\n\n`
  );

  if (wasOffline) {
    broadcastPresenceChange(uid, true);
  }

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    const current = presenceSockets.get(uid);
    if (!current) return;
    current.delete(res);
    if (current.size === 0) {
      presenceSockets.delete(uid);
      broadcastPresenceChange(uid, false);
      // Cancel any pending ringing calls initiated by this disconnected user
      for (const [callId, call] of activeDirectCalls.entries()) {
        if (call.callerUid === uid && call.status === 'ringing') {
          clearActiveCall(callId);
          sendPresenceEvent(call.calleeUid, { type: 'call:cancelled', callId });
        }
      }
    }
  });
});

app.post('/api/calls/invite', async (req, res) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, message: 'Wymagane logowanie.' });
      return;
    }

    const body = (req.body || {}) as {
      calleeUid?: string;
      callType?: 'video' | 'audio';
      roomId?: string;
      callerNick?: string;
      callerAvatar?: string;
    };

    const calleeUid = String(body.calleeUid || '').trim().slice(0, 128);
    const callType: 'video' | 'audio' = body.callType === 'audio' ? 'audio' : 'video';
    const roomId = sanitizeRoomId(String(body.roomId || ''));
    const callerNick = String(body.callerNick || 'Znajomy DCD').trim().slice(0, 80);
    const callerAvatar = sanitizeAvatarUrl(body.callerAvatar);

    if (!calleeUid || calleeUid === caller.uid || roomId.length < 4) {
      res.status(400).json({ ok: false, message: 'Nieprawidłowe dane połączenia.' });
      return;
    }

    const calleeSockets = presenceSockets.get(calleeUid);
    if (!calleeSockets || calleeSockets.size === 0) {
      res.json({ ok: true, delivered: false, reason: 'offline' });
      return;
    }

    // Limit active calls map size
    if (activeDirectCalls.size > 500) {
      const oldestKey = activeDirectCalls.keys().next().value;
      if (oldestKey) clearActiveCall(oldestKey);
    }

    const callId = `call_${crypto.randomBytes(10).toString('hex')}`;
    const ringTimer = setTimeout(() => {
      const pending = activeDirectCalls.get(callId);
      if (pending && pending.status === 'ringing') {
        clearActiveCall(callId);
        sendPresenceEvent(pending.callerUid, { type: 'call:timeout', callId });
        sendPresenceEvent(pending.calleeUid, { type: 'call:cancelled', callId });
      }
    }, 45000);

    const record: ActiveDirectCall = {
      callId,
      roomId,
      callerUid: caller.uid,
      callerNick,
      callerAvatar,
      calleeUid,
      callType,
      status: 'ringing',
      createdAt: Date.now(),
      ringTimer,
    };
    activeDirectCalls.set(callId, record);

    const delivered = sendPresenceEvent(calleeUid, {
      type: 'call:incoming',
      callId,
      roomId,
      callerUid: caller.uid,
      callerNick,
      callerAvatar,
      callType,
      createdAt: record.createdAt,
    });

    if (delivered === 0) {
      clearActiveCall(callId);
      res.json({ ok: true, delivered: false, reason: 'offline' });
      return;
    }

    res.json({ ok: true, delivered: true, callId, roomId });
  } catch {
    res.status(500).json({ ok: false, message: 'Błąd inicjowania połączenia.' });
  }
});

app.post('/api/calls/respond', async (req, res) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ ok: false, message: 'Wymagane logowanie.' });
      return;
    }

    const body = (req.body || {}) as {
      callId?: string;
      action?: 'accept' | 'reject' | 'cancel' | 'end';
    };
    const callId = String(body.callId || '').trim().slice(0, 64);
    const action = body.action;
    if (!callId || !action || !['accept', 'reject', 'cancel', 'end'].includes(action)) {
      res.status(400).json({ ok: false, message: 'Nieprawidłowa odpowiedź na połączenie.' });
      return;
    }

    const record = activeDirectCalls.get(callId);
    if (!record) {
      res.json({ ok: true, stale: true });
      return;
    }

    const isCaller = record.callerUid === caller.uid;
    const isCallee = record.calleeUid === caller.uid;
    if (!isCaller && !isCallee) {
      res.status(403).json({ ok: false, message: 'Brak uprawnień do tego połączenia.' });
      return;
    }

    if (action === 'accept' && isCallee) {
      if (record.ringTimer) {
        clearTimeout(record.ringTimer);
        record.ringTimer = undefined;
      }
      record.status = 'accepted';
      sendPresenceEvent(record.callerUid, {
        type: 'call:accepted',
        callId: record.callId,
        roomId: record.roomId,
      });
      // Dismiss ringing overlay on other tabs of callee
      sendPresenceEvent(record.calleeUid, {
        type: 'call:dismissed',
        callId: record.callId,
      });
    } else if (action === 'reject' && isCallee) {
      clearActiveCall(callId);
      sendPresenceEvent(record.callerUid, { type: 'call:rejected', callId });
      sendPresenceEvent(record.calleeUid, { type: 'call:dismissed', callId });
    } else if (action === 'cancel' && isCaller) {
      clearActiveCall(callId);
      sendPresenceEvent(record.calleeUid, { type: 'call:cancelled', callId });
    } else if (action === 'end') {
      clearActiveCall(callId);
      const otherUid = isCaller ? record.calleeUid : record.callerUid;
      sendPresenceEvent(otherUid, { type: 'call:ended', callId });
    } else {
      res.status(400).json({ ok: false, message: 'Nieprawidłowa akcja dla uczestnika połączenia.' });
      return;
    }

    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, message: 'Błąd obsługi połączenia.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DilloCrocodillo server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

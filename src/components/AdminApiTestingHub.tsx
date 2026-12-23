import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  Globe,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ConnectorAuthMode, ConnectorStatus, HabitatType, Reptile } from '../types';
import { CONNECTOR_STATUS_LABELS } from '../types';

interface SyncLogEntry {
  id: string;
  timestamp: string;
  source: string;
  mode: 'SANDBOX' | 'LIVE';
  ok: boolean;
  latencyMs?: number;
  message: string;
}

interface MockValidationResult {
  valid: boolean;
  checks: Array<{ label: string; ok: boolean }>;
  parsed?: Record<string, unknown>;
}

const STATUS_DOT: Record<ConnectorStatus, string> = {
  connected: 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.75)]',
  sandbox: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]',
  disconnected: 'bg-amber-400',
  error: 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.7)]',
};

function randomBetween(min: number, max: number, decimals = 1): number {
  const val = min + Math.random() * (max - min);
  return Number(val.toFixed(decimals));
}

function generateMockPayload(habitat: HabitatType, target?: Reptile): Record<string, unknown> {
  const baseLat = target?.lat ?? (habitat === 'ex-situ' ? 51.1045 : -14.8421);
  const baseLng = target?.lng ?? (habitat === 'ex-situ' ? 17.0741 : 23.1124);
  const nowIso = new Date().toISOString();

  if (habitat === 'ex-situ') {
    const meals = ['Ryba słodkowodna (4.2 kg)', 'Drób z suplementacją Ca/D3 (3.8 kg)', 'Króliki paszowe (2.9 kg)', 'Karp hodowlany (5.1 kg)'];
    const healthOptions = [
      'Norma weterynaryjna · apetyt prawidłowy',
      'Obserwacja po wylince · aktywność wysoka',
      'Kontrola zębowa zaliczona · brak urazów',
      'Temperatura optymalna · termoregulacja stabilna',
    ];
    return {
      schema: 'dcd.zoological.ex_situ.v1',
      mode: 'sandbox_mock',
      capturedAt: nowIso,
      reptileCode: target?.code || 'DC-ZOO-001',
      speciesLatin: target?.speciesLatin || 'Crocodylus niloticus',
      institution: target?.institutionName || 'ZOO Wrocław · Terrarium',
      habitatType: 'ex-situ',
      biometrics: {
        lengthCm: Math.round((target?.sandboxLengthCm ?? 340) + randomBetween(-2, 4, 0)),
        weightKg: randomBetween((target?.sandboxWeightKg ?? 185) - 3, (target?.sandboxWeightKg ?? 185) + 5, 1),
        bodyTempC: randomBetween(28.1, 31.2, 1),
      },
      enclosure: {
        waterTempC: randomBetween(25.8, 28.9, 1),
        airTempC: randomBetween(27.5, 32.0, 1),
        humidityPct: Math.round(randomBetween(68, 86, 0)),
        phLevel: randomBetween(6.8, 7.5, 2),
      },
      feeding: {
        lastMeal: meals[Math.floor(Math.random() * meals.length)],
        nextScheduledHours: Math.round(randomBetween(24, 96, 0)),
      },
      healthStatus: healthOptions[Math.floor(Math.random() * healthOptions.length)],
      cameraLabel: target?.sandboxCameraLabel || 'Kamera Pawilon A · HD Live',
      vitalityScore: Math.round(randomBetween(84, 98, 0)),
      coordinates: {
        lat: Number(baseLat.toFixed(4)),
        lng: Number(baseLng.toFixed(4)),
      },
      citesStatus: target?.citesStatus || 'CITES II',
    };
  }

  const blurKm = Math.round(randomBetween(10, 20, 0));
  const jitterLat = baseLat + randomBetween(-0.08, 0.08, 4);
  const jitterLng = baseLng + randomBetween(-0.09, 0.09, 4);
  const fieldNotes = [
    'Osobnik przebywa w strefie rozlewiskowej · brak zagrożeń kłusowniczych.',
    'Sygnał satelitarny z nadajnika karkowego · aktywność nocna wzmożona.',
    'Zanurzenie długotrwałe w nurcie głównym · temperatura wody stabilna.',
    'W pobliżu potwierdzonego siedliska lęgowego · włączono maskowanie GPS.',
  ];

  return {
    schema: 'dcd.wildlife.in_situ.v1',
    mode: 'sandbox_mock',
    capturedAt: nowIso,
    reptileCode: target?.code || 'DC-WILD-001',
    speciesLatin: target?.speciesLatin || 'Crocodylus niloticus',
    institution: target?.institutionName || 'Global Crocodilia Telemetry Network',
    habitatType: 'in-situ',
    telemetry: {
      transmitterBatteryPct: Math.round(randomBetween(41, 98, 0)),
      signalQualityDbm: Math.round(randomBetween(-92, -61, 0)),
      diveDepthMeters: randomBetween(0.4, 4.8, 1),
      waterTempC: randomBetween(23.5, 29.4, 1),
      delayHours: Math.round(randomBetween(24, 72, 0)),
    },
    maskedLocation: {
      lat: jitterLat,
      lng: jitterLng,
      blurRadiusKm: blurKm,
      antiPoachingMask: true,
    },
    healthStatus: 'Aktywność terenowa prawidłowa · sygnał stabilny',
    fieldNote: fieldNotes[Math.floor(Math.random() * fieldNotes.length)],
    citesStatus: target?.citesStatus || 'CITES I',
    vitalityScore: Math.round(randomBetween(78, 96, 0)),
  };
}

function validateDcdPayload(rawJson: string): MockValidationResult {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const habitat = parsed.habitatType;
    const checks = [
      { label: 'Poprawny format JSON', ok: typeof parsed === 'object' && parsed !== null },
      { label: 'Pole reptileCode (string)', ok: typeof parsed.reptileCode === 'string' && parsed.reptileCode.length >= 2 },
      { label: 'Typ habitatType (ex-situ / in-situ)', ok: habitat === 'ex-situ' || habitat === 'in-situ' },
      { label: 'Znacznik czasu capturedAt', ok: typeof parsed.capturedAt === 'string' },
      {
        label: habitat === 'in-situ' ? 'Ochrona lokalizacji (maskedLocation + antiPoachingMask)' : 'Parametry wybiegu (enclosure.waterTempC)',
        ok:
          habitat === 'in-situ'
            ? Boolean(
                parsed.maskedLocation &&
                  typeof parsed.maskedLocation === 'object' &&
                  (parsed.maskedLocation as Record<string, unknown>).antiPoachingMask === true
              )
            : Boolean(
                parsed.enclosure &&
                  typeof parsed.enclosure === 'object' &&
                  typeof (parsed.enclosure as Record<string, unknown>).waterTempC === 'number'
              ),
      },
      { label: 'Pole healthStatus', ok: typeof parsed.healthStatus === 'string' },
    ];
    return { valid: checks.every((c) => c.ok), checks, parsed };
  } catch {
    return {
      valid: false,
      checks: [{ label: 'Błąd składni JSON — sprawdź nawiasy i przecinki', ok: false }],
    };
  }
}

export const AdminApiTestingHub: React.FC = () => {
  const {
    connectors,
    mapSettings,
    reptiles,
    saveMapSettings,
    saveConnector,
    testConnectorApi,
    saveReptile,
    pushToast,
  } = useApp();

  const [connUrls, setConnUrls] = useState<Record<string, string>>({});
  const [connAuthModes, setConnAuthModes] = useState<Record<string, ConnectorAuthMode>>({});
  const [connTokens, setConnTokens] = useState<Record<string, string>>({});
  const [testingConnId, setTestingConnId] = useState<string | null>(null);
  const [togglingGlobal, setTogglingGlobal] = useState(false);

  const [newConnName, setNewConnName] = useState('');
  const [newConnType, setNewConnType] = useState<'zoo' | 'wildlife'>('zoo');
  const [newConnUrl, setNewConnUrl] = useState('');

  // Mock payload generator state
  const [mockHabitat, setMockHabitat] = useState<HabitatType>('ex-situ');
  const [targetReptileId, setTargetReptileId] = useState<string>(() => reptiles[0]?.id || '');
  const targetReptile = useMemo(
    () => reptiles.find((r) => r.id === targetReptileId) || reptiles[0],
    [reptiles, targetReptileId]
  );
  const [mockJson, setMockJson] = useState<string>(() =>
    JSON.stringify(generateMockPayload('ex-situ', reptiles[0]), null, 2)
  );
  const [validation, setValidation] = useState<MockValidationResult | null>(null);
  const [applyingMock, setApplyingMock] = useState(false);
  const [copiedMock, setCopiedMock] = useState(false);

  // Live run log (in-memory for current admin session)
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([
    {
      id: 'init-1',
      timestamp: new Date().toLocaleTimeString('pl-PL'),
      source: 'API Testing Hub',
      mode: mapSettings.sandboxApiEnabled ? 'SANDBOX' : 'LIVE',
      ok: true,
      message: mapSettings.sandboxApiEnabled
        ? 'Hub uruchomiony w trybie testowym (Sandbox API).'
        : 'Hub uruchomiony w trybie rzeczywistych feedów zewnętrznych (Live API).',
    },
  ]);

  const appendLog = (entry: Omit<SyncLogEntry, 'id' | 'timestamp'>) => {
    setSyncLogs((prev) => [
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('pl-PL'),
      },
      ...prev.slice(0, 7),
    ]);
  };

  // KPI metrics
  const stats = useMemo(() => {
    const connected = connectors.filter((c) => c.status === 'connected').length;
    const sandbox = connectors.filter((c) => c.status === 'sandbox').length;
    const errorOrOff = connectors.filter((c) => c.status === 'error' || c.status === 'disconnected').length;
    const latencies = connectors.map((c) => c.lastLatencyMs).filter((n): n is number => typeof n === 'number' && n > 0);
    const avgLatency = latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
    return { connected, sandbox, errorOrOff, avgLatency };
  }, [connectors]);

  const handleToggleGlobalFeedMode = async () => {
    const nextSandbox = !mapSettings.sandboxApiEnabled;
    setTogglingGlobal(true);
    try {
      await saveMapSettings({ sandboxApiEnabled: nextSandbox });
      appendLog({
        source: 'Przełącznik Globalny',
        mode: nextSandbox ? 'SANDBOX' : 'LIVE',
        ok: true,
        message: nextSandbox
          ? 'Aktywowano tryb testowy (Sandbox). Dane z generatora mock mogą zasilać mapę i Atlas.'
          : 'Aktywowano tryb Live API. System oczekuje na rzeczywiste feedy HTTPS z ogrodów i stacji terenowych.',
      });
    } finally {
      setTogglingGlobal(false);
    }
  };

  const handleRegenerateMock = (hab: HabitatType = mockHabitat, rep: Reptile | undefined = targetReptile) => {
    const payload = generateMockPayload(hab, rep);
    const text = JSON.stringify(payload, null, 2);
    setMockJson(text);
    setValidation(validateDcdPayload(text));
  };

  const handleValidateMock = () => {
    const res = validateDcdPayload(mockJson);
    setValidation(res);
    appendLog({
      source: 'Walidator Schematu DCD',
      mode: 'SANDBOX',
      ok: res.valid,
      message: res.valid
        ? `Payload ${mockHabitat} poprawny (${res.checks.length}/${res.checks.length} testów).`
        : 'Błąd walidacji payloadu mock — sprawdź zaznaczone pola.',
    });
  };

  const handleApplyMockToReptile = async () => {
    if (!targetReptile) {
      pushToast('Brak osobnika', 'Wybierz osobnika docelowego z listy.', 'warning');
      return;
    }
    const res = validateDcdPayload(mockJson);
    setValidation(res);
    if (!res.valid || !res.parsed) {
      pushToast('Nieprawidłowy JSON', 'Popraw błędy walidacji przed zapisem do Firestore.', 'warning');
      return;
    }
    setApplyingMock(true);
    try {
      const p = res.parsed;
      const biometrics = (p.biometrics as Record<string, unknown> | undefined) || {};
      const enclosure = (p.enclosure as Record<string, unknown> | undefined) || {};
      const telemetry = (p.telemetry as Record<string, unknown> | undefined) || {};
      const masked = (p.maskedLocation as Record<string, unknown> | undefined) || {};

      const waterTemp =
        typeof enclosure.waterTempC === 'number'
          ? enclosure.waterTempC
          : typeof telemetry.waterTempC === 'number'
          ? telemetry.waterTempC
          : targetReptile.sandboxWaterTempC;

      const updated: Omit<Reptile, 'createdAt' | 'updatedAt'> = {
        ...targetReptile,
        sandboxLengthCm:
          typeof biometrics.lengthCm === 'number' ? Math.round(biometrics.lengthCm) : targetReptile.sandboxLengthCm,
        sandboxWeightKg:
          typeof biometrics.weightKg === 'number' ? Number(biometrics.weightKg) : targetReptile.sandboxWeightKg,
        sandboxWaterTempC: waterTemp,
        sandboxHealthStatus:
          typeof p.healthStatus === 'string' ? p.healthStatus : targetReptile.sandboxHealthStatus,
        sandboxFieldNote:
          typeof p.fieldNote === 'string'
            ? p.fieldNote
            : `Mock feed ${new Date().toLocaleTimeString('pl-PL')} · ${mockHabitat.toUpperCase()}`,
        sandboxCameraLabel:
          typeof p.cameraLabel === 'string' ? p.cameraLabel : targetReptile.sandboxCameraLabel,
        vitalityScore:
          typeof p.vitalityScore === 'number' ? Math.round(p.vitalityScore) : targetReptile.vitalityScore,
        delayHours:
          typeof telemetry.delayHours === 'number' ? Math.round(telemetry.delayHours) : targetReptile.delayHours,
        lat: typeof masked.lat === 'number' ? masked.lat : targetReptile.lat,
        lng: typeof masked.lng === 'number' ? masked.lng : targetReptile.lng,
      };
      delete (updated as Partial<Reptile>).createdAt;
      delete (updated as Partial<Reptile>).updatedAt;

      await saveReptile(updated, false);
      appendLog({
        source: `Sync Mock → ${targetReptile.code}`,
        mode: 'SANDBOX',
        ok: true,
        message: `Zapisano dane ${mockHabitat} do Firestore dla ${targetReptile.name} (${targetReptile.code}).`,
      });
    } catch (err) {
      appendLog({
        source: `Sync Mock → ${targetReptile.code}`,
        mode: 'SANDBOX',
        ok: false,
        message: err instanceof Error ? err.message : 'Błąd zapisu danych mock.',
      });
    } finally {
      setApplyingMock(false);
    }
  };

  const handleCopyMock = async () => {
    try {
      await navigator.clipboard.writeText(mockJson);
      setCopiedMock(true);
      window.setTimeout(() => setCopiedMock(false), 1600);
    } catch {
      pushToast('Kopiowanie niedostępne', 'Zaznacz JSON ręcznie.', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Global Live Toggle */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[#10B981] font-mono text-[11px] uppercase tracking-[0.08em]">
            <Activity className="w-3.5 h-3.5" />
            <span>API Integration & Testing Hub · Proxy HTTPS</span>
          </div>
          <h2 className="text-xl font-semibold text-[#F5EFE0]">
            Centrum Integracji i Testowania API (Ex-situ & In-situ)
          </h2>
          <p className="text-xs text-[#B4AA8C] leading-relaxed max-w-2xl">
            Monitoruj połączenia z ogrodami zoologicznymi i sieciami telemetrycznymi, generuj testowe payloady JSON
            oraz przełączaj całą platformę między trybem testowym Sandbox a rzeczywistymi feedami API.
          </p>
        </div>

        {/* Live Toggle */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D] shrink-0">
          <div className="text-right">
            <p className="text-[11px] font-mono uppercase text-[#9A8F73]">Źródło danych na żywo</p>
            <p className={`text-xs font-semibold ${mapSettings.sandboxApiEnabled ? 'text-sky-300' : 'text-[#10B981]'}`}>
              {mapSettings.sandboxApiEnabled ? 'Tryb Testowy (Sandbox)' : 'Prawdziwe API (Live Feed)'}
            </p>
          </div>
          <button
            type="button"
            disabled={togglingGlobal}
            onClick={() => void handleToggleGlobalFeedMode()}
            aria-label="Przełącz tryb testowy Sandbox i prawdziwe API Live"
            className={`relative w-14 h-8 rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
              mapSettings.sandboxApiEnabled
                ? 'bg-sky-950/60 border-sky-500/70'
                : 'bg-[#10291B] border-[#10B981]'
            }`}
          >
            <span
              className={`absolute top-1 w-6 h-6 rounded-full transition-transform ${
                mapSettings.sandboxApiEnabled
                  ? 'left-1 bg-sky-400'
                  : 'left-7 bg-[#10B981]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* KPI Status Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-1">
          <span className="text-[#9A8F73] inline-flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-[#10B981]" /> Połączone (Live)
          </span>
          <p className="font-mono text-2xl font-semibold text-[#10B981] tabular-nums">{stats.connected}</p>
        </div>
        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-1">
          <span className="text-[#9A8F73] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-400" /> W trybie Sandbox
          </span>
          <p className="font-mono text-2xl font-semibold text-sky-300 tabular-nums">{stats.sandbox}</p>
        </div>
        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-1">
          <span className="text-[#9A8F73] inline-flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5 text-amber-400" /> Oczekujące / Błąd
          </span>
          <p className="font-mono text-2xl font-semibold text-amber-300 tabular-nums">{stats.errorOrOff}</p>
        </div>
        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-1">
          <span className="text-[#9A8F73] inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#DFB85B]" /> Średnie opóźnienie
          </span>
          <p className="font-mono text-2xl font-semibold text-[#DFB85B] tabular-nums">
            {stats.avgLatency ? `${stats.avgLatency} ms` : '—'}
          </p>
        </div>
      </div>

      {/* Mock Payload Generator (Ex-situ & In-situ) */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-3">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-[#F5EFE0] inline-flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#DFB85B]" />
              <span>Generator testowych payloadów (Zoological & In-situ Tracking)</span>
            </h3>
            <p className="text-[11px] text-[#9A8F73]">
              Twórz realistyczne pakiety danych z ogrodów ZOO lub nadajników terenowych z maskowaniem GPS 10–20 km.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-[#0F0D09] border border-[#332C1D] rounded-lg">
            {(['ex-situ', 'in-situ'] as HabitatType[]).map((hab) => (
              <button
                key={hab}
                type="button"
                onClick={() => {
                  setMockHabitat(hab);
                  const firstMatch = reptiles.find((r) => r.habitatType === hab) || reptiles[0];
                  if (firstMatch) setTargetReptileId(firstMatch.id);
                  handleRegenerateMock(hab, firstMatch);
                }}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                  mockHabitat === hab
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                {hab === 'ex-situ' ? 'Ex-situ (Ogród ZOO)' : 'In-situ (Telemetry GPS)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] text-[#9A8F73]">
                Osobnik docelowy do symulacji i aktualizacji w Firestore
              </label>
              <select
                value={targetReptile?.id || ''}
                onChange={(e) => {
                  const next = reptiles.find((r) => r.id === e.target.value);
                  setTargetReptileId(e.target.value);
                  handleRegenerateMock(mockHabitat, next);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0]"
              >
                {reptiles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code}) · {r.habitatType}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              value={mockJson}
              onChange={(e) => setMockJson(e.target.value)}
              rows={13}
              spellCheck={false}
              className="w-full p-3.5 font-mono text-[11px] leading-relaxed bg-[#0B0A07] border border-[#332C1D] rounded-xl text-[#E4CA86] focus:border-[#DFB85B]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleRegenerateMock()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Generuj nowy
              </button>
              <button
                type="button"
                onClick={handleValidateMock}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#10B981] hover:text-[#10B981] cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Waliduj schemat DCD
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMock()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedMock ? 'Skopiowano' : 'Kopiuj JSON'}
              </button>
              <button
                type="button"
                disabled={applyingMock || !targetReptile}
                onClick={() => void handleApplyMockToReptile()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer ml-auto"
              >
                <Play className="w-3.5 h-3.5" />
                {applyingMock ? 'Zapisywanie...' : 'Zastosuj do osobnika w Firestore'}
              </button>
            </div>
          </div>

          {/* Validation & Live Log Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] p-3.5 space-y-2.5">
              <p className="font-semibold text-[#F5EFE0]">Wynik walidacji schematu</p>
              {!validation ? (
                <p className="text-[11px] text-[#9A8F73]">
                  Kliknij „Waliduj schemat DCD”, aby sprawdzić zgodność payloadu przed zapisem.
                </p>
              ) : (
                <ul className="space-y-1.5 text-[11px]">
                  {validation.checks.map((chk, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      {chk.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                      )}
                      <span className={chk.ok ? 'text-[#D6CAA8]' : 'text-red-300'}>{chk.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] p-3.5 space-y-2.5">
              <p className="font-semibold text-[#F5EFE0]">Dziennik testów i synchronizacji</p>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {syncLogs.map((log) => (
                  <div key={log.id} className="border-b border-[#1E1A11] pb-2 last:border-b-0 text-[11px] space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono font-semibold ${log.ok ? 'text-[#10B981]' : 'text-red-400'}`}>
                        [{log.mode}] {log.source}
                      </span>
                      <span className="font-mono text-[#8C8266]">{log.timestamp}</span>
                    </div>
                    <p className="text-[#B4AA8C] leading-snug">
                      {log.message}
                      {log.latencyMs ? ` (${log.latencyMs} ms)` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Connector Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F5EFE0]">
            Konektory instytucji partnerskich ({connectors.length})
          </h3>
          <span className="text-[11px] text-[#9A8F73]">
            Tokeny użyte do testów pozostają wyłącznie w pamięci RAM przeglądarki.
          </span>
        </div>

        {connectors.map((c) => {
          const urlVal = connUrls[c.id] ?? c.endpointUrl;
          const authVal = connAuthModes[c.id] ?? c.authMode;
          const tokenVal = connTokens[c.id] ?? '';
          const testing = testingConnId === c.id;

          return (
            <div key={c.id} className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#332C1D] pb-3">
                <div className="flex items-start gap-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${STATUS_DOT[c.status]}`} />
                  <div>
                    <h4 className="text-sm font-semibold text-[#F5EFE0]">{c.name}</h4>
                    <p className="text-[#9A8F73]">
                      {c.institutionType === 'zoo'
                        ? 'Ogród zoologiczny / ośrodek ex-situ'
                        : 'Instytucja ochrony przyrody in-situ'}{' '}
                      · ID: <span className="font-mono">{c.id}</span>
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-xs font-medium ${
                    c.status === 'connected'
                      ? 'text-[#10B981]'
                      : c.status === 'sandbox'
                      ? 'text-sky-300'
                      : c.status === 'error'
                      ? 'text-red-400'
                      : 'text-amber-300'
                  }`}
                >
                  {CONNECTOR_STATUS_LABELS[c.status]}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-6 space-y-1">
                  <label className="text-[11px] text-[#9A8F73]">Endpoint HTTPS (JSON)</label>
                  <input
                    type="url"
                    maxLength={300}
                    value={urlVal}
                    onChange={(e) => setConnUrls((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="https://api.instytucja.org/v1/reptiles"
                    className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="md:col-span-3 space-y-1">
                  <label className="text-[11px] text-[#9A8F73]">Autoryzacja</label>
                  <select
                    value={authVal}
                    onChange={(e) =>
                      setConnAuthModes((prev) => ({
                        ...prev,
                        [c.id]: e.target.value as ConnectorAuthMode,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  >
                    <option value="none">Brak (publiczny)</option>
                    <option value="bearer_header">Bearer Token</option>
                    <option value="api_key_header">X-API-Key</option>
                  </select>
                </div>
                <div className="md:col-span-3 space-y-1">
                  <label className="text-[11px] text-[#9A8F73]">Token testowy (RAM)</label>
                  <input
                    type="password"
                    value={tokenVal}
                    onChange={(e) => setConnTokens((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    placeholder="opcjonalny"
                    className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#B4AA8C]">
                Ostatni status: {c.lastMessage}
                {c.lastLatencyMs ? ` (${c.lastLatencyMs} ms)` : ''}
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    setTestingConnId(c.id);
                    try {
                      const result = await testConnectorApi(
                        { ...c, endpointUrl: urlVal, authMode: authVal },
                        tokenVal
                      );
                      appendLog({
                        source: c.name,
                        mode: 'LIVE',
                        ok: result.ok,
                        latencyMs: result.latencyMs,
                        message: result.message,
                      });
                    } finally {
                      setTestingConnId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  {testing ? 'Testowanie...' : 'Testuj połączenie HTTPS'}
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={async () => {
                    const hab: HabitatType = c.institutionType === 'zoo' ? 'ex-situ' : 'in-situ';
                    const matched = reptiles.find((r) => r.connectorId === c.id) || reptiles.find((r) => r.habitatType === hab) || reptiles[0];
                    setMockHabitat(hab);
                    if (matched) setTargetReptileId(matched.id);
                    const payload = generateMockPayload(hab, matched);
                    const text = JSON.stringify(payload, null, 2);
                    setMockJson(text);
                    const valRes = validateDcdPayload(text);
                    setValidation(valRes);
                    const mockLatency = Math.round(randomBetween(18, 64, 0));
                    await saveConnector(
                      {
                        id: c.id,
                        name: c.name,
                        institutionType: c.institutionType,
                        endpointUrl: urlVal.trim(),
                        authMode: authVal,
                        status: 'sandbox',
                        syncIntervalMin: c.syncIntervalMin,
                        lastLatencyMs: mockLatency,
                        lastTestedAt: new Date().toISOString(),
                        lastMessage: `Mock ${hab.toUpperCase()} OK (${valRes.checks.filter((x) => x.ok).length}/${valRes.checks.length})`,
                      },
                      false
                    );
                    appendLog({
                      source: `${c.name} (Mock)`,
                      mode: 'SANDBOX',
                      ok: valRes.valid,
                      latencyMs: mockLatency,
                      message: `Wygenerowano i zweryfikowano dane ${hab} dla ${matched?.code || 'wzoru'}.`,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-500/50 bg-sky-950/30 text-sky-300 hover:border-sky-400 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Testuj Mock (Sandbox)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const nextStatus: ConnectorStatus = c.status === 'sandbox' ? 'disconnected' : 'sandbox';
                    await saveConnector(
                      {
                        id: c.id,
                        name: c.name,
                        institutionType: c.institutionType,
                        endpointUrl: urlVal.trim(),
                        authMode: authVal,
                        status: nextStatus,
                        syncIntervalMin: c.syncIntervalMin,
                        lastMessage:
                          nextStatus === 'sandbox'
                            ? 'Aktywowano tryb testowy Sandbox dla tego konektora.'
                            : 'Wyłączono tryb Sandbox. Oczekuje na API.',
                      },
                      false
                    );
                    appendLog({
                      source: c.name,
                      mode: nextStatus === 'sandbox' ? 'SANDBOX' : 'LIVE',
                      ok: true,
                      message: nextStatus === 'sandbox' ? 'Przełączono w tryb Sandbox.' : 'Przełączono w oczekiwanie Live API.',
                    });
                  }}
                  className="px-3.5 py-2 rounded-lg border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
                >
                  {c.status === 'sandbox' ? 'Przełącz na Live' : 'Ustaw tryb Sandbox'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void saveConnector(
                      {
                        id: c.id,
                        name: c.name,
                        institutionType: c.institutionType,
                        endpointUrl: urlVal.trim(),
                        authMode: authVal,
                        status: c.status,
                        syncIntervalMin: c.syncIntervalMin,
                        lastMessage: c.lastMessage,
                      },
                      false
                    )
                  }
                  className="px-3.5 py-2 rounded-lg text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                >
                  Zapisz URL
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add new connector */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newConnName.trim()) return;
          await saveConnector(
            {
              id: '',
              name: newConnName.trim(),
              institutionType: newConnType,
              endpointUrl: newConnUrl.trim(),
              authMode: 'bearer_header',
              status: 'disconnected',
              syncIntervalMin: 60,
              lastMessage: 'Nowy konektor dodany. Oczekuje na test połączenia HTTPS.',
            },
            true
          );
          appendLog({
            source: newConnName.trim(),
            mode: 'LIVE',
            ok: true,
            message: 'Dodano nowy konektor instytucji.',
          });
          setNewConnName('');
          setNewConnUrl('');
        }}
        className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4 text-xs"
      >
        <h3 className="text-sm font-semibold text-[#F5EFE0] inline-flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#DFB85B]" />
          Dodaj nowy konektor instytucji
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            maxLength={140}
            value={newConnName}
            onChange={(e) => setNewConnName(e.target.value)}
            placeholder="Nazwa ogrodu / ośrodka"
            className="px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
          />
          <select
            value={newConnType}
            onChange={(e) => setNewConnType(e.target.value as 'zoo' | 'wildlife')}
            className="px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
          >
            <option value="zoo">Ogród zoologiczny (ex-situ)</option>
            <option value="wildlife">Instytucja terenowa (in-situ)</option>
          </select>
          <input
            type="url"
            maxLength={300}
            value={newConnUrl}
            onChange={(e) => setNewConnUrl(e.target.value)}
            placeholder="https://... (opcjonalnie)"
            className="px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 font-semibold rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
        >
          Dodaj konektor
        </button>
      </form>
    </div>
  );
};

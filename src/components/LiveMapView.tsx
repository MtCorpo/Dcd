import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from '@vis.gl/react-google-maps';
import {
  Activity,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  HeartHandshake,
  Plug,
  Search,
  Settings,
  Shield,
  Thermometer,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveReptileLocation, type ResolvedReptileLocation } from '../lib/geoPrivacy';
import { SafeImage } from './SafeImage';
import { ShareReptileButton } from './ShareReptileButton';
import type { HabitatType, Reptile, SpeciesGroup } from '../types';
import { CONNECTOR_STATUS_LABELS, SPECIES_GROUP_LABELS } from '../types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface ResolvedMarkerItem {
  reptile: Reptile;
  loc: ResolvedReptileLocation;
}

interface CircleInstance {
  setMap: (map: unknown | null) => void;
  addListener: (eventName: string, handler: () => void) => void;
}

interface GoogleMapsRuntime {
  maps?: {
    Circle?: new (opts: {
      map: unknown;
      center: { lat: number; lng: number };
      radius: number;
      strokeColor: string;
      strokeOpacity: number;
      strokeWeight: number;
      fillColor: string;
      fillOpacity: number;
      clickable: boolean;
      zIndex: number;
    }) => CircleInstance;
    event?: {
      clearInstanceListeners: (instance: unknown) => void;
    };
  };
}

/**
 * Imperative Google Maps Circle overlay manager for admin-controlled location blurring.
 * Stores circle instances strictly in useRef per @vis.gl/react-google-maps guidelines.
 */
const BlurZoneLayer: React.FC<{
  items: ResolvedMarkerItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}> = ({ items, selectedId, onSelect }) => {
  const map = useMap();
  const circlesRef = useRef<CircleInstance[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const signature = useMemo(
    () =>
      items
        .map(
          (i) =>
            `${i.reptile.id}:${i.loc.isBlurred ? 1 : 0}:${i.loc.displayLat.toFixed(4)}:${i.loc.displayLng.toFixed(4)}:${i.loc.blurRadiusMeters}:${selectedId === i.reptile.id ? 1 : 0}`
        )
        .join('|'),
    [items, selectedId]
  );

  useEffect(() => {
    const g = (window as unknown as { google?: GoogleMapsRuntime }).google;
    const CircleCtor = g?.maps?.Circle;
    if (!map || !CircleCtor) return;

    // Clean previous circles
    for (const c of circlesRef.current) {
      g?.maps?.event?.clearInstanceListeners(c);
      c.setMap(null);
    }
    circlesRef.current = [];

    for (const { reptile, loc } of items) {
      if (!loc.isBlurred || loc.blurRadiusMeters <= 0) continue;
      const isSelected = reptile.id === selectedId;
      const circle = new CircleCtor({
        map,
        center: { lat: loc.displayLat, lng: loc.displayLng },
        radius: loc.blurRadiusMeters,
        strokeColor: isSelected ? '#DFB85B' : '#F59E0B',
        strokeOpacity: isSelected ? 0.95 : 0.72,
        strokeWeight: isSelected ? 2 : 1.5,
        fillColor: isSelected ? '#DFB85B' : '#F59E0B',
        fillOpacity: isSelected ? 0.22 : 0.14,
        clickable: true,
        zIndex: isSelected ? 20 : 10,
      });
      circle.addListener('click', () => {
        onSelectRef.current(reptile.id);
      });
      circlesRef.current.push(circle);
    }

    return () => {
      for (const c of circlesRef.current) {
        g?.maps?.event?.clearInstanceListeners(c);
        c.setMap(null);
      }
      circlesRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);

  return null;
};

/**
 * Syncs Google Map camera gently when the user chooses a reptile from the list or arrives via link.
 */
const MapCameraController: React.FC<{
  target: { lat: number; lng: number; zoom: number; nonce: number } | null;
}> = ({ target }) => {
  const map = useMap();
  const targetKey = target ? `${target.lat}:${target.lng}:${target.zoom}:${target.nonce}` : '';

  useEffect(() => {
    if (!map || !target) return;
    map.panTo({ lat: target.lat, lng: target.lng });
    map.setZoom(target.zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, targetKey]);

  return null;
};

export const LiveMapView: React.FC = () => {
  const {
    reptiles,
    connectors,
    mapSettings,
    isAdmin,
    localSandboxPreview,
    setLocalSandboxPreview,
    effectiveSandboxActive,
    focusReptileCode,
    clearFocusReptile,
    adoptDigitalGuardian,
    user,
    signInWithGoogle,
    pushToast,
    setView,
  } = useApp();

  const [habitatFilter, setHabitatFilter] = useState<'all' | HabitatType>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | SpeciesGroup>('all');
  const [speciesFilter, setSpeciesFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminShowExact, setAdminShowExact] = useState(false);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'terrain' | 'hybrid'>('terrain');
  const [selectedId, setSelectedId] = useState<string | null>(reptiles[0]?.id ?? null);
  const [cameraTarget, setCameraTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  } | null>(null);
  const [adoptModalOpen, setAdoptModalOpen] = useState(false);
  const [adoptDonationPln, setAdoptDonationPln] = useState(35);
  const [adoptSharePct, setAdoptSharePct] = useState(12);
  const [adopting, setAdopting] = useState(false);
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [liveCamOpen, setLiveCamOpen] = useState(false);

  const uniqueSpecies = useMemo(() => {
    const names = Array.from(new Set(reptiles.map((r) => r.speciesPl)));
    return names.sort((a, b) => a.localeCompare(b, 'pl'));
  }, [reptiles]);

  const filteredReptiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reptiles.filter((r) => {
      if (habitatFilter !== 'all' && r.habitatType !== habitatFilter) return false;
      if (groupFilter !== 'all' && r.speciesGroup !== groupFilter) return false;
      if (speciesFilter !== 'all' && r.speciesPl !== speciesFilter) return false;
      if (q) {
        const hay = `${r.name} ${r.code} ${r.speciesPl} ${r.speciesLatin} ${r.institutionName} ${r.country} ${r.microchipId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reptiles, habitatFilter, groupFilter, speciesFilter, searchQuery]);

  const resolvedItems: ResolvedMarkerItem[] = useMemo(
    () =>
      filteredReptiles.map((reptile) => ({
        reptile,
        loc: resolveReptileLocation(reptile, mapSettings, isAdmin && adminShowExact),
      })),
    [filteredReptiles, mapSettings, isAdmin, adminShowExact]
  );

  // Focus reptile when redirected from Marketplace or DPP passport
  useEffect(() => {
    if (!focusReptileCode) return;
    const targetRep = reptiles.find((r) => r.code === focusReptileCode);
    if (targetRep) {
      setHabitatFilter('all');
      setGroupFilter('all');
      setSpeciesFilter('all');
      setSearchQuery('');
      setSelectedId(targetRep.id);
      const loc = resolveReptileLocation(targetRep, mapSettings, isAdmin && adminShowExact);
      setCameraTarget({
        lat: loc.displayLat,
        lng: loc.displayLng,
        zoom: loc.isBlurred ? 9 : 11,
        nonce: Date.now(),
      });
    }
    clearFocusReptile();
  }, [focusReptileCode, reptiles, mapSettings, isAdmin, adminShowExact, clearFocusReptile]);

  const selectedItem = useMemo(
    () => resolvedItems.find((i) => i.reptile.id === selectedId) ?? null,
    [resolvedItems, selectedId]
  );

  const selectedConnector = useMemo(() => {
    if (!selectedItem) return null;
    return connectors.find((c) => c.id === selectedItem.reptile.connectorId) ?? null;
  }, [selectedItem, connectors]);

  const isSelectedApiUnlocked = Boolean(
    effectiveSandboxActive ||
      selectedConnector?.status === 'connected' ||
      selectedConnector?.status === 'sandbox'
  );

  const selectedApiSourceLabel =
    selectedConnector?.status === 'connected'
      ? 'Połączone API instytucji (HTTPS)'
      : 'Dane testowe · Sandbox API';

  const exSituCount = useMemo(() => reptiles.filter((r) => r.habitatType === 'ex-situ').length, [reptiles]);
  const inSituCount = useMemo(() => reptiles.filter((r) => r.habitatType === 'in-situ').length, [reptiles]);
  const blurredCount = useMemo(
    () => resolvedItems.filter((i) => i.loc.isBlurred).length,
    [resolvedItems]
  );

  const handleSelectReptile = (item: ResolvedMarkerItem, shouldPan = true) => {
    setSelectedId(item.reptile.id);
    setProfileExpanded(false);
    setLiveCamOpen(false);
    if (shouldPan) {
      setCameraTarget({
        lat: item.loc.displayLat,
        lng: item.loc.displayLng,
        zoom: item.loc.isBlurred ? 9 : 11,
        nonce: Date.now(),
      });
    }
  };

  const resetWorldView = () => {
    setCameraTarget({ lat: 16, lng: 14, zoom: 2, nonce: Date.now() });
  };

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-6">
      {/* Header & Honest API Status Banner */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#332C1D] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#E4CA86] tracking-wide">
            DCD · MTC Grupa · Rejestr mikroczipów ISO · {reptiles.length} osobników ({exSituCount} ex-situ / {inSituCount} in-situ)
          </p>
          <h1 className="font-stencil text-3xl sm:text-4xl uppercase tracking-[0.025em] text-[#F5EFE0]">
            Interaktywna mapa live gadów
          </h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Lokalizuj zaczipowane krokodyle, kajmany, aligatory i gawiale w ośrodkach partnerskich oraz środowisku
            naturalnym. Wrażliwe pozycje in-situ chroni warstwa abstrakcji (blurring) sterowana przez administratora.
          </p>
        </div>

        {/* RBAC: Admin API / Sandbox Switch vs Public Conservation Summary */}
        {isAdmin ? (
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F5EFE0]">
                <Plug className="w-3.5 h-3.5 text-[#DFB85B]" />
                <span>
                  {effectiveSandboxActive
                    ? 'API instytucji: Tryb testowy (Sandbox)'
                    : 'API instytucji: Gotowe do podłączenia'}
                </span>
              </div>
              <p className="text-xs text-[#9A8F73] max-w-[290px]">
                {effectiveSandboxActive
                  ? 'Wyświetlasz przykładowe odczyty biometryczne (Admin Sandbox).'
                  : 'Zarządzaj endpointami i parametrami API instytucji w Panelu Administratora.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setLocalSandboxPreview(!localSandboxPreview)}
              aria-pressed={effectiveSandboxActive}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveSandboxActive
                  ? 'bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972]'
                  : 'bg-[#1E1A11] text-[#F5EFE0] border border-[#4D422B] hover:border-[#DFB85B]'
              }`}
            >
              {effectiveSandboxActive ? 'Wyłącz Sandbox API' : 'Włącz test Sandbox'}
            </button>
          </div>
        ) : (
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 flex items-center gap-3 shrink-0">
            <Shield className="w-5 h-5 text-[#10B981] shrink-0" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-[#F5EFE0]">Otwarty Monitoring ZOO &amp; Natura</p>
              <p className="text-[#9A8F73] max-w-[260px]">
                Pinezki ex-situ wskazują ogrody ZOO, a dzikie osobniki chroni strefa bezpieczeństwa.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Filters & Blurring Control Bar */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Ex-situ / In-situ Segmented Switch */}
          <div
            role="group"
            aria-label="Tryb środowiska"
            className="inline-flex items-center gap-1 p-1 bg-[#15120C] border border-[#332C1D] rounded-lg"
          >
            {(
              [
                { id: 'all', label: `Wszystkie (${reptiles.length})` },
                { id: 'ex-situ', label: `Ex-situ · Ośrodki (${exSituCount})` },
                { id: 'in-situ', label: `In-situ · Natura (${inSituCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHabitatFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  habitatFilter === tab.id
                    ? 'bg-[#DFB85B] text-[#0B0A07]'
                    : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Species Dropdown */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8C8266] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Szukaj nazwy, kodu, chipu..."
                className="pl-9 pr-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder:text-[#8C8266] w-56 focus:border-[#DFB85B]"
              />
            </div>

            <select
              aria-label="Filtruj dokładny gatunek"
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] focus:border-[#DFB85B] cursor-pointer"
            >
              <option value="all">Wszystkie gatunki ({uniqueSpecies.length})</option>
              {uniqueSpecies.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>

            <select
              aria-label="Warstwa podkładu mapy"
              value={mapTypeId}
              onChange={(e) => setMapTypeId(e.target.value as 'roadmap' | 'terrain' | 'hybrid')}
              className="px-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0] focus:border-[#DFB85B] cursor-pointer"
            >
              <option value="terrain">Teren</option>
              <option value="roadmap">Mapa standardowa</option>
              <option value="hybrid">Satelita</option>
            </select>

            <button
              type="button"
              onClick={resetWorldView}
              className="px-3 py-2 text-xs font-medium bg-[#15120C] border border-[#332C1D] hover:border-[#4D422B] rounded-lg text-[#D6CAA8] hover:text-[#F5EFE0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Widok globalny
            </button>
          </div>
        </div>

        {/* Species Group Filter Row + Blurring Status Line */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div role="group" aria-label="Grupy gatunków" className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                groupFilter === 'all'
                  ? 'bg-[#1E1A11] border-[#DFB85B] text-[#F5EFE0]'
                  : 'bg-transparent border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
              }`}
            >
              Wszystkie rodziny
            </button>
            {(['krokodyle', 'kajmany', 'aligatory', 'gawiale'] as SpeciesGroup[]).map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  groupFilter === grp
                    ? 'bg-[#1E1A11] border-[#DFB85B] text-[#F5EFE0]'
                    : 'bg-transparent border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                {SPECIES_GROUP_LABELS[grp]}
              </button>
            ))}
          </div>

          {/* Blurring Layer Telemetry Summary (Clean unboxed text, plus Admin toggle) */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#B4AA8C] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              Warstwa abstrakcji (blur):{' '}
              <strong className="text-[#F5EFE0] font-medium">
                {mapSettings.blurEnabled && !(isAdmin && adminShowExact)
                  ? `Aktywna (±${mapSettings.blurRadiusKm} km · ${blurredCount} stref)`
                  : isAdmin && adminShowExact
                  ? 'Podgląd dokładny (Admin)'
                  : 'Wyłączona przez Admina'}
              </strong>
            </span>
            <span aria-hidden="true" className="text-[#4D422B]">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#B4AA8C]" />
              Opóźnienie in-situ: min. {mapSettings.inSituDelayHours} h
            </span>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setAdminShowExact((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-[#1E1A11] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {adminShowExact ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {adminShowExact ? 'Włącz podgląd klienta' : 'Pokaż dokładne GPS'}
                </button>
                <button
                  type="button"
                  onClick={() => setView('admin')}
                  className="inline-flex items-center gap-1 text-xs text-[#B4AA8C] hover:text-[#F5EFE0] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Ustawienia blur
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Viewport: Google Map + Reptile Inspector Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Map Container (Explicit height required per CF2!) */}
        <div className="lg:col-span-8 bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden flex flex-col">
          <div className="relative w-full h-[460px] lg:h-[640px]">
            {MAPS_API_KEY ? (
              <APIProvider apiKey={MAPS_API_KEY} language="pl" region="PL">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={{ lat: 18, lng: 14 }}
                  defaultZoom={2}
                  minZoom={2}
                  mapTypeId={mapTypeId}
                  gestureHandling="greedy"
                  streetViewControl={false}
                  fullscreenControl={true}
                  mapTypeControl={false}
                  style={{ width: '100%', height: '100%' }}
                >
                  <MapCameraController target={cameraTarget} />
                  <BlurZoneLayer
                    items={resolvedItems}
                    selectedId={selectedId}
                    onSelect={(id) => {
                      const found = resolvedItems.find((i) => i.reptile.id === id);
                      if (found) handleSelectReptile(found, true);
                    }}
                  />
                  {resolvedItems.map((item) => {
                    const isSelected = item.reptile.id === selectedId;
                    const isInSitu = item.reptile.habitatType === 'in-situ';
                    return (
                      <AdvancedMarker
                        key={item.reptile.id}
                        position={{ lat: item.loc.displayLat, lng: item.loc.displayLng }}
                        zIndex={isSelected ? 40 : isInSitu ? 20 : 15}
                        onClick={() => handleSelectReptile(item, true)}
                        title={`${item.reptile.name} (${item.reptile.speciesPl})`}
                      >
                        <div
                          className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-mono font-semibold shadow-lg transition-transform duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-[#DFB85B] text-[#0B0A07] border-[#0B0A07] scale-110'
                              : isInSitu
                              ? 'bg-[#1E1A11]/95 text-amber-300 border-amber-400/80 hover:scale-105'
                              : 'bg-[#1E1A11]/95 text-sky-300 border-sky-400/80 hover:scale-105'
                          }`}
                        >
                          <span>{isInSitu ? 'IN' : 'EX'}</span>
                          <span aria-hidden="true" className="opacity-40">|</span>
                          <span>{item.reptile.name}</span>
                          {item.loc.isBlurred && (
                            <Shield className="w-3 h-3 shrink-0 opacity-90" aria-label="Strefa rozmyta" />
                          )}
                        </div>
                      </AdvancedMarker>
                    );
                  })}
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center space-y-3 bg-[#0F0D09]">
                <Crosshair className="w-8 h-8 text-[#8C8266]" />
                <p className="text-sm font-medium text-[#F5EFE0]">Brak klucza Google Maps API w zmiennych środowiskowych</p>
                <p className="text-xs text-[#B4AA8C] max-w-md">
                  Skonfiguruj zmienną <code className="font-mono text-[#DFB85B]">VITE_GOOGLE_MAPS_API_KEY</code>, aby wyświetlić podkład mapowy. Poniższy rejestr osobników pozostaje aktywny.
                </p>
              </div>
            )}
          </div>

          {/* Crisp Legend Bar */}
          <div className="px-5 py-3 border-t border-[#332C1D] bg-[#0F0D09] flex flex-wrap items-center justify-between gap-3 text-xs text-[#B4AA8C]">
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1E1A11] border border-sky-400/80 text-sky-300">
                  EX
                </span>
                Ex-situ (ogrody i ośrodki)
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1E1A11] border border-amber-400/80 text-amber-300">
                  IN
                </span>
                In-situ (środowisko naturalne)
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full border border-amber-400 bg-amber-400/20 inline-block" />
                Strefa rozmycia (blur ±{mapSettings.blurRadiusKm} km)
              </span>
            </div>
            <span className="tabular-nums text-[#9A8F73]">
              Widoczne pinezki: {resolvedItems.length} / {reptiles.length}
            </span>
          </div>
        </div>

        {/* Reptile Inspector Card */}
        <aside className="lg:col-span-4 bg-[#15120C] border border-[#332C1D] rounded-xl flex flex-col justify-between overflow-hidden min-h-[520px] lg:h-[686px]">
          {selectedItem ? (
            <div className="flex flex-col h-full overflow-y-auto">
              {/* Top Media Frame (Always visible open/verified preview without blocking guests on API locks) */}
              <div className="relative h-52 bg-[#0F0D09] shrink-0 overflow-hidden border-b border-[#332C1D]">
                <SafeImage
                  src={selectedItem.reptile.sandboxImageUrl}
                  alt={`${selectedItem.reptile.name} — ${selectedItem.reptile.speciesPl}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-[11px] text-[#F5EFE0]">
                  <span className="inline-flex items-center gap-1.5 font-mono truncate">
                    <Video className="w-3.5 h-3.5 text-[#DFB85B] shrink-0" />
                    {selectedItem.reptile.sandboxCameraLabel || selectedItem.reptile.institutionName}
                  </span>
                  {selectedItem.reptile.streamUrl && (
                    <button
                      type="button"
                      onClick={() => setLiveCamOpen((v) => !v)}
                      className="px-2 py-0.5 rounded bg-black/75 border border-[#DFB85B]/60 text-[#DFB85B] text-[10px] font-mono shrink-0 cursor-pointer"
                    >
                      {liveCamOpen ? 'Ukryj kamerę' : 'Kamera ZOO'}
                    </button>
                  )}
                </div>

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <ShareReptileButton reptile={selectedItem.reptile} size="xs" />
                  <button
                    type="button"
                    aria-label="Zamknij kartę osobnika"
                    onClick={() => setSelectedId(null)}
                    className="p-1.5 rounded-md bg-black/60 text-[#F5EFE0] hover:bg-black/80 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 space-y-5 flex-1">
                {/* Identity */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#B4AA8C] font-mono">
                    <span className="text-[#DFB85B]">{selectedItem.reptile.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedItem.reptile.habitatType === 'in-situ' ? 'In-situ (natura)' : 'Ex-situ (ośrodek ZOO)'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedItem.reptile.citesStatus}</span>
                  </div>
                  <h2 className="text-2xl font-semibold text-[#F5EFE0] leading-tight">
                    {selectedItem.reptile.name}
                  </h2>
                  <p className="text-sm text-[#D6CAA8]">
                    {selectedItem.reptile.speciesPl}{' '}
                    <span className="italic text-[#9A8F73]">({selectedItem.reptile.speciesLatin})</span>
                  </p>
                </div>

                {/* Basic Local Registry Summary */}
                <p className="text-sm text-[#B4AA8C] leading-relaxed">
                  {selectedItem.reptile.shortSummary}
                </p>

                {/* ZOO Showcase Card (popular species at ZOO pin) */}
                {selectedItem.reptile.popularZooSpecies && selectedItem.reptile.popularZooSpecies.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-2 text-xs">
                    <p className="font-mono text-[10px] uppercase text-[#10B981] inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      Wizytówka ZOO · Popularne gatunki w ośrodku
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedItem.reptile.popularZooSpecies.map((sp) => (
                        <span
                          key={sp}
                          className="px-2 py-0.5 rounded bg-[#181D15] border border-[#332C1D] text-[11px] text-[#E4CA86]"
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* ZOO Live Camera Panel + External Link Fallback */}
                {liveCamOpen && (
                  <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#DFB85B]/40 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F5EFE0] inline-flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-[#DFB85B]" />
                        Podgląd kamery ZOO
                      </span>
                      <span className="font-mono text-[10px] text-[#9A8F73]">
                        {selectedItem.reptile.sandboxCameraLabel || 'ZOO Live'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B4AA8C] leading-relaxed">
                      Ogrody zoologiczne chronią swoje transmisje przed osadzaniem w ramkach zewnętrznych. Użyj bezpiecznego przekierowania do oficjalnej kamery ZOO.
                    </p>
                    {selectedItem.reptile.streamUrl ? (
                      <a
                        href={selectedItem.reptile.streamUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Otwórz kamerę zewnętrzną ZOO
                      </a>
                    ) : (
                      <p className="text-[11px] text-[#9A8F73]">Brak publicznego linku kamery dla tego osobnika.</p>
                    )}
                  </div>
                )}

                {/* Expandable Specimen Lineage / History / Relatives / Mini Gallery */}
                {(selectedItem.reptile.lineage ||
                  selectedItem.reptile.historyBio ||
                  (selectedItem.reptile.relativesOrOffspring?.length ?? 0) > 0 ||
                  (selectedItem.reptile.galleryImages?.length ?? 0) > 0) && (
                  <div className="rounded-xl bg-[#0F0D09] border border-[#332C1D] overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => setProfileExpanded((v) => !v)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-[#E4CA86] hover:text-[#F5EFE0] font-medium cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <GitBranch className="w-3.5 h-3.5 text-[#10B981]" />
                        Pochodzenie, historia &amp; krewni
                      </span>
                      {profileExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {profileExpanded && (
                      <div className="px-3.5 pb-3.5 pt-1 border-t border-[#332C1D] space-y-2.5">
                        {selectedItem.reptile.lineage && (
                          <div>
                            <span className="text-[10px] font-mono uppercase text-[#10B981] block">Linia / Pochodzenie</span>
                            <span className="text-[#D6CAA8]">{selectedItem.reptile.lineage}</span>
                          </div>
                        )}
                        {selectedItem.reptile.historyBio && (
                          <div>
                            <span className="text-[10px] font-mono uppercase text-[#9A8F73] block">Historia osobnika</span>
                            <p className="text-[#B4AA8C] leading-relaxed">{selectedItem.reptile.historyBio}</p>
                          </div>
                        )}
                        {selectedItem.reptile.relativesOrOffspring &&
                          selectedItem.reptile.relativesOrOffspring.length > 0 && (
                            <div>
                              <span className="text-[10px] font-mono uppercase text-[#9A8F73] block">
                                Krewni &amp; potomstwo
                              </span>
                              <ul className="list-disc list-inside text-[#D6CAA8] mt-0.5 space-y-0.5">
                                {selectedItem.reptile.relativesOrOffspring.map((rel) => (
                                  <li key={rel}>{rel}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        {selectedItem.reptile.galleryImages && selectedItem.reptile.galleryImages.length > 0 && (
                          <div className="grid grid-cols-3 gap-2 pt-1">
                            {selectedItem.reptile.galleryImages.slice(0, 3).map((url, idx) => (
                              <div
                                key={`${selectedItem.reptile.id}-mini-${idx}`}
                                className="aspect-square rounded-lg overflow-hidden bg-[#0B0A07] border border-[#332C1D]"
                              >
                                <SafeImage src={url} alt={`${selectedItem.reptile.name} ${idx + 1}`} className="w-full h-full object-cover" />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Location & Blurring Protection Block */}
                <div className="pt-4 border-t border-[#332C1D] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9A8F73]">Lokalizacja / Region</span>
                    <span className="text-[#F5EFE0] text-right font-medium">
                      {selectedItem.reptile.regionLabel}, {selectedItem.reptile.country}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9A8F73]">Instytucja</span>
                    <span className="text-[#F5EFE0] text-right max-w-[65%] truncate" title={selectedItem.reptile.institutionName}>
                      {selectedItem.reptile.institutionName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9A8F73]">Mikroczip ISO</span>
                    <span className="font-mono text-[#F5EFE0] tabular-nums">
                      {selectedItem.reptile.microchipId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9A8F73]">Współrzędne</span>
                    <span
                      className={`font-mono tabular-nums text-right ${
                        selectedItem.loc.isBlurred ? 'text-amber-300' : 'text-[#F5EFE0]'
                      }`}
                    >
                      {selectedItem.loc.coordLabel}
                    </span>
                  </div>
                  {selectedItem.loc.isBlurred && (
                    <div className="p-3 rounded-lg bg-[#1A1D16] border border-amber-500/30 text-[11px] text-amber-200/90 leading-relaxed flex items-start gap-2">
                      <Shield className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        Aktywna warstwa abstrakcji (blurring): pozycja przesunięta wewnątrz strefy ±
                        {selectedItem.loc.blurRadiusKm} km, opóźnienie publikacji{' '}
                        {selectedItem.loc.effectiveDelayHours} h w celu ochrony przed kłusownictwem.
                      </span>
                    </div>
                  )}
                  {isAdmin && selectedItem.loc.isBlurred && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#9A8F73]">
                      <span>Surowe GPS (tylko Admin)</span>
                      <span className="font-mono text-[#DFB85B] tabular-nums">
                        {selectedItem.loc.exactCoordLabel}
                      </span>
                    </div>
                  )}
                </div>

                {/* Biometrics (Public specimen card metrics; Admin sees connector diagnostics) */}
                <div className="pt-4 border-t border-[#332C1D] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F5EFE0]">Dane biometryczne osobnika</h3>
                    {isAdmin && (
                      <span className="text-[11px] font-mono text-[#B4AA8C]">
                        {isSelectedApiUnlocked
                          ? selectedConnector?.status === 'connected'
                            ? 'API aktywne'
                            : 'Sandbox'
                          : 'Brak API'}
                      </span>
                    )}
                  </div>

                  {!isAdmin || isSelectedApiUnlocked ? (
                    <div className="space-y-3">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs tabular-nums">
                        <div className="pb-2 border-b border-[#332C1D]">
                          <dt className="text-[#9A8F73]">Długość ciała</dt>
                          <dd className="text-[#F5EFE0] font-mono font-medium mt-0.5">
                            {selectedItem.reptile.sandboxLengthCm ?? '—'} cm
                          </dd>
                        </div>
                        <div className="pb-2 border-b border-[#332C1D]">
                          <dt className="text-[#9A8F73]">Masa</dt>
                          <dd className="text-[#F5EFE0] font-mono font-medium mt-0.5">
                            {selectedItem.reptile.sandboxWeightKg ?? '—'} kg
                          </dd>
                        </div>
                        <div className="pb-2 border-b border-[#332C1D]">
                          <dt className="text-[#9A8F73]">Płeć / Wiek</dt>
                          <dd className="text-[#F5EFE0] font-medium mt-0.5">
                            {selectedItem.reptile.sandboxSex || '—'} · ok. {selectedItem.reptile.sandboxAgeYears ?? '—'} lat
                          </dd>
                        </div>
                        <div className="pb-2 border-b border-[#332C1D]">
                          <dt className="text-[#9A8F73] inline-flex items-center gap-1">
                            <Thermometer className="w-3 h-3" /> Temp. wody
                          </dt>
                          <dd className="text-[#F5EFE0] font-mono font-medium mt-0.5">
                            {selectedItem.reptile.sandboxWaterTempC !== undefined
                              ? `${selectedItem.reptile.sandboxWaterTempC.toFixed(1)} °C`
                              : '—'}
                          </dd>
                        </div>
                      </dl>
                      <div className="text-xs space-y-1">
                        <p className="text-[#DFB85B] font-medium">
                          Status: {selectedItem.reptile.sandboxHealthStatus || 'W normie'}
                        </p>
                        {selectedItem.reptile.sandboxFieldNote && (
                          <p className="text-[#B4AA8C] leading-relaxed">
                            {selectedItem.reptile.sandboxFieldNote}
                          </p>
                        )}
                        {isAdmin && (
                          <p className="text-[11px] text-[#8C8266] pt-1">
                            Źródło: {selectedApiSourceLabel}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg bg-[#0F0D09] border border-[#332C1D] space-y-2.5 text-xs">
                      <p className="text-[#D6CAA8] font-medium">
                        Status konektora:{' '}
                        {selectedConnector
                          ? CONNECTOR_STATUS_LABELS[selectedConnector.status]
                          : 'Oczekuje na konfigurację API'}
                      </p>
                      <p className="text-[#9A8F73] leading-relaxed">
                        Podłącz endpoint instytucji lub włącz podgląd Sandbox API.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setLocalSandboxPreview(true)}
                          className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors cursor-pointer"
                        >
                          Włącz dane testowe
                        </button>
                        <button
                          type="button"
                          onClick={() => setView('admin')}
                          className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] transition-colors cursor-pointer"
                        >
                          Konfiguruj API
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Vitality, Power, Agility, Speed & Digital Guardian Patronage */}
                <div className="pt-4 border-t border-[#332C1D] space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F5EFE0] inline-flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[#DFB85B]" />
                      Witalność i Patronat DCD
                    </h3>
                    <span className="font-mono text-[#10B981] tabular-nums font-semibold">
                      {(selectedItem.reptile.supportCounterPln ?? 0).toLocaleString('pl-PL')} PLN
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 tabular-nums">
                    {(
                      [
                        { label: 'Moc', val: selectedItem.reptile.powerScore ?? 85 },
                        { label: 'Witalność', val: selectedItem.reptile.vitalityScore ?? 90 },
                        { label: 'Spryt', val: selectedItem.reptile.agilityScore ?? 80 },
                        { label: 'Szybkość', val: selectedItem.reptile.speedScore ?? 82 },
                      ] as const
                    ).map((m) => (
                      <div key={m.label} className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[#9A8F73]">
                          <span>{m.label}</span>
                          <span className="font-mono text-[#F5EFE0]">{m.val}/100</span>
                        </div>
                        <div className="h-1.5 bg-[#1E1A11] rounded-full overflow-hidden">
                          <div className="h-full bg-[#DFB85B]" style={{ width: `${m.val}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAdoptSharePct(selectedItem.reptile.guardianProfitSharePct ?? 12);
                        setAdoptModalOpen(true);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                    >
                      <HeartHandshake className="w-3.5 h-3.5" />
                      Zostań Opiekunem Cyfrowym
                    </button>
                    {selectedItem.reptile.streamUrl && (
                      <a
                        href={selectedItem.reptile.streamUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#4D422B] text-[#D6CAA8] hover:text-[#F5EFE0]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Kamera ZOO
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Crosshair className="w-7 h-7 text-[#8C8266]" />
              <p className="text-sm font-medium text-[#F5EFE0]">Wybierz pinezkę na mapie</p>
              <p className="text-xs text-[#B4AA8C] max-w-[240px]">
                Kliknij dowolnego osobnika na mapie lub na liście poniżej, aby otworzyć jego kartę statusową.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Interactive Specimen Registry Table */}
      <div className="pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#F5EFE0]">Rejestr filtrowanych osobników</h2>
          <span className="text-xs text-[#9A8F73] tabular-nums">{resolvedItems.length} pozycji</span>
        </div>

        {resolvedItems.length === 0 ? (
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-10 text-center space-y-3">
            <p className="text-sm text-[#F5EFE0]">Brak osobników spełniających kryteria filtrowania.</p>
            <button
              type="button"
              onClick={() => {
                setHabitatFilter('all');
                setGroupFilter('all');
                setSpeciesFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#332C1D] cursor-pointer"
            >
              Wyczyść filtry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto bg-[#15120C] border border-[#332C1D] rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#332C1D] text-[#9A8F73]">
                  <th className="py-3 px-4 font-medium">Kod / Osobnik</th>
                  <th className="py-3 px-4 font-medium">Gatunek</th>
                  <th className="py-3 px-4 font-medium">Tryb</th>
                  <th className="py-3 px-4 font-medium">Region</th>
                  <th className="py-3 px-4 font-medium">Ochrona lokalizacji</th>
                  <th className="py-3 px-4 font-medium text-right">Status CITES</th>
                  <th className="py-3 px-4 font-medium text-right">Udostępnij</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1A11]">
                {resolvedItems.map((item) => {
                  const active = item.reptile.id === selectedId;
                  return (
                    <tr
                      key={item.reptile.id}
                      onClick={() => handleSelectReptile(item, true)}
                      className={`cursor-pointer transition-colors ${
                        active ? 'bg-[#1E1A11]' : 'hover:bg-[#1E1A11]'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#F5EFE0]">{item.reptile.name}</div>
                        <div className="font-mono text-[11px] text-[#9A8F73]">{item.reptile.code}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[#E8DFC5]">{item.reptile.speciesPl}</div>
                        <div className="italic text-[11px] text-[#8C8266]">{item.reptile.speciesLatin}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={item.reptile.habitatType === 'in-situ' ? 'text-amber-300' : 'text-sky-300'}>
                          {item.reptile.habitatType === 'in-situ' ? 'In-situ' : 'Ex-situ'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#D6CAA8]">
                        {item.reptile.regionLabel} · {item.reptile.country}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[#B4AA8C]">
                        {item.loc.isBlurred
                          ? `Blur ±${item.loc.blurRadiusKm} km · ${item.loc.effectiveDelayHours}h`
                          : 'Punkt dokładny'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#D6CAA8] whitespace-nowrap">
                        {item.reptile.citesStatus}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <ShareReptileButton reptile={item.reptile} size="xs" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Digital Guardian Adoption Modal on Map */}
      {adoptModalOpen && selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdoptModalOpen(false)}
        >
          <div
            className="max-w-md w-full bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#332C1D] pb-3">
              <div>
                <p className="font-mono text-[11px] text-[#10B981]">// PRYWATNA KARTA OPIEKUNA CYFROWEGO</p>
                <h3 className="text-lg font-semibold text-[#F5EFE0] mt-1">
                  Opieka nad: {selectedItem.reptile.name}
                </h3>
                <p className="text-[#9A8F73]">{selectedItem.reptile.institutionName}</p>
              </div>
              <button
                type="button"
                aria-label="Zamknij"
                onClick={() => setAdoptModalOpen(false)}
                className="p-1 text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="space-y-3">
                <p className="text-[#D6CAA8]">
                  Zaloguj się przez Google, aby aktywować prywatną kartę Opiekuna dla {selectedItem.reptile.name}.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] cursor-pointer"
                >
                  Zaloguj przez Google
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdopting(true);
                  try {
                    await adoptDigitalGuardian({
                      reptile: selectedItem.reptile,
                      donationPln: adoptDonationPln,
                      dropSupportPct: adoptSharePct,
                    });
                    setAdoptModalOpen(false);
                  } catch (err) {
                    pushToast('Błąd adopcji', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
                  } finally {
                    setAdopting(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-3 gap-2">
                  {[15, 35, 75].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setAdoptDonationPln(amt)}
                      className={`py-2 rounded-lg border font-mono font-semibold cursor-pointer ${
                        adoptDonationPln === amt
                          ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                          : 'bg-[#0F0D09] border-[#332C1D] text-[#D6CAA8]'
                      }`}
                    >
                      {amt} PLN
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[#D6CAA8]">
                    <span>Przekazanie zysku z dropów DCD</span>
                    <span className="font-mono text-[#10B981] font-semibold">{adoptSharePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={15}
                    value={adoptSharePct}
                    onChange={(e) => setAdoptSharePct(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adopting}
                  className="w-full py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                >
                  {adopting ? 'Aktywacja karty...' : `Aktywuj Kartę Opiekuna (${adoptDonationPln} PLN)`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

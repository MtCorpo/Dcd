import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Crosshair,
  MapPin,
  ShieldCheck,
  Shuffle,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveReptileLocation } from '../lib/geoPrivacy';
import { resolveCommunityAvatar, resolveCommunityNickname } from '../lib/communityIdentity';
import type { PublicUserProfile } from '../types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface CircleInstance {
  setMap: (map: unknown | null) => void;
  addListener?: (eventName: string, handler: () => void) => void;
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

interface BlurCircleItem {
  id: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  strokeColor: string;
  fillColor: string;
  selected?: boolean;
}

const GeodesicBlurCircles: React.FC<{
  items: BlurCircleItem[];
  onSelect?: (id: string) => void;
}> = ({ items, onSelect }) => {
  const map = useMap();
  const circlesRef = useRef<CircleInstance[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const signature = useMemo(
    () =>
      items
        .map(
          (i) =>
            `${i.id}:${i.lat.toFixed(4)}:${i.lng.toFixed(4)}:${Math.round(i.radiusMeters)}:${i.selected ? 1 : 0}`
        )
        .join('|'),
    [items]
  );

  useEffect(() => {
    const g = (window as unknown as { google?: GoogleMapsRuntime }).google;
    const CircleCtor = g?.maps?.Circle;
    if (!map || !CircleCtor) return;

    for (const c of circlesRef.current) {
      g?.maps?.event?.clearInstanceListeners(c);
      c.setMap(null);
    }
    circlesRef.current = [];

    for (const item of items) {
      if (item.radiusMeters <= 0) continue;
      const circle = new CircleCtor({
        map,
        center: { lat: item.lat, lng: item.lng },
        radius: item.radiusMeters,
        strokeColor: item.strokeColor,
        strokeOpacity: item.selected ? 0.92 : 0.62,
        strokeWeight: item.selected ? 2 : 1.5,
        fillColor: item.fillColor,
        fillOpacity: item.selected ? 0.24 : 0.14,
        clickable: Boolean(onSelectRef.current),
        zIndex: item.selected ? 15 : 8,
      });
      if (onSelectRef.current && circle.addListener) {
        circle.addListener('click', () => {
          onSelectRef.current?.(item.id);
        });
      }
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

export const HomeLiveMapsSection: React.FC = () => {
  const { publicProfiles, reptiles, mapSettings, setView, jumpToReptileOnMap } = useApp();
  const [selectedOnlineUid, setSelectedOnlineUid] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Strictly online + map-pin-enabled profiles with safe random pseudonyms & 10-20 km fuzzed coords
  const liveOnlinePins = useMemo(() => {
    return publicProfiles
      .filter(
        (p) =>
          p.visibilityStatus === 'online' &&
          p.mapPinEnabled === true &&
          typeof p.approxLat === 'number' &&
          typeof p.approxLng === 'number'
      )
      .slice(0, 24)
      .map((p) => {
        const safeBlurKm = Math.max(10, Math.min(20, p.locationBlurKm || 15));
        return {
          ...p,
          displayName: resolveCommunityNickname(p.displayName, p.uid),
          avatarUrl: resolveCommunityAvatar(p.avatarUrl, p.uid),
          safeBlurKm,
        };
      });
  }, [publicProfiles]);

  // Random preview strip directly below the live online map (never exposes real names)
  const randomPreviewProfiles = useMemo(() => {
    const pool: PublicUserProfile[] =
      liveOnlinePins.length > 0
        ? liveOnlinePins
        : publicProfiles
            .filter((p) => p.visibilityStatus !== 'hidden')
            .slice(0, 24)
            .map((p) => ({
              ...p,
              displayName: resolveCommunityNickname(p.displayName, p.uid),
              avatarUrl: resolveCommunityAvatar(p.avatarUrl, p.uid),
            }));
    if (pool.length === 0) return [];
    const copy = [...pool];
    copy.sort((a, b) => {
      const ha = ((a.uid.charCodeAt(0) || 1) * 31 + shuffleSeed * 17 + a.uid.length) % 97;
      const hb = ((b.uid.charCodeAt(0) || 1) * 31 + shuffleSeed * 17 + b.uid.length) % 97;
      return ha - hb;
    });
    return copy.slice(0, 6);
  }, [liveOnlinePins, publicProfiles, shuffleSeed]);

  // Safe 10-20 km clamped blur for chipped crocodiles preview map
  const safeCrocSettings = useMemo(
    () => ({
      ...mapSettings,
      blurEnabled: true,
      blurRadiusKm: Math.max(10, Math.min(20, mapSettings.blurRadiusKm || 15)),
    }),
    [mapSettings]
  );

  const crocPins = useMemo(() => {
    return reptiles.slice(0, 24).map((r) => {
      const resolved = resolveReptileLocation(r, safeCrocSettings, false);
      return {
        reptile: r,
        lat: resolved.displayLat,
        lng: resolved.displayLng,
        blurKm: safeCrocSettings.blurRadiusKm,
      };
    });
  }, [reptiles, safeCrocSettings]);

  const onlineCircles: BlurCircleItem[] = useMemo(
    () =>
      liveOnlinePins.map((pin) => ({
        id: pin.uid,
        lat: pin.approxLat!,
        lng: pin.approxLng!,
        radiusMeters: pin.safeBlurKm * 1000,
        strokeColor: selectedOnlineUid === pin.uid ? '#DFB85B' : '#34D399',
        fillColor: selectedOnlineUid === pin.uid ? '#DFB85B' : '#10B981',
        selected: selectedOnlineUid === pin.uid,
      })),
    [liveOnlinePins, selectedOnlineUid]
  );

  const crocCircles: BlurCircleItem[] = useMemo(
    () =>
      crocPins.map(({ reptile, lat, lng, blurKm }) => ({
        id: reptile.id,
        lat,
        lng,
        radiusMeters: blurKm * 1000,
        strokeColor: reptile.habitatType === 'in-situ' ? '#F59E0B' : '#38BDF8',
        fillColor: reptile.habitatType === 'in-situ' ? '#F59E0B' : '#38BDF8',
      })),
    [crocPins]
  );

  const onlineDefaultCenter = useMemo(() => {
    if (liveOnlinePins.length > 0) {
      return { lat: liveOnlinePins[0].approxLat!, lng: liveOnlinePins[0].approxLng! };
    }
    return { lat: 52.07, lng: 19.48 };
  }, [liveOnlinePins]);

  const selectedOnline = liveOnlinePins.find((p) => p.uid === selectedOnlineUid) || null;

  const content = (
    <section className="space-y-4">
      {/* TIER 1: Live Google Mini-Map of Online Community Members (10-20 km blur tolerance) */}
      <div className="rounded-xl border border-[#332C1D] bg-[#15120C] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-[#DFB85B]" />
            <div>
              <h2 className="text-sm font-semibold text-[#F5EFE0]">
                Mini-Mapa Live · Osoby online w pobliżu ({liveOnlinePins.length})
              </h2>
              <p className="text-[11px] text-[#B4AA8C]">
                Google Maps · tolerancja błędu lokalizacji 10–20 km · opóźnienie pozycji · wyłącznie losowe pseudonimy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#DFB85B]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Ochrona 10–20 km
            </span>
            <button
              type="button"
              onClick={() => setView('social')}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#DFB85B]/45 bg-[#0B0A07] px-3 py-1.5 text-xs font-semibold text-[#DFB85B] hover:bg-[#DFB85B]/10 cursor-pointer"
            >
              Otwórz Społeczność
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="relative h-64 w-full bg-[#0B0A07] overflow-hidden">
          {MAPS_API_KEY ? (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={onlineDefaultCenter}
              defaultZoom={liveOnlinePins.length > 0 ? 7 : 6}
              colorScheme="DARK"
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={true}
              style={{ width: '100%', height: '100%' }}
            >
              <GeodesicBlurCircles
                items={onlineCircles}
                onSelect={(uid) => setSelectedOnlineUid(uid === selectedOnlineUid ? null : uid)}
              />
              {liveOnlinePins.map((pin) => {
                const isSelected = selectedOnlineUid === pin.uid;
                return (
                  <AdvancedMarker
                    key={pin.uid}
                    position={{ lat: pin.approxLat!, lng: pin.approxLng! }}
                    zIndex={isSelected ? 40 : 20}
                    onClick={() => setSelectedOnlineUid(isSelected ? null : pin.uid)}
                    title={`${pin.displayName} (tolerancja ±${pin.safeBlurKm} km)`}
                  >
                    <div
                      className={`relative rounded-full p-0.5 transition-transform cursor-pointer ${
                        isSelected
                          ? 'scale-125 bg-[#DFB85B] shadow-[0_0_18px_rgba(223,184,91,0.75)]'
                          : 'bg-emerald-400/90 hover:scale-110 shadow-lg'
                      }`}
                    >
                      <img
                        src={pin.avatarUrl}
                        alt={pin.displayName}
                        className="h-9 w-9 rounded-full object-cover bg-[#15120C]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0B0A07] bg-emerald-400"
                      />
                    </div>
                  </AdvancedMarker>
                );
              })}
            </GoogleMap>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center space-y-2">
              <MapPin className="h-7 w-7 text-[#DFB85B]/60" />
              <p className="text-xs font-medium text-[#E6DCC3]">
                Brak klucza Google Maps API — skonfiguruj zmienną <code className="font-mono text-[#DFB85B]">VITE_GOOGLE_MAPS_API_KEY</code>.
              </p>
            </div>
          )}

          {MAPS_API_KEY && liveOnlinePins.length === 0 && (
            <div className="pointer-events-none absolute top-3 left-3 right-3 sm:right-auto sm:max-w-sm z-10 rounded-lg border border-[#332C1D] bg-[#15120C]/92 px-3.5 py-2.5 backdrop-blur-sm">
              <p className="text-[11px] font-medium text-[#E6DCC3]">
                Brak aktywnych pinesek online w tej chwili. Zaloguj się w Społeczności i włącz pineskę (strefa ±10–20 km).
              </p>
            </div>
          )}

          {selectedOnline && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-72 z-20 flex items-center justify-between gap-3 rounded-lg border border-[#DFB85B]/45 bg-[#15120C]/95 p-3 shadow-xl backdrop-blur-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={selectedOnline.avatarUrl}
                  alt={selectedOnline.displayName}
                  className="h-9 w-9 shrink-0 rounded-full border border-[#DFB85B]/50 object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#F5EFE0]">
                    {selectedOnline.displayName}
                  </p>
                  <p className="text-[11px] text-[#B4AA8C]">
                    Online · strefa ±{selectedOnline.safeBlurKm} km
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setView('social')}
                className="shrink-0 whitespace-nowrap rounded-md bg-[#DFB85B] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
              >
                Profil
              </button>
            </div>
          )}
        </div>
      </div>

      {/* TIER 2: Random Profile Preview Strip (Thumbnail + Random Pseudonym) */}
      <div className="rounded-xl border border-[#332C1D] bg-[#15120C] px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#E4CA86]">
              Losowy podgląd profili społeczności
            </h3>
            <p className="text-[11px] text-[#9A8F73]">
              Miniaturka profilowa i losowy pseudonim przypisany do profilu — bez ujawniania imion i nazwisk.
            </p>
          </div>
          {randomPreviewProfiles.length > 0 && (
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#332C1D] bg-[#0B0A07] px-3 py-1.5 text-[11px] font-medium text-[#D6CAA8] hover:border-[#DFB85B]/50 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#DFB85B]" />
              Losuj podgląd
            </button>
          )}
        </div>

        {randomPreviewProfiles.length === 0 ? (
          <p className="text-xs text-[#9A8F73] py-2">
            Po zalogowaniu pierwszych członków społeczności tutaj pojawią się losowe miniatury z pseudonimami.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {randomPreviewProfiles.map((member) => (
              <button
                key={member.uid}
                type="button"
                onClick={() => setView('social')}
                className="flex items-center gap-2.5 rounded-lg border border-[#2E271B] bg-[#0B0A07] p-2.5 text-left transition hover:border-[#DFB85B]/55 cursor-pointer"
              >
                <div className="relative shrink-0">
                  <img
                    src={resolveCommunityAvatar(member.avatarUrl, member.uid)}
                    alt={resolveCommunityNickname(member.displayName, member.uid)}
                    className="h-8 w-8 rounded-full border border-[#DFB85B]/35 object-cover"
                  />
                  {member.visibilityStatus === 'online' && (
                    <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[#0B0A07] bg-emerald-400" />
                  )}
                </div>
                <span className="truncate text-xs font-medium text-[#F5EFE0]">
                  {resolveCommunityNickname(member.displayName, member.uid)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TIER 3: Google Mini-Map of Chipped Crocodiles (Preserving 10-20 km blur tolerance) */}
      <div className="rounded-xl border border-[#332C1D] bg-[#15120C] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Crosshair className="h-4 w-4 text-[#DFB85B]" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5EFE0]">
                Mini-Mapa zaczipowanych krokodyli ({reptiles.length})
              </h3>
              <p className="text-[11px] text-[#B4AA8C]">
                Google Maps · ochrona lokalizacji zwierząt: strefa błędu ±{safeCrocSettings.blurRadiusKm} km (10–20 km) · opóźnienie in-situ: {mapSettings.inSituDelayHours} h
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setView('map')}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#332C1D] bg-[#0B0A07] px-3 py-1.5 text-xs font-semibold text-[#E6DCC3] hover:border-[#DFB85B] hover:text-[#DFB85B] cursor-pointer"
          >
            Pełna mapa
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative h-60 w-full bg-[#0B0A07] overflow-hidden">
          {MAPS_API_KEY ? (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={{ lat: 18, lng: 14 }}
              defaultZoom={2}
              minZoom={2}
              mapTypeId="terrain"
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={true}
              style={{ width: '100%', height: '100%' }}
            >
              <GeodesicBlurCircles
                items={crocCircles}
                onSelect={(id) => {
                  const found = crocPins.find((c) => c.reptile.id === id);
                  if (found) jumpToReptileOnMap(found.reptile.code);
                }}
              />
              {crocPins.map(({ reptile, lat, lng, blurKm }) => {
                const isInSitu = reptile.habitatType === 'in-situ';
                return (
                  <AdvancedMarker
                    key={reptile.id}
                    position={{ lat, lng }}
                    zIndex={isInSitu ? 20 : 15}
                    onClick={() => jumpToReptileOnMap(reptile.code)}
                    title={`${reptile.name} (${reptile.speciesPl}) · strefa ochrony ±${blurKm} km`}
                  >
                    <div
                      className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-mono font-bold shadow-lg transition-transform hover:scale-110 cursor-pointer ${
                        isInSitu
                          ? 'bg-[#1E1A11]/95 text-amber-300 border-amber-400/80'
                          : 'bg-[#1E1A11]/95 text-sky-300 border-sky-400/80'
                      }`}
                    >
                      <span>{isInSitu ? 'IN' : 'EX'}</span>
                      <span aria-hidden="true" className="opacity-40">|</span>
                      <span className="max-w-[78px] truncate">{reptile.name}</span>
                    </div>
                  </AdvancedMarker>
                );
              })}
            </GoogleMap>
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center space-y-2">
              <Crosshair className="h-7 w-7 text-[#DFB85B]/60" />
              <p className="text-xs font-medium text-[#E6DCC3]">
                Brak klucza Google Maps API — skonfiguruj zmienną <code className="font-mono text-[#DFB85B]">VITE_GOOGLE_MAPS_API_KEY</code>.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );

  if (!MAPS_API_KEY) {
    return content;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="pl" region="PL">
      {content}
    </APIProvider>
  );
};

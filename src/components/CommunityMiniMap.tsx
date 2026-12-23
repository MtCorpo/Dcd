import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Eye,
  Loader2,
  MapPin,
  MapPinOff,
  Navigation,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { resolveCommunityAvatar, resolveCommunityNickname } from '../lib/communityIdentity';
import { haversineKm } from '../lib/communityGeo';
import type {
  CommunityVisibilityStatus,
  FriendshipRecord,
  PublicUserProfile,
} from '../types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

type MapRegionPreset = 'poland' | 'europe' | 'world';

const PRESET_BOUNDS: Record<
  MapRegionPreset,
  { label: string; latMin: number; latMax: number; lngMin: number; lngMax: number; center: { lat: number; lng: number }; zoom: number }
> = {
  poland: {
    label: 'Polska',
    latMin: 48.8,
    latMax: 55.1,
    lngMin: 13.8,
    lngMax: 24.4,
    center: { lat: 52.07, lng: 19.48 },
    zoom: 6,
  },
  europe: {
    label: 'Europa',
    latMin: 36.0,
    latMax: 63.0,
    lngMin: -10.0,
    lngMax: 32.0,
    center: { lat: 50.2, lng: 12.5 },
    zoom: 4,
  },
  world: {
    label: 'Świat',
    latMin: -58.0,
    latMax: 74.0,
    lngMin: -165.0,
    lngMax: 175.0,
    center: { lat: 34.0, lng: 12.0 },
    zoom: 2,
  },
};

interface CircleInstance {
  setMap: (map: unknown | null) => void;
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
  };
}

const PinBlurCircles: React.FC<{
  pins: PublicUserProfile[];
}> = ({ pins }) => {
  const map = useMap();
  const circlesRef = useRef<CircleInstance[]>([]);

  const sig = useMemo(
    () => pins.map((p) => `${p.uid}:${p.approxLat}:${p.approxLng}:${p.locationBlurKm || 15}`).join('|'),
    [pins]
  );

  useEffect(() => {
    for (const c of circlesRef.current) {
      c.setMap(null);
    }
    circlesRef.current = [];
    if (!map) return;

    const gmaps = (window as unknown as { google?: GoogleMapsRuntime }).google?.maps;
    if (!gmaps?.Circle) return;

    circlesRef.current = pins
      .filter((p) => typeof p.approxLat === 'number' && typeof p.approxLng === 'number')
      .map(
        (p) =>
          new gmaps.Circle!({
            map,
            center: { lat: p.approxLat!, lng: p.approxLng! },
            radius: Math.max(10, Math.min(20, p.locationBlurKm || 15)) * 1000,
            strokeColor: '#34D399',
            strokeOpacity: 0.45,
            strokeWeight: 1.5,
            fillColor: '#10B981',
            fillOpacity: 0.08,
            clickable: false,
            zIndex: 1,
          })
      );

    return () => {
      for (const c of circlesRef.current) {
        c.setMap(null);
      }
      circlesRef.current = [];
    };
  }, [map, sig, pins]);

  return null;
};

const PresetCameraController: React.FC<{
  presetKey: string;
  center: { lat: number; lng: number };
  zoom: number;
}> = ({ presetKey, center, zoom }) => {
  const map = useMap();
  const initialRef = useRef(true);

  useEffect(() => {
    if (!map) return;
    if (initialRef.current) {
      initialRef.current = false;
      return;
    }
    map.panTo(center);
    map.setZoom(zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, presetKey]);

  return null;
};

export interface CommunityMiniMapProps {
  onlineProfiles: PublicUserProfile[];
  viewerCoords?: { lat: number; lng: number } | null;
  currentUserUid?: string | null;
  myNickname: string;
  myAvatarUrl: string;
  myVisibilityStatus: CommunityVisibilityStatus;
  myPinEnabled: boolean;
  myBlurKm?: number;
  myDelayedAt?: string;
  myCityLabel?: string;
  onToggleMyPin: (nextEnabled: boolean) => Promise<void> | void;
  onRequestBrowserGeo: () => Promise<void> | void;
  togglingPin?: boolean;
  getFriendshipWith: (uid: string) => FriendshipRecord | undefined;
  onInspectProfile: (uid: string) => void;
  onSendFriendRequest: (profile: PublicUserProfile) => Promise<void> | void;
}

export const CommunityMiniMap: React.FC<CommunityMiniMapProps> = ({
  onlineProfiles,
  viewerCoords,
  currentUserUid,
  myNickname,
  myAvatarUrl,
  myVisibilityStatus,
  myPinEnabled,
  myBlurKm,
  myDelayedAt,
  myCityLabel,
  onToggleMyPin,
  onRequestBrowserGeo,
  togglingPin = false,
  getFriendshipWith,
  onInspectProfile,
  onSendFriendRequest,
}) => {
  const [preset, setPreset] = useState<MapRegionPreset>('poland');
  const [useVectorFallback, setUseVectorFallback] = useState(!MAPS_API_KEY);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [requestingFriendUid, setRequestingFriendUid] = useState<string | null>(null);

  const visiblePins = useMemo(
    () =>
      onlineProfiles.filter(
        (p) =>
          p.visibilityStatus === 'online' &&
          Boolean(p.mapPinEnabled) &&
          typeof p.approxLat === 'number' &&
          typeof p.approxLng === 'number'
      ),
    [onlineProfiles]
  );

  const selectedProfile = useMemo(
    () => visiblePins.find((p) => p.uid === selectedUid) || null,
    [visiblePins, selectedUid]
  );

  const bounds = PRESET_BOUNDS[preset];
  const mapCenter = viewerCoords || bounds.center;

  const projectToPercent = (lat: number, lng: number): { leftPct: number; topPct: number } => {
    const x = ((lng - bounds.lngMin) / (bounds.lngMax - bounds.lngMin)) * 100;
    const y = ((bounds.latMax - lat) / (bounds.latMax - bounds.latMin)) * 100;
    return {
      leftPct: Math.max(6, Math.min(94, x)),
      topPct: Math.max(10, Math.min(88, y)),
    };
  };

  const handleFriendAction = async (target: PublicUserProfile) => {
    setRequestingFriendUid(target.uid);
    try {
      await onSendFriendRequest(target);
    } finally {
      setRequestingFriendUid(null);
    }
  };

  const delayedTimeFormatted = myDelayedAt
    ? new Date(myDelayedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-4 sm:p-6 space-y-4">
      {/* Dedicated Profile Map Pin Activation Tile */}
      <div className="bg-[#0F0D09] border border-[#3A311F] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <img
              src={myAvatarUrl}
              alt={myNickname}
              className="w-12 h-12 rounded-full object-cover border-2 border-[#DFB85B]/75 bg-[#1B1710]"
            />
            <span
              aria-hidden="true"
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#0F0D09] ${
                myVisibilityStatus === 'online'
                  ? 'bg-emerald-400'
                  : myVisibilityStatus === 'busy'
                  ? 'bg-amber-400'
                  : 'bg-zinc-500'
              }`}
            />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs sm:text-sm font-bold text-[#F5EFE0] truncate">
                Kafelek pinezki na mapie · {myNickname}
              </p>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#1E1A11] border border-[#3E3523] text-[#DFB85B]">
                {myPinEnabled && myVisibilityStatus === 'online'
                  ? `Widoczna (±${myBlurKm || 15} km)`
                  : 'Pinezka wyłączona'}
              </span>
            </div>
            <p className="text-[11px] text-[#B4AA8C] leading-relaxed">
              Pinezka pokazuje miniaturkę zdjęcia profilowego osób ze statusem{' '}
              <strong className="text-emerald-300">Online</strong>. Każda pozycja zawiera opóźnienie
              czasowe i losowy błąd położenia <strong className="text-[#F5EFE0]">10–20 km</strong> —
              nikt nie widzi Twojego położenia w czasie rzeczywistym.
              {myCityLabel ? ` Obszar: ${myCityLabel}.` : ''}
              {delayedTimeFormatted ? ` Ostatnia migawka (opóźniona): ${delayedTimeFormatted}.` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentUserUid && (
            <>
              <button
                type="button"
                disabled={togglingPin}
                onClick={() => void onToggleMyPin(!myPinEnabled)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 ${
                  myPinEnabled
                    ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                    : 'bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972]'
                }`}
              >
                {togglingPin ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : myPinEnabled ? (
                  <MapPin className="w-4 h-4" />
                ) : (
                  <MapPinOff className="w-4 h-4" />
                )}
                <span>
                  {myPinEnabled ? 'Wyłącz pinezkę na mapie' : 'Udostępnij pinezkę na mapie'}
                </span>
              </button>

              <button
                type="button"
                disabled={togglingPin}
                onClick={() => void onRequestBrowserGeo()}
                title="Pobierz przybliżoną lokalizację z losowym błędem 10–20 km i opóźnieniem"
                className="px-3 py-2 rounded-xl bg-[#1E1A11] border border-[#3E3523] hover:border-[#DFB85B]/60 text-xs font-semibold text-[#E4CA86] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#DFB85B]" />
                <span>Przelicz strefę (10–20 km)</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Navigation className="w-4 h-4 text-[#DFB85B]" />
          <h3 className="text-sm font-bold text-[#F5EFE0]">
            Mini-Mapa Społeczności Online ({visiblePins.length})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#0F0D09] border border-[#332C1D] p-1">
            {(['poland', 'europe', 'world'] as MapRegionPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  preset === key
                    ? 'bg-[#DFB85B] text-[#0B0A07]'
                    : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                {PRESET_BOUNDS[key].label}
              </button>
            ))}
          </div>

          {MAPS_API_KEY && (
            <button
              type="button"
              onClick={() => setUseVectorFallback((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] text-[11px] font-semibold text-[#D6CAA8] hover:border-[#DFB85B]/60 cursor-pointer"
            >
              {useVectorFallback ? 'Widok Google Maps' : 'Radar Taktyczny SVG'}
            </button>
          )}
        </div>
      </div>

      {/* Map Viewport */}
      <div className="relative w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-[#332C1D] bg-[#0B0A07]">
        {!useVectorFallback && MAPS_API_KEY ? (
          <APIProvider apiKey={MAPS_API_KEY} language="pl" region="PL">
            <GoogleMap
              defaultCenter={mapCenter}
              defaultZoom={bounds.zoom}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              disableDefaultUI={false}
              streetViewControl={false}
              gestureHandling="greedy"
              colorScheme="DARK"
              style={{ width: '100%', height: '100%' }}
            >
              <PresetCameraController presetKey={preset} center={bounds.center} zoom={bounds.zoom} />
              <PinBlurCircles pins={visiblePins} />
              {visiblePins.map((pin) => {
                const nick = resolveCommunityNickname(pin.displayName, pin.uid);
                const avatar = resolveCommunityAvatar(pin.avatarUrl, pin.uid);
                const isSelected = selectedUid === pin.uid;
                return (
                  <AdvancedMarker
                    key={pin.uid}
                    position={{ lat: pin.approxLat!, lng: pin.approxLng! }}
                    onClick={() => setSelectedUid(pin.uid)}
                    title={nick}
                  >
                    <div
                      className={`relative rounded-full p-0.5 transition-transform ${
                        isSelected
                          ? 'scale-125 bg-[#DFB85B] shadow-[0_0_16px_rgba(223,184,91,0.75)]'
                          : 'bg-emerald-400/90 hover:scale-110'
                      }`}
                    >
                      <img
                        src={avatar}
                        alt={nick}
                        className="w-9 h-9 rounded-full object-cover bg-[#15120C]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0B0A07]"
                      />
                    </div>
                  </AdvancedMarker>
                );
              })}
            </GoogleMap>
          </APIProvider>
        ) : (
          /* Tactical Vector Geo Mini-Map SVG (always responsive & works cleanly with or without Maps Key) */
          <div className="relative w-full h-full select-none">
            <svg
              viewBox="0 0 800 400"
              preserveAspectRatio="none"
              aria-label="Mini-Mapa Społeczności DilloCrocodillo"
              className="absolute inset-0 w-full h-full"
            >
              <defs>
                <radialGradient id="dcdMapBg" cx="50%" cy="50%" r="70%">
                  <stop offset="0%" stopColor="#1B170F" />
                  <stop offset="100%" stopColor="#090806" />
                </radialGradient>
                <pattern id="dcdGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="#332C1D"
                    strokeWidth="0.6"
                    strokeOpacity="0.45"
                  />
                </pattern>
              </defs>
              <rect width="800" height="400" fill="url(#dcdMapBg)" />
              <rect width="800" height="400" fill="url(#dcdGrid)" />

              {/* Decorative Geo Reference Contours */}
              <circle
                cx="400"
                cy="200"
                r="140"
                fill="none"
                stroke="#DFB85B"
                strokeOpacity="0.14"
                strokeDasharray="4 6"
              />
              <circle
                cx="400"
                cy="200"
                r="75"
                fill="none"
                stroke="#10B981"
                strokeOpacity="0.18"
                strokeDasharray="3 5"
              />
            </svg>

            {/* Coordinate HUD label */}
            <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-[#15120C]/90 border border-[#332C1D] text-[10px] font-mono text-[#B4AA8C] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {bounds.label} · Strefy 10–20 km + opóźnienie · {visiblePins.length} online
              </span>
            </div>

            {visiblePins.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                <div className="max-w-sm bg-[#15120C]/90 border border-[#332C1D] rounded-2xl p-5 space-y-2">
                  <MapPin className="w-6 h-6 text-[#DFB85B] mx-auto" />
                  <p className="text-xs font-semibold text-[#F5EFE0]">
                    Brak aktywnych pinezek na mapie w tej chwili
                  </p>
                  <p className="text-[11px] text-[#9A8F73]">
                    Włącz kafelkiem opcję udostępniania pinezki ze statusem Online, aby pokazać
                    przybliżoną strefę (10–20 km błędu) na Mini-Mapie.
                  </p>
                </div>
              </div>
            ) : (
              visiblePins.map((pin) => {
                const { leftPct, topPct } = projectToPercent(pin.approxLat!, pin.approxLng!);
                const nick = resolveCommunityNickname(pin.displayName, pin.uid);
                const avatar = resolveCommunityAvatar(pin.avatarUrl, pin.uid);
                const isSelected = selectedUid === pin.uid;
                const isMine = pin.uid === currentUserUid;

                return (
                  <button
                    key={pin.uid}
                    type="button"
                    onClick={() => setSelectedUid(pin.uid)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    title={`${nick} · ±${pin.locationBlurKm || 15} km`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus:outline-none ${
                      isSelected ? 'z-30' : 'z-20 hover:z-30'
                    }`}
                  >
                    {/* 10-20 km fuzzed zone halo */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all ${
                        isSelected
                          ? 'w-20 h-20 bg-[#DFB85B]/15 border border-[#DFB85B]/55'
                          : 'w-14 h-14 bg-emerald-400/10 border border-emerald-400/30 group-hover:w-16 group-hover:h-16'
                      }`}
                    />
                    <div
                      className={`relative rounded-full p-0.5 transition-transform ${
                        isSelected
                          ? 'scale-125 bg-[#DFB85B] shadow-[0_0_20px_rgba(223,184,91,0.75)]'
                          : isMine
                          ? 'bg-[#DFB85B]/85'
                          : 'bg-emerald-400/85 group-hover:scale-110'
                      }`}
                    >
                      <img
                        src={avatar}
                        alt={nick}
                        className="w-10 h-10 rounded-full object-cover bg-[#15120C]"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#0B0A07]"
                      />
                    </div>
                    <span className="mt-1 block px-2 py-0.5 rounded bg-[#0B0A07]/90 border border-[#332C1D] text-[10px] font-semibold text-[#F5EFE0] whitespace-nowrap shadow">
                      {nick}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Quick Clicked Pin Popup Card */}
        {selectedProfile && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[360px] z-40 bg-[#15120C]/95 backdrop-blur-md border border-[#DFB85B]/65 rounded-2xl p-4 shadow-2xl space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={resolveCommunityAvatar(selectedProfile.avatarUrl, selectedProfile.uid)}
                  alt={resolveCommunityNickname(selectedProfile.displayName, selectedProfile.uid)}
                  className="w-12 h-12 rounded-full object-cover border border-[#DFB85B]/70 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#F5EFE0] truncate">
                    {resolveCommunityNickname(selectedProfile.displayName, selectedProfile.uid)}
                  </p>
                  <p className="text-[11px] text-emerald-300 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                    <span>
                      Online
                      {selectedProfile.city ? ` · ${selectedProfile.city}` : ''}
                      {typeof selectedProfile.age === 'number' ? ` · ${selectedProfile.age} lat` : ''}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Zamknij podgląd pinezki"
                onClick={() => setSelectedUid(null)}
                className="text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#B4AA8C]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#DFB85B]" />
                Błąd strefy: ±{selectedProfile.locationBlurKm || 15} km
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#DFB85B]" />
                Pozycja opóźniona
              </span>
              {viewerCoords &&
                typeof selectedProfile.approxLat === 'number' &&
                typeof selectedProfile.approxLng === 'number' && (
                  <span>
                    ~
                    {Math.round(
                      haversineKm(viewerCoords, {
                        lat: selectedProfile.approxLat,
                        lng: selectedProfile.approxLng,
                      })
                    )}{' '}
                    km od Twojej strefy
                  </span>
                )}
            </div>

            {selectedProfile.bio && (
              <p className="text-xs text-[#D6CAA8] line-clamp-2 leading-relaxed">
                {selectedProfile.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onInspectProfile(selectedProfile.uid);
                  setSelectedUid(null);
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-[#1E1A11] border border-[#DFB85B]/45 hover:border-[#DFB85B] text-xs font-semibold text-[#F5EFE0] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#DFB85B]" />
                <span>Przejrzyj profil</span>
              </button>

              {currentUserUid && selectedProfile.uid !== currentUserUid && (() => {
                const rel = getFriendshipWith(selectedProfile.uid);
                if (rel?.status === 'accepted') {
                  return (
                    <span className="px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Znajomy</span>
                    </span>
                  );
                }
                if (rel?.status === 'pending') {
                  return (
                    <span className="px-3 py-2 rounded-xl bg-[#1E1A11] border border-[#3E3523] text-[11px] font-semibold text-[#E4CA86] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Zaproszono</span>
                    </span>
                  );
                }
                return (
                  <button
                    type="button"
                    disabled={requestingFriendUid === selectedProfile.uid}
                    onClick={() => void handleFriendAction(selectedProfile)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#DFB85B] hover:bg-[#ECC972] text-[#0B0A07] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {requestingFriendUid === selectedProfile.uid ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>Dodaj do znajomych</span>
                  </button>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

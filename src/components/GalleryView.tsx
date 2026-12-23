import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  GitBranch,
  Globe,
  MapPin,
  RefreshCw,
  Shield,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveReptileLocation } from '../lib/geoPrivacy';
import {
  getFallbackSpeciesAtlas,
  syncCrocodiliaSpeciesAtlas,
  type CrocodiliaSpeciesCard,
} from '../services/crocodiliaSyncService';
import { SafeImage } from './SafeImage';
import { ShareReptileButton } from './ShareReptileButton';
import type { HabitatType, Reptile } from '../types';

export const GalleryView: React.FC = () => {
  const {
    reptiles,
    mapSettings,
    localSandboxPreview,
    setLocalSandboxPreview,
    effectiveSandboxActive,
    jumpToReptileOnMap,
    isAdmin,
  } = useApp();

  const [habitat, setHabitat] = useState<'all' | HabitatType>('all');
  const [lightbox, setLightbox] = useState<Reptile | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [openSpecies, setOpenSpecies] = useState<CrocodiliaSpeciesCard[]>(() => getFallbackSpeciesAtlas());
  const [syncingOpenPhotos, setSyncingOpenPhotos] = useState(false);

  const items = useMemo(
    () => reptiles.filter((r) => (habitat === 'all' ? true : r.habitatType === habitat)),
    [reptiles, habitat]
  );

  // Auto-load open-source GBIF / iNaturalist / Wikimedia Commons photos on mount without login or paid keys
  useEffect(() => {
    let active = true;
    setSyncingOpenPhotos(true);
    void syncCrocodiliaSpeciesAtlas()
      .then((res) => {
        if (active) setOpenSpecies(res);
      })
      .catch(() => {
        // Silent fallback to local cache
      })
      .finally(() => {
        if (active) setSyncingOpenPhotos(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshOpenPhotos = async () => {
    setSyncingOpenPhotos(true);
    try {
      const res = await syncCrocodiliaSpeciesAtlas();
      setOpenSpecies(res);
    } finally {
      setSyncingOpenPhotos(false);
    }
  };

  // Match open-source species photo by Latin name as reliable zero-key image
  const resolveOpenPhotoForReptile = (rep: Reptile): string | undefined => {
    const sp = openSpecies.find((s) => s.speciesLatin.toLowerCase() === rep.speciesLatin.toLowerCase());
    const livePhoto = sp?.photos.find((p) => p.source !== 'Studio DCD');
    return livePhoto?.url || rep.sandboxImageUrl;
  };

  const openPhotoFeed = useMemo(() => {
    const cards: Array<{
      id: string;
      speciesPl: string;
      speciesLatin: string;
      url: string;
      source: string;
      license: string;
      author: string;
    }> = [];
    for (const sp of openSpecies) {
      for (let i = 0; i < sp.photos.length; i += 1) {
        const ph = sp.photos[i];
        cards.push({
          id: `${sp.id}-${i}`,
          speciesPl: sp.speciesPl,
          speciesLatin: sp.speciesLatin,
          url: ph.url,
          source: ph.source,
          license: ph.license,
          author: ph.author,
        });
      }
    }
    return cards.slice(0, 12);
  }, [openSpecies]);

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#332C1D] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs text-[#E4CA86] uppercase tracking-[0.08em]">
            // DCD · GALERIA OSOBNIKÓW · OTWARTE ZASOBY GBIF / INATURALIST / WIKIMEDIA &amp; ZOO
          </p>
          <h1 className="font-stencil text-3xl sm:text-4xl uppercase tracking-[0.025em] text-[#F5EFE0]">
            Galeria gadów, rodowody &amp; kamery ZOO
          </h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Przeglądaj zdjęcia osobników z polskich i światowych ogrodów ZOO oraz otwartych baz przyrodniczych
            (bez logowania i bez płatnych kluczy API). Rozwiń dowolny profil, aby sprawdzić historię, krewnych i kamerę ZOO.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#15120C] border border-[#332C1D] rounded-lg">
            {(
              [
                { id: 'all', label: 'Wszystkie' },
                { id: 'ex-situ', label: 'Ex-situ (Ogrody ZOO)' },
                { id: 'in-situ', label: 'In-situ (Natura)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHabitat(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  habitat === tab.id
                    ? 'bg-[#DFB85B] text-[#0B0A07]'
                    : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setLocalSandboxPreview(!localSandboxPreview)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveSandboxActive
                  ? 'bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972]'
                  : 'bg-[#15120C] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B]'
              }`}
            >
              {effectiveSandboxActive ? 'Podgląd ZOO Sandbox: WŁ.' : 'Podgląd ZOO Sandbox'}
            </button>
          )}
        </div>
      </div>

      {/* Specimen Cards with Expandable Profile & ZOO Camera Fallback */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
        {items.map((rep, idx) => {
          const loc = resolveReptileLocation(rep, mapSettings, false);
          const isExpanded = expandedId === rep.id;
          const displayImg = resolveOpenPhotoForReptile(rep);
          const objectPos =
            idx % 3 === 0 ? 'object-center' : idx % 3 === 1 ? 'object-right' : 'object-left';

          return (
            <article
              key={rep.id}
              className="bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden flex flex-col justify-between group"
            >
              <div className="relative aspect-[4/3] bg-[#0F0D09] overflow-hidden border-b border-[#332C1D]">
                <button
                  type="button"
                  onClick={() => setLightbox(rep)}
                  className="w-full h-full block text-left cursor-pointer"
                >
                  <SafeImage
                    src={displayImg}
                    alt={`${rep.name} — ${rep.speciesPl}`}
                    className={`w-full h-full object-cover ${objectPos} group-hover:scale-[1.03] transition-transform duration-300`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-black/75 border border-[#332C1D] text-[#DFB85B]">
                      {rep.habitatType === 'ex-situ' ? 'WIZYTÓWKA ZOO' : 'IN-SITU'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/75 border border-[#332C1D] text-[#E4CA86]">
                      {rep.citesStatus}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-[11px] font-mono text-[#F5EFE0]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Camera className="w-3.5 h-3.5 text-[#DFB85B] shrink-0" />
                      {rep.sandboxCameraLabel || rep.institutionName}
                    </span>
                    <span className="shrink-0 text-[#DFB85B]">Powiększ</span>
                  </div>
                </button>
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#9A8F73] font-mono">
                    <span className="text-[#DFB85B]">{rep.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{rep.institutionName}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[#F5EFE0]">{rep.name}</h2>
                  <p className="text-xs text-[#B4AA8C]">
                    {rep.speciesPl} · <span className="italic">{rep.speciesLatin}</span>
                  </p>
                  <p className="text-xs text-[#9A8F73] leading-relaxed pt-1">{rep.shortSummary}</p>
                </div>

                {/* Popular Zoo Species chips */}
                {rep.popularZooSpecies && rep.popularZooSpecies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {rep.popularZooSpecies.slice(0, 3).map((sp) => (
                      <span
                        key={sp}
                        className="px-2 py-0.5 rounded bg-[#181D15] border border-[#332C1D] text-[10px] text-[#E4CA86]"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                )}

                {/* Expandable Lineage / History / Relatives / Mini Gallery & Camera Fallback */}
                {isExpanded && (
                  <div className="pt-3 border-t border-[#332C1D] space-y-3 text-xs">
                    {rep.lineage && (
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#10B981] inline-flex items-center gap-1">
                          <GitBranch className="w-3 h-3" /> Pochodzenie &amp; linia
                        </p>
                        <p className="text-[#D6CAA8] mt-0.5">{rep.lineage}</p>
                      </div>
                    )}
                    {rep.historyBio && (
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#9A8F73]">Historia osobnika</p>
                        <p className="text-[#B4AA8C] leading-relaxed mt-0.5">{rep.historyBio}</p>
                      </div>
                    )}
                    {rep.relativesOrOffspring && rep.relativesOrOffspring.length > 0 && (
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#9A8F73]">Krewni &amp; potomstwo</p>
                        <ul className="mt-1 space-y-0.5 text-[#D6CAA8] list-disc list-inside">
                          {rep.relativesOrOffspring.map((rel) => (
                            <li key={rel}>{rel}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {rep.galleryImages && rep.galleryImages.length > 0 && (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {rep.galleryImages.slice(0, 3).map((imgUrl, gIdx) => (
                          <div
                            key={`${rep.id}-g-${gIdx}`}
                            className="aspect-square rounded-lg overflow-hidden bg-[#0B0A07] border border-[#332C1D]"
                          >
                            <SafeImage src={imgUrl} alt={`${rep.name} ${gIdx + 1}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="p-3 rounded-lg bg-[#0F0D09] border border-[#332C1D] space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1.5 text-[#F5EFE0] font-medium">
                          <Video className="w-3.5 h-3.5 text-[#DFB85B]" />
                          Kamera ZOO Live
                        </span>
                        <span className="font-mono text-[#9A8F73]">
                          {rep.streamUrl ? 'Link zewnętrzny' : 'Brak streamu'}
                        </span>
                      </div>
                      {rep.streamUrl ? (
                        <a
                          href={rep.streamUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#DFB85B] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Otwórz kamerę zewnętrzną ZOO
                        </a>
                      ) : (
                        <p className="text-[11px] text-[#9A8F73]">
                          {rep.habitatType === 'in-situ'
                            ? 'Osobnik dziki — podgląd ograniczony dla bezpieczeństwa lokalizacji.'
                            : 'Brak publicznego podglądu wideo dla tego wybiegu.'}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-[#332C1D] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : rep.id)}
                    className="inline-flex items-center gap-1 text-[#E4CA86] hover:text-[#F5EFE0] font-medium cursor-pointer"
                  >
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {isExpanded ? 'Zwiń profil' : 'Rozwiń historię i krewnych'}
                  </button>

                  <div className="flex items-center gap-2.5">
                    {loc.isBlurred && <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    <ShareReptileButton reptile={rep} size="xs" />
                    <button
                      type="button"
                      onClick={() => jumpToReptileOnMap(rep.code)}
                      className="inline-flex items-center gap-1 text-[#DFB85B] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Na mapie
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Live Open-Source Photography Feed (GBIF / iNaturalist / Wikimedia) */}
      <div className="pt-6 border-t border-[#332C1D] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] text-[#10B981] uppercase tracking-[0.08em] inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              OTWARTE BAZY PRZYRODNICZE · GBIF / INATURALIST / WIKIMEDIA COMMONS
            </p>
            <h2 className="font-stencil text-2xl uppercase tracking-[0.025em] text-[#F5EFE0]">
              Fotografie terenowe gatunków Crocodilia (bezpłatne licencje CC)
            </h2>
          </div>
          <button
            type="button"
            disabled={syncingOpenPhotos}
            onClick={() => void refreshOpenPhotos()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#161B14] border border-[#332C1D] text-[#DFB85B] hover:border-[#DFB85B] disabled:opacity-40 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingOpenPhotos ? 'animate-spin' : ''}`} />
            {syncingOpenPhotos ? 'Pobieranie zdjęć...' : 'Odśwież zdjęcia open-source'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {openPhotoFeed.map((item) => (
            <article
              key={item.id}
              className="bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden flex flex-col justify-between text-xs"
            >
              <div className="relative aspect-[4/3] bg-[#0B0A07]">
                <SafeImage
                  src={item.url}
                  alt={`${item.speciesPl} (${item.speciesLatin})`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 font-mono text-[10px] text-[#10B981]">
                  {item.source} · {item.license}
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <div className="font-semibold text-[#F5EFE0]">{item.speciesPl}</div>
                <div className="italic text-[11px] text-[#9A8F73]">{item.speciesLatin}</div>
                <div className="text-[10px] text-[#8C8266] truncate">Autor: {item.author}</div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Lightbox Modal with Full Specimen Profile & ZOO Camera Fallback */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-3xl w-full bg-[#15120C] border border-[#332C1D] rounded-xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9] bg-[#0B0A07] shrink-0">
              <SafeImage
                src={resolveOpenPhotoForReptile(lightbox)}
                alt={lightbox.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Zamknij podgląd"
                onClick={() => setLightbox(null)}
                className="absolute top-3 right-3 p-2 rounded-lg bg-black/70 text-white hover:bg-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[#DFB85B] inline-flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5" />
                    {lightbox.code} · {lightbox.institutionName}
                  </p>
                  <h3 className="text-2xl font-semibold text-[#F5EFE0] mt-1">
                    {lightbox.name} — {lightbox.speciesPl}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ShareReptileButton reptile={lightbox} size="md" showLabel />
                  {lightbox.streamUrl && (
                    <a
                      href={lightbox.streamUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#4D422B] text-[#D6CAA8] hover:text-[#F5EFE0]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Kamera ZOO (zewnętrzna)
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const code = lightbox.code;
                      setLightbox(null);
                      jumpToReptileOnMap(code);
                    }}
                    className="px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    Otwórz na mapie live
                  </button>
                </div>
              </div>

              <p className="text-sm text-[#B4AA8C] leading-relaxed">
                {lightbox.historyBio || lightbox.sandboxFieldNote || lightbox.shortSummary}
              </p>

              {lightbox.lineage && (
                <div className="p-3 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
                  <span className="font-mono text-[#10B981] block mb-0.5">Pochodzenie i linia hodowlana:</span>
                  <span className="text-[#D6CAA8]">{lightbox.lineage}</span>
                </div>
              )}

              {lightbox.relativesOrOffspring && lightbox.relativesOrOffspring.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
                  <span className="font-mono text-[#E4CA86] block mb-1">Krewni i potomstwo:</span>
                  <div className="flex flex-wrap gap-2">
                    {lightbox.relativesOrOffspring.map((rel) => (
                      <span key={rel} className="px-2 py-0.5 rounded bg-[#181D15] text-[#D6CAA8]">
                        {rel}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-[#332C1D] font-mono tabular-nums text-[#D6CAA8]">
                <span>Długość: {lightbox.sandboxLengthCm ?? '—'} cm</span>
                <span>Masa: {lightbox.sandboxWeightKg ?? '—'} kg</span>
                <span>Temp. wody: {lightbox.sandboxWaterTempC ?? '—'} °C</span>
                <span>Mikroczip: {lightbox.microchipId}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

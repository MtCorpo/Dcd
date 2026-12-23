import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  GitBranch,
  HeartHandshake,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ZOO_DIRECTORY } from '../data/zooDirectory';
import {
  getFallbackSpeciesAtlas,
  syncCrocodiliaSpeciesAtlas,
  syncSingleCrocodiliaSpecies,
  type CrocodiliaSpeciesCard,
} from '../services/crocodiliaSyncService';
import type { Reptile, SpeciesGroup, WorldRegion, ZooInstitution } from '../types';
import { SPECIES_GROUP_LABELS } from '../types';
import { DigitalZooModal } from './DigitalZooModal';
import { SafeImage } from './SafeImage';
import { ShareReptileButton } from './ShareReptileButton';

type AtlasTab = 'encyclopedia' | 'zoos' | 'specimens';

const WORLD_REGIONS: Array<'all' | WorldRegion> = [
  'all',
  'Polska',
  'Europa',
  'Ameryka Północna',
  'Ameryka Południowa',
  'Azja',
  'Afryka',
  'Australia i Oceania',
];

const CAMERA_STATUS_LABELS: Record<ZooInstitution['cameraStatus'], string> = {
  online: 'Transmisja aktywna',
  external_portal: 'Portal ZOO',
  maintenance: 'Przerwa techniczna',
  planned: 'W przygotowaniu',
};

export const CrocodiliaAtlasView: React.FC = () => {
  const {
    reptiles,
    jumpToReptileOnMap,
    adoptDigitalGuardian,
    user,
    signInWithGoogle,
    pushToast,
    setView,
  } = useApp();

  const [tab, setTab] = useState<AtlasTab>('encyclopedia');
  const [speciesList, setSpeciesList] = useState<CrocodiliaSpeciesCard[]>(() =>
    getFallbackSpeciesAtlas()
  );
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string>('sp-croc-niloticus');
  const [syncingApi, setSyncingApi] = useState(false);
  const [syncingOne, setSyncingOne] = useState(false);

  // Encyclopedia search & multi-filter
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | SpeciesGroup>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | WorldRegion>('all');
  const [zooFilter, setZooFilter] = useState<string>('all');

  // Zoos tab filters
  const [zooScope, setZooScope] = useState<'all' | 'polish' | 'world'>('all');
  const [zooRegionFilter, setZooRegionFilter] = useState<'all' | WorldRegion>('all');
  const [zooSearch, setZooSearch] = useState('');
  const [highlightedZooId, setHighlightedZooId] = useState<string | null>(null);
  const [activeDigitalZoo, setActiveDigitalZoo] = useState<ZooInstitution | null>(null);

  // Specimens tab filters
  const [specimenHabitat, setSpecimenHabitat] = useState<'all' | 'ex-situ' | 'in-situ'>('all');
  const [specimenSearch, setSpecimenSearch] = useState('');

  // Guardian Adoption Modal state
  const [adoptingReptile, setAdoptingReptile] = useState<Reptile | null>(null);
  const [donationPln, setDonationPln] = useState<number>(35);
  const [dropSharePct, setDropSharePct] = useState<number>(12);
  const [submittingAdopt, setSubmittingAdopt] = useState(false);

  // Zero-key automatic hydration of first batch of open-API photos on mount (silent fallback)
  useEffect(() => {
    let active = true;
    const prioritySpecies = [
      'Crocodylus niloticus',
      'Gavialis gangeticus',
      'Alligator mississippiensis',
      'Crocodylus porosus',
      'Melanosuchus niger',
    ];
    void syncCrocodiliaSpeciesAtlas(prioritySpecies)
      .then((res) => {
        if (active) setSpeciesList(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedZooObj = useMemo(
    () => ZOO_DIRECTORY.find((z) => z.id === zooFilter) || null,
    [zooFilter]
  );

  // Filtered Encyclopedia Chapters
  const filteredSpecies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return speciesList.filter((sp) => {
      if (groupFilter !== 'all' && sp.speciesGroup !== groupFilter) return false;
      if (regionFilter !== 'all' && !sp.worldRegions.includes(regionFilter)) return false;
      if (selectedZooObj) {
        const hasInZoo = selectedZooObj.keptSpecies.some(
          (latin) => latin.toLowerCase() === sp.speciesLatin.toLowerCase()
        );
        if (!hasInZoo) return false;
      }
      if (!q) return true;
      const matchingIndividuals = reptiles.some(
        (r) =>
          r.speciesLatin.toLowerCase() === sp.speciesLatin.toLowerCase() &&
          (r.name.toLowerCase().includes(q) || r.institutionName.toLowerCase().includes(q))
      );
      return (
        sp.speciesPl.toLowerCase().includes(q) ||
        sp.speciesLatin.toLowerCase().includes(q) ||
        sp.commonEn.toLowerCase().includes(q) ||
        sp.familyLatin.toLowerCase().includes(q) ||
        sp.inSituDescription.toLowerCase().includes(q) ||
        sp.exSituDescription.toLowerCase().includes(q) ||
        sp.notableZoos.some((z) => z.toLowerCase().includes(q)) ||
        matchingIndividuals
      );
    });
  }, [speciesList, groupFilter, regionFilter, selectedZooObj, searchQuery, reptiles]);

  // Keep selectedSpecies aligned with filtered results
  const selectedSpecies = useMemo(() => {
    return (
      filteredSpecies.find((s) => s.id === selectedSpeciesId) ||
      filteredSpecies[0] ||
      speciesList[0]
    );
  }, [filteredSpecies, selectedSpeciesId, speciesList]);

  const currentChapterIdx = filteredSpecies.findIndex((s) => s.id === selectedSpecies?.id);

  // Individual specimens linked to active book chapter
  const chapterSpecimens = useMemo(() => {
    if (!selectedSpecies) return [];
    return reptiles.filter(
      (r) => r.speciesLatin.toLowerCase() === selectedSpecies.speciesLatin.toLowerCase()
    );
  }, [reptiles, selectedSpecies]);

  // Zoos holding the selected species
  const chapterZoos = useMemo(() => {
    if (!selectedSpecies) return [];
    return ZOO_DIRECTORY.filter((z) =>
      z.keptSpecies.some(
        (latin) => latin.toLowerCase() === selectedSpecies.speciesLatin.toLowerCase()
      )
    );
  }, [selectedSpecies]);

  // Filtered Zoos directory
  const filteredZoos = useMemo(() => {
    const q = zooSearch.trim().toLowerCase();
    return ZOO_DIRECTORY.filter((z) => {
      if (zooScope === 'polish' && !z.isPolish) return false;
      if (zooScope === 'world' && z.isPolish) return false;
      if (zooRegionFilter !== 'all' && z.worldRegion !== zooRegionFilter) return false;
      if (!q) return true;
      return (
        z.name.toLowerCase().includes(q) ||
        z.city.toLowerCase().includes(q) ||
        z.country.toLowerCase().includes(q) ||
        z.keptSpecies.some((sp) => sp.toLowerCase().includes(q)) ||
        z.description.toLowerCase().includes(q)
      );
    });
  }, [zooScope, zooRegionFilter, zooSearch]);

  // Filtered Specimens tab
  const filteredSpecimens = useMemo(() => {
    const q = specimenSearch.trim().toLowerCase();
    return reptiles.filter((r) => {
      if (specimenHabitat !== 'all' && r.habitatType !== specimenHabitat) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.speciesPl.toLowerCase().includes(q) ||
        r.speciesLatin.toLowerCase().includes(q) ||
        r.institutionName.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q)
      );
    });
  }, [reptiles, specimenHabitat, specimenSearch]);

  const handleSyncAllApis = async () => {
    setSyncingApi(true);
    try {
      const synced = await syncCrocodiliaSpeciesAtlas();
      setSpeciesList(synced);
      const liveCount = synced.filter((s) => s.syncSource === 'live_open_api').length;
      pushToast(
        'Encyklopedia Crocodilia zsynchronizowana',
        `Pobrano otwarte dane GBIF / iNaturalist / Wikimedia dla ${liveCount} z ${synced.length} gatunków.`,
        'success'
      );
    } catch {
      pushToast(
        'Użyto lokalnej księgi gatunków',
        'Otwarte źródła sieciowe nie odpowiedziały — wyświetlono zweryfikowane opisy lokalne.',
        'warning'
      );
    } finally {
      setSyncingApi(false);
    }
  };

  const handleSyncSingleSpecies = async (latinName: string) => {
    setSyncingOne(true);
    try {
      const updated = await syncSingleCrocodiliaSpecies(latinName);
      if (updated) {
        setSpeciesList((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        pushToast('Odświeżono rozdział gatunku', `${updated.speciesPl} (${updated.speciesLatin})`, 'success');
      }
    } catch {
      pushToast('Tryb offline / cache', 'Zachowano lokalne multimedia i opis gatunku.', 'info');
    } finally {
      setSyncingOne(false);
    }
  };

  const openSpeciesChapterByLatin = (latinName: string) => {
    const found = speciesList.find(
      (s) => s.speciesLatin.toLowerCase() === latinName.toLowerCase()
    );
    if (found) {
      setGroupFilter('all');
      setRegionFilter('all');
      setZooFilter('all');
      setSearchQuery('');
      setSelectedSpeciesId(found.id);
      setTab('encyclopedia');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openZooInDirectory = (zooId: string) => {
    setZooScope('all');
    setZooRegionFilter('all');
    setZooSearch('');
    setHighlightedZooId(zooId);
    setTab('zoos');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdoptConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adoptingReptile) return;
    setSubmittingAdopt(true);
    try {
      await adoptDigitalGuardian({
        reptile: adoptingReptile,
        donationPln,
        dropSupportPct: dropSharePct,
      });
      setAdoptingReptile(null);
    } catch (err) {
      pushToast(
        'Wymagane logowanie',
        err instanceof Error ? err.message : 'Zaloguj się, aby aktywować kartę Opiekuna.',
        'warning'
      );
    } finally {
      setSubmittingAdopt(false);
    }
  };

  const polishZooCount = ZOO_DIRECTORY.filter((z) => z.isPolish).length;
  const worldZooCount = ZOO_DIRECTORY.filter((z) => !z.isPolish).length;

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#332C1D] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#10B981] tracking-[0.06em] uppercase">
            DilloCrocodillo Conservation OS · GBIF · iNaturalist · Wikimedia · Rejestr ZOO
          </p>
          <h1 className="font-stencil text-3xl sm:text-4xl uppercase tracking-[0.025em] text-[#F5EFE0]">
            Encyklopedia Crocodilia &amp; Światowe Ogrody ZOO
          </h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Kompletna księga przyrodnicza krokodyli, aligatorów, kajmanów i gawiali wraz z wykazem polskich
            i światowych ogrodów zoologicznych oraz kartami indywidualnych podopiecznych (bezpłatny dostęp bez kluczy API).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#15120C] border border-[#332C1D] rounded-xl self-start lg:self-auto">
          {(
            [
              { id: 'encyclopedia', label: `Encyklopedia (${speciesList.length})`, icon: BookOpen },
              { id: 'zoos', label: `Ogrody ZOO (${ZOO_DIRECTORY.length})`, icon: Building2 },
              { id: 'specimens', label: `Osobniki (${reptiles.length})`, icon: Compass },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          TAB 1: ENCYKLOPEDIA KROKODYLOWATYCH (KSIĄŻKA PRZYRODNICZA)
      ===================================================================== */}
      {tab === 'encyclopedia' && (
        <div className="space-y-6">
          {/* Search & Multi-Filters Bar */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-[#9A8F73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Szukaj po nazwie polskiej, łacińskiej, rzece, kraju lub ogrodzie ZOO..."
                  className="w-full pl-10 pr-4 py-2.5 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder-[#6B7160] focus:outline-none focus:border-[#DFB85B]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filtruj po regionie świata"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as 'all' | WorldRegion)}
                  className="px-3 py-2.5 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  {WORLD_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg === 'all' ? 'Wszystkie regiony świata' : reg}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtruj po ogrodzie zoologicznym"
                  value={zooFilter}
                  onChange={(e) => setZooFilter(e.target.value)}
                  className="px-3 py-2.5 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] max-w-[260px]"
                >
                  <option value="all">Wszystkie ogrody ZOO ({ZOO_DIRECTORY.length})</option>
                  <optgroup label={`Polskie ogrody ZOO (${polishZooCount})`}>
                    {ZOO_DIRECTORY.filter((z) => z.isPolish).map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.city} — {z.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={`Światowe ogrody ZOO (${worldZooCount})`}>
                    {ZOO_DIRECTORY.filter((z) => !z.isPolish).map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.country} — {z.name}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <button
                  type="button"
                  disabled={syncingApi}
                  onClick={() => void handleSyncAllApis()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingApi ? 'animate-spin' : ''}`} />
                  {syncingApi ? 'Synchronizacja...' : 'Pobierz media GBIF / iNat'}
                </button>
              </div>
            </div>

            {/* Taxonomic Group Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E1A11]">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0F0D09] border border-[#332C1D] rounded-lg">
                <button
                  type="button"
                  onClick={() => setGroupFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    groupFilter === 'all'
                      ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                      : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  Wszystkie ({speciesList.length})
                </button>
                {(Object.keys(SPECIES_GROUP_LABELS) as SpeciesGroup[]).map((grp) => {
                  const count = speciesList.filter((s) => s.speciesGroup === grp).length;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setGroupFilter(grp)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        groupFilter === grp
                          ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                          : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                      }`}
                    >
                      {SPECIES_GROUP_LABELS[grp]} ({count})
                    </button>
                  );
                })}
              </div>

              <span className="text-xs text-[#9A8F73] tabular-nums">
                Wyświetlane rozdziały: <strong className="text-[#F5EFE0]">{filteredSpecies.length}</strong> z {speciesList.length}
              </span>
            </div>
          </div>

          {filteredSpecies.length === 0 ? (
            <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-[#F5EFE0] font-medium">
                Brak gatunków pasujących do wybranych filtrów.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setGroupFilter('all');
                  setRegionFilter('all');
                  setZooFilter('all');
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] cursor-pointer"
              >
                Resetuj filtry encyklopedii
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT: Book Table of Contents ("Spis rozdziałów") */}
              <aside className="lg:col-span-4 bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#332C1D] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#E4CA86]">
                      Spis treści księgi
                    </p>
                    <h2 className="text-sm font-semibold text-[#F5EFE0]">
                      Gatunki rzędu Crocodilia
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-[#9A8F73] tabular-nums">
                    {filteredSpecies.length} poz.
                  </span>
                </div>

                <div className="max-h-[760px] overflow-y-auto divide-y divide-[#1E1A11]">
                  {filteredSpecies.map((sp) => {
                    const active = selectedSpecies?.id === sp.id;
                    const indCount = reptiles.filter(
                      (r) => r.speciesLatin.toLowerCase() === sp.speciesLatin.toLowerCase()
                    ).length;

                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setSelectedSpeciesId(sp.id)}
                        className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                          active ? 'bg-[#1B2117]' : 'hover:bg-[#15120C]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={active ? 'text-[#DFB85B] font-semibold' : 'text-[#9A8F73]'}>
                            {sp.chapterNumber}
                          </span>
                          <span className="font-mono text-[#E4CA86]">{sp.citesStatus}</span>
                        </div>
                        <p className={`text-sm font-semibold mt-0.5 ${active ? 'text-[#F5EFE0]' : 'text-[#D6CAA8]'}`}>
                          {sp.speciesPl}
                        </p>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#9A8F73] mt-0.5">
                          <span className="italic truncate">{sp.speciesLatin}</span>
                          {indCount > 0 && (
                            <span className="font-mono text-[10px] text-[#10B981] shrink-0 tabular-nums">
                              {indCount} {indCount === 1 ? 'osobnik' : 'osobniki'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* RIGHT: Book Spread Monograph Reader */}
              {selectedSpecies && (
                <article className="lg:col-span-8 bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden">
                  {/* Editorial Archival Book Header */}
                  <div className="px-6 sm:px-8 py-6 border-b border-[#332C1D] bg-[#151912] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#E4CA86]">
                        <span className="font-semibold text-[#DFB85B]">{selectedSpecies.chapterNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>Rodzina: {selectedSpecies.familyLatin}</span>
                        <span aria-hidden="true">·</span>
                        <span>Rodzaj: {selectedSpecies.genusLatin}</span>
                        <span aria-hidden="true">·</span>
                        <span>{SPECIES_GROUP_LABELS[selectedSpecies.speciesGroup]}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={currentChapterIdx <= 0}
                          onClick={() =>
                            currentChapterIdx > 0 &&
                            setSelectedSpeciesId(filteredSpecies[currentChapterIdx - 1].id)
                          }
                          aria-label="Poprzedni rozdział"
                          className="p-1.5 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="font-mono text-[11px] text-[#9A8F73] tabular-nums">
                          {currentChapterIdx + 1} / {filteredSpecies.length}
                        </span>
                        <button
                          type="button"
                          disabled={currentChapterIdx >= filteredSpecies.length - 1}
                          onClick={() =>
                            currentChapterIdx < filteredSpecies.length - 1 &&
                            setSelectedSpeciesId(filteredSpecies[currentChapterIdx + 1].id)
                          }
                          aria-label="Następny rozdział"
                          className="p-1.5 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] disabled:opacity-35 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                      <div>
                        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F5EFE0] tracking-tight">
                          {selectedSpecies.speciesPl}
                        </h2>
                        <p className="font-serif italic text-base text-[#E4CA86] mt-0.5">
                          {selectedSpecies.speciesLatin} · {selectedSpecies.commonEn}
                        </p>
                      </div>

                      <div className="text-xs font-mono text-[#10B981] shrink-0">
                        {selectedSpecies.citesStatus} · IUCN {selectedSpecies.iucnCategory} · {selectedSpecies.iucnTrend}
                      </div>
                    </div>
                  </div>

                  {/* Plate Photography + Metadata Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-12 border-b border-[#332C1D]">
                    <div className="md:col-span-7 relative aspect-[16/10] md:aspect-auto md:min-h-[260px] bg-[#0F0D09]">
                      <SafeImage
                        src={selectedSpecies.photos[0]?.url}
                        alt={`${selectedSpecies.speciesPl} (${selectedSpecies.speciesLatin})`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      {selectedSpecies.photos[0] && (
                        <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#E8DFC5]">
                          <span className="inline-flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-[#E4CA86]" />
                            Ryc. {currentChapterIdx + 1} · Autor: {selectedSpecies.photos[0].author}
                          </span>
                          <span className="font-mono text-[#E4CA86]">
                            {selectedSpecies.photos[0].source} · {selectedSpecies.photos[0].license}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-5 p-5 sm:p-6 bg-[#0F120D] flex flex-col justify-between gap-4 border-t md:border-t-0 md:border-l border-[#332C1D]">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs tabular-nums">
                        <div>
                          <dt className="text-[#9A8F73] text-[11px]">Maks. długość</dt>
                          <dd className="font-mono text-base font-semibold text-[#F5EFE0] mt-0.5">
                            {selectedSpecies.maxLengthCm} cm
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#9A8F73] text-[11px]">Maks. masa</dt>
                          <dd className="font-mono text-base font-semibold text-[#F5EFE0] mt-0.5">
                            {selectedSpecies.maxWeightKg} kg
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#9A8F73] text-[11px]">Długość życia</dt>
                          <dd className="font-mono text-base font-semibold text-[#F5EFE0] mt-0.5">
                            {selectedSpecies.lifespanYears} lat
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#9A8F73] text-[11px]">Obserwacje GBIF</dt>
                          <dd className="font-mono text-base font-semibold text-[#DFB85B] mt-0.5">
                            {selectedSpecies.gbifOccurrenceCount
                              ? selectedSpecies.gbifOccurrenceCount.toLocaleString('pl-PL')
                              : 'Dane lokalne'}
                          </dd>
                        </div>
                      </dl>

                      <div className="space-y-2 pt-3 border-t border-[#332C1D] text-xs">
                        <p className="text-[#9A8F73]">
                          Regiony występowania:{' '}
                          <span className="text-[#D6CAA8]">
                            {selectedSpecies.worldRegions.join(' · ')}
                          </span>
                        </p>
                        <button
                          type="button"
                          disabled={syncingOne}
                          onClick={() => void handleSyncSingleSpecies(selectedSpecies.speciesLatin)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#4D422B] text-[#D6CAA8] hover:border-[#DFB85B] hover:text-[#F5EFE0] disabled:opacity-45 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingOne ? 'animate-spin' : ''}`} />
                          {syncingOne
                            ? 'Pobieranie zdjęć i GBIF...'
                            : 'Odśwież zdjęcia otwartego API dla gatunku'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Additional Open Photos Strip if >1 photo hydrated */}
                  {selectedSpecies.photos.length > 1 && (
                    <div className="px-6 sm:px-8 py-3 bg-[#0F0D09] border-b border-[#332C1D] flex flex-wrap items-center gap-3">
                      <span className="text-[11px] font-mono text-[#9A8F73]">Galeria otwartych zasobów:</span>
                      <div className="flex items-center gap-2 overflow-x-auto">
                        {selectedSpecies.photos.slice(1).map((ph, idx) => (
                          <div
                            key={`${ph.url}-${idx}`}
                            className="w-20 h-14 rounded-lg overflow-hidden border border-[#332C1D] shrink-0"
                            title={`${ph.source} (${ph.license}) — ${ph.author}`}
                          >
                            <SafeImage src={ph.url} alt={selectedSpecies.speciesPl} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Encyclopedic Prose Body (Like a Natural History Book) */}
                  <div className="p-6 sm:p-8 space-y-6">
                    <div className="space-y-2 max-w-prose">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#E4CA86]">
                        Opis morfologiczny i cechy charakterystyczne
                      </h3>
                      <p className="text-sm sm:text-[15px] text-[#E8DFC5] leading-relaxed first-letter:text-4xl first-letter:font-serif first-letter:font-bold first-letter:text-[#DFB85B] first-letter:float-left first-letter:mr-3 first-letter:mt-1">
                        {selectedSpecies.distinctiveFeatures}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#332C1D]">
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#10B981]">
                          Środowisko naturalne (In-Situ)
                        </h3>
                        <p className="text-xs sm:text-sm text-[#B4AA8C] leading-relaxed">
                          {selectedSpecies.inSituDescription}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#DFB85B]">
                          Ogrody zoologiczne na świecie (Ex-Situ)
                        </h3>
                        <p className="text-xs sm:text-sm text-[#B4AA8C] leading-relaxed">
                          {selectedSpecies.exSituDescription}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#332C1D]">
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#E4CA86]">
                          Zachowanie i ekologia
                        </h3>
                        <p className="text-xs sm:text-sm text-[#B4AA8C] leading-relaxed">
                          {selectedSpecies.behaviorSummary}
                        </p>
                        <p className="text-xs sm:text-sm text-[#B4AA8C] leading-relaxed pt-1">
                          <strong className="text-[#F5EFE0]">Dieta:</strong> {selectedSpecies.dietSummary}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#E4CA86]">
                          Rozród, gniazdowanie i ochrona
                        </h3>
                        <p className="text-xs sm:text-sm text-[#B4AA8C] leading-relaxed">
                          {selectedSpecies.reproductionSummary}
                        </p>
                        <p className="text-xs sm:text-sm text-[#B4AA8C] leading-relaxed pt-1">
                          <strong className="text-[#F5EFE0]">Ochrona:</strong> {selectedSpecies.conservationNotes}
                        </p>
                      </div>
                    </div>

                    {/* Linked Zoos keeping this species */}
                    {chapterZoos.length > 0 && (
                      <div className="pt-5 border-t border-[#332C1D] space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#D6CAA8]">
                          Ogrody zoologiczne prezentujące ten gatunek ({chapterZoos.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {chapterZoos.map((z) => (
                            <button
                              key={z.id}
                              type="button"
                              onClick={() => openZooInDirectory(z.id)}
                              className="text-left p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D] hover:border-[#DFB85B] transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[#10B981]">
                                <span>
                                  {z.city} · {z.country}
                                </span>
                                <span className="font-mono">{z.isPolish ? 'POLSKA' : z.worldRegion}</span>
                              </div>
                              <p className="text-xs font-semibold text-[#F5EFE0] mt-0.5">{z.name}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Individual Registered Specimens for this species */}
                    <div className="pt-5 border-t border-[#332C1D] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#DFB85B]">
                          Osobne osobniki tego gatunku w rejestrze DCD ({chapterSpecimens.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => setView('map')}
                          className="text-xs text-sky-300 hover:underline cursor-pointer"
                        >
                          Przejdź do Mapy Live →
                        </button>
                      </div>

                      {chapterSpecimens.length === 0 ? (
                        <p className="text-xs text-[#9A8F73]">
                          Gatunek opisany w encyklopedii — obecnie brak zaczipowanego osobnika przypisanego bezpośrednio na mapie dla tego rozdziału.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {chapterSpecimens.map((rep) => (
                            <div
                              key={rep.id}
                              className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-mono text-[11px] text-[#10B981]">
                                    {rep.code} · {rep.habitatType === 'ex-situ' ? 'Ex-situ ZOO' : 'In-situ Natura'}
                                  </p>
                                  <h4 className="text-base font-semibold text-[#F5EFE0]">{rep.name}</h4>
                                  <p className="text-xs text-[#E4CA86]">{rep.institutionName}</p>
                                </div>
                                <span className="font-mono text-xs text-[#DFB85B] tabular-nums">
                                  {(rep.supportCounterPln ?? 0).toLocaleString('pl-PL')} PLN
                                </span>
                              </div>

                              <p className="text-xs text-[#B4AA8C] leading-relaxed">
                                {rep.historyBio || rep.shortSummary}
                              </p>

                              {rep.lineage && (
                                <p className="text-[11px] text-[#9A8F73]">
                                  <GitBranch className="w-3 h-3 inline mr-1 text-[#E4CA86]" />
                                  {rep.lineage}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E1A11] text-xs">
                                  <div className="flex items-center gap-2.5">
                                    <ShareReptileButton reptile={rep} size="xs" />
                                    <button
                                      type="button"
                                      onClick={() => jumpToReptileOnMap(rep.code)}
                                      className="inline-flex items-center gap-1 text-sky-300 hover:underline cursor-pointer"
                                    >
                                      <MapPin className="w-3.5 h-3.5" />
                                      Mapa
                                    </button>
                                    {rep.streamUrl && (
                                      <a
                                        href={rep.streamUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[#B4AA8C] hover:text-[#F5EFE0]"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                        Kamera
                                      </a>
                                    )}
                                  </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdoptingReptile(rep);
                                    setDropSharePct(rep.guardianProfitSharePct ?? 12);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                                >
                                  <HeartHandshake className="w-3.5 h-3.5" />
                                  Opiekun
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 2: POLSKIE I ŚWIATOWE OGRODY ZOOLOGICZNE (24 OŚRODKI)
      ===================================================================== */}
      {tab === 'zoos' && (
        <div className="space-y-6">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0F0D09] border border-[#332C1D] rounded-lg">
              {(
                [
                  { id: 'all', label: `Wszystkie ZOO (${ZOO_DIRECTORY.length})` },
                  { id: 'polish', label: `Polskie ZOO (${polishZooCount})` },
                  { id: 'world', label: `Światowe ZOO (${worldZooCount})` },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setZooScope(s.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    zooScope === s.id
                      ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                      : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 flex-1 lg:justify-end">
              <div className="relative flex-1 min-w-[210px] max-w-sm">
                <Search className="w-4 h-4 text-[#9A8F73] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={zooSearch}
                  onChange={(e) => setZooSearch(e.target.value)}
                  placeholder="Miasto, kraj, nazwa ZOO lub gatunek..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder-[#6B7160]"
                />
              </div>

              <select
                aria-label="Region ogrodu zoologicznego"
                value={zooRegionFilter}
                onChange={(e) => setZooRegionFilter(e.target.value as 'all' | WorldRegion)}
                className="px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                {WORLD_REGIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg === 'all' ? 'Wszystkie kontynenty' : reg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-[#101913] border border-[#10B981]/50 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#10B981]">
                Nowość · Cyfrowy Ogród ZOO ({ZOO_DIRECTORY.length} ogrodów partnerskich)
              </p>
              <p className="text-sm font-semibold text-[#F5EFE0]">
                Wirtualny przegląd ogrodów, rezerwacje biletów i organizator wycieczek
              </p>
              <p className="text-[#B4AA8C]">
                Otwórz dowolny ogród poniżej, aby przejść wirtualny spacer, ułożyć harmonogram wizyty lub zarezerwować
                bilet (posiadacze kart Phygital NFC mają automatyczny rabat -15%).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveDigitalZoo(filteredZoos[0] || ZOO_DIRECTORY[0])}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Ticket className="w-4 h-4" />
              Otwórz Cyfrowy Ogród ZOO
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredZoos.map((zoo) => {
              const linkedReptiles = reptiles.filter(
                (r) =>
                  r.institutionName.toLowerCase().includes(zoo.city.toLowerCase()) ||
                  r.institutionName.toLowerCase().includes(zoo.name.split('·')[0].trim().toLowerCase())
              );
              const isHighlighted = highlightedZooId === zoo.id;

              return (
                <article
                  key={zoo.id}
                  className={`bg-[#15120C] border rounded-2xl p-5 flex flex-col justify-between space-y-4 transition-colors ${
                    isHighlighted ? 'border-[#DFB85B]' : 'border-[#332C1D] hover:border-[#4D422B]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-[#10B981]">
                          {zoo.city} · {zoo.country} · {zoo.worldRegion}
                        </p>
                        <h2 className="text-base font-semibold text-[#F5EFE0] mt-0.5">{zoo.name}</h2>
                      </div>
                      <span className="font-mono text-[10px] text-[#E4CA86] shrink-0">
                        {zoo.isPolish ? 'PL' : 'GLOBAL'}
                      </span>
                    </div>

                    <p className="text-xs text-[#B4AA8C] leading-relaxed">{zoo.description}</p>

                    <div className="space-y-1.5 pt-2 border-t border-[#1E1A11]">
                      <p className="text-[11px] font-medium text-[#E4CA86]">
                        Utrzymywane gatunki Crocodilia ({zoo.keptSpecies.length}):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {zoo.keptSpecies.map((latin) => {
                          const spCard = speciesList.find(
                            (s) => s.speciesLatin.toLowerCase() === latin.toLowerCase()
                          );
                          return (
                            <button
                              key={latin}
                              type="button"
                              onClick={() => openSpeciesChapterByLatin(latin)}
                              className="text-left text-[11px] px-2 py-1 rounded bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B] hover:text-[#DFB85B] cursor-pointer"
                              title={`Otwórz rozdział: ${spCard?.speciesPl || latin}`}
                            >
                              {spCard ? spCard.speciesPl : latin}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {linkedReptiles.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#1E1A11]">
                        <p className="text-[11px] font-medium text-[#10B981]">
                          Osobniki w monitoringu DCD ({linkedReptiles.length}):
                        </p>
                        <div className="space-y-1.5">
                          {linkedReptiles.map((rep) => (
                            <div
                              key={rep.id}
                              className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-[#0F0D09] border border-[#1E1A11]"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-[#F5EFE0]">{rep.name}</span>
                                <span className="text-[#9A8F73] ml-1.5 font-mono text-[10px]">
                                  {rep.code}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <ShareReptileButton reptile={rep} size="xs" />
                                <button
                                  type="button"
                                  onClick={() => jumpToReptileOnMap(rep.code)}
                                  className="text-sky-300 hover:underline text-[11px] cursor-pointer"
                                >
                                  Mapa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdoptingReptile(rep);
                                    setDropSharePct(rep.guardianProfitSharePct ?? 12);
                                  }}
                                  className="text-[#DFB85B] hover:underline text-[11px] font-medium cursor-pointer"
                                >
                                  Opiekun
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#332C1D] space-y-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveDigitalZoo(zoo)}
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] transition-colors cursor-pointer"
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      Cyfrowy Ogród ZOO · Bilety & Spacer
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          linkedReptiles[0]
                            ? jumpToReptileOnMap(linkedReptiles[0].code)
                            : setView('map')
                        }
                        className="inline-flex items-center gap-1 text-sky-300 hover:underline cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Mapa ({zoo.lat.toFixed(2)}, {zoo.lng.toFixed(2)})
                      </button>

                      <a
                        href={zoo.cameraUrl || zoo.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E1A11] border border-[#332C1D] text-[#DFB85B] hover:border-[#DFB85B]"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>{CAMERA_STATUS_LABELS[zoo.cameraStatus]}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: KARTY INDYWIDUALNYCH OSOBNIKÓW
      ===================================================================== */}
      {tab === 'specimens' && (
        <div className="space-y-6">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#0F0D09] border border-[#332C1D] rounded-lg">
              {(
                [
                  { id: 'all', label: `Wszystkie (${reptiles.length})` },
                  { id: 'ex-situ', label: 'Ogrody ZOO (Ex-situ)' },
                  { id: 'in-situ', label: 'Natura (In-situ)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSpecimenHabitat(f.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    specimenHabitat === f.id
                      ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                      : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#9A8F73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={specimenSearch}
                onChange={(e) => setSpecimenSearch(e.target.value)}
                placeholder="Szukaj osobnika, gatunku lub ośrodka..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder-[#6B7160]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredSpecimens.map((rep) => (
              <article
                key={rep.id}
                className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 flex flex-col justify-between space-y-5 hover:border-[#4D422B] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] text-[#10B981]">
                        {rep.code} · {rep.citesStatus} · {rep.habitatType === 'ex-situ' ? 'ZOO' : 'In-situ'}
                      </p>
                      <h2 className="text-lg font-semibold text-[#F5EFE0] mt-0.5">{rep.name}</h2>
                      <p className="text-xs text-[#E4CA86]">{rep.institutionName}</p>
                    </div>
                    <span className="px-2 py-1 rounded bg-[#1E1A11] border border-[#332C1D] font-mono text-[11px] text-[#DFB85B] tabular-nums shrink-0">
                      {(rep.supportCounterPln ?? 0).toLocaleString('pl-PL')} PLN
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSpeciesChapterByLatin(rep.speciesLatin)}
                    className="text-left text-xs text-[#B4AA8C] hover:text-[#DFB85B] cursor-pointer"
                  >
                    {rep.speciesPl} · <span className="italic">{rep.speciesLatin}</span> → czytaj rozdział
                  </button>

                  <p className="text-xs text-[#9A8F73] leading-relaxed">
                    {rep.historyBio || rep.shortSummary}
                  </p>

                  {rep.lineage && (
                    <p className="text-[11px] text-[#E4CA86]">
                      <GitBranch className="w-3 h-3 inline mr-1" />
                      {rep.lineage}
                    </p>
                  )}

                  {rep.relativesOrOffspring && rep.relativesOrOffspring.length > 0 && (
                    <p className="text-[11px] text-[#9A8F73]">
                      Krewni: {rep.relativesOrOffspring.join(' · ')}
                    </p>
                  )}

                  <div className="pt-2 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between text-[#D6CAA8]">
                      <span className="inline-flex items-center gap-1">
                        <Activity className="w-3 h-3 text-[#DFB85B]" /> Analiza kondycji DCD
                      </span>
                      <span className="font-mono text-[#10B981]">
                        {rep.guardianProfitSharePct ?? 12}% z dropów
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 tabular-nums">
                      {(
                        [
                          { label: 'Moc', val: rep.powerScore ?? 85 },
                          { label: 'Witalność', val: rep.vitalityScore ?? 90 },
                          { label: 'Spryt', val: rep.agilityScore ?? 80 },
                          { label: 'Szybkość', val: rep.speedScore ?? 82 },
                        ] as const
                      ).map((m) => (
                        <div key={m.label} className="space-y-0.5">
                          <div className="flex justify-between text-[10px] text-[#9A8F73]">
                            <span>{m.label}</span>
                            <span className="font-mono text-[#F5EFE0]">{m.val}/100</span>
                          </div>
                          <div className="h-1 bg-[#1E1A11] rounded-full overflow-hidden">
                            <div className="h-full bg-[#DFB85B]" style={{ width: `${m.val}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#332C1D] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <ShareReptileButton reptile={rep} size="xs" />
                    <button
                      type="button"
                      onClick={() => jumpToReptileOnMap(rep.code)}
                      className="inline-flex items-center gap-1 text-sky-300 hover:underline cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Na mapie
                    </button>
                    {rep.streamUrl && (
                      <a
                        href={rep.streamUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#B4AA8C] hover:text-[#F5EFE0]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Kamera ZOO
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAdoptingReptile(rep);
                      setDropSharePct(rep.guardianProfitSharePct ?? 12);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    Zostań Opiekunem
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Digital Guardian Adoption Modal */}
      {adoptingReptile && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAdoptingReptile(null)}
        >
          <div
            className="max-w-lg w-full bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#332C1D] pb-4">
              <div>
                <p className="font-mono text-[11px] text-[#10B981]">
                  Prywatna karta Opiekuna cyfrowo-fizyczna
                </p>
                <h2 className="text-xl font-semibold text-[#F5EFE0] mt-1">
                  Adoptuj cyfrowo: {adoptingReptile.name}
                </h2>
                <p className="text-xs text-[#B4AA8C]">{adoptingReptile.institutionName}</p>
              </div>
              <button
                type="button"
                aria-label="Zamknij"
                onClick={() => setAdoptingReptile(null)}
                className="p-1.5 rounded-lg text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#4D422B] space-y-3 text-xs">
                <p className="text-[#F5EFE0] font-medium">
                  Zaloguj się przez Google, aby otrzymać prywatną kartę Opiekuna widoczną wyłącznie dla Ciebie i platformy.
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
              <form onSubmit={(e) => void handleAdoptConfirm(e)} className="space-y-4 text-xs">
                <div className="space-y-2">
                  <label className="text-[#D6CAA8] font-medium">Symboliczna kwota wsparcia (PLN)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[15, 35, 75].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setDonationPln(amt)}
                        className={`py-2.5 rounded-lg border font-mono font-semibold cursor-pointer ${
                          donationPln === amt
                            ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                            : 'bg-[#0F0D09] border-[#332C1D] text-[#D6CAA8]'
                        }`}
                      >
                        {amt} PLN
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[#D6CAA8]">
                    <span>Udział zysku z dropów na gada podopiecznego</span>
                    <span className="font-mono text-[#10B981] font-semibold">{dropSharePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={15}
                    value={dropSharePct}
                    onChange={(e) => setDropSharePct(Number(e.target.value))}
                    className="w-full accent-[#DFB85B]"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1 text-[11px] text-[#B4AA8C] leading-relaxed">
                  <div className="inline-flex items-center gap-1.5 text-[#E4CA86] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Korzyści Opiekuna Cyfrowego DCD</span>
                  </div>
                  <p>
                    Otrzymujesz prywatną kartę cyfrowo-fizyczną dostępną tylko dla Ciebie i Administratora DCD,
                    bieżące raporty żywienia/zdrowia, bonus <strong className="text-[#DFB85B]">{donationPln * 4} $DCD</strong>{' '}
                    oraz kwalifikację do globalnych podróży z podopiecznymi gadami.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submittingAdopt}
                  className="w-full py-3 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                >
                  {submittingAdopt ? 'Aktywacja Karty Opiekuna...' : `Potwierdź wsparcie (${donationPln} PLN)`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {activeDigitalZoo && (
        <DigitalZooModal
          zoo={activeDigitalZoo}
          linkedReptiles={reptiles.filter(
            (r) =>
              r.institutionName.toLowerCase().includes(activeDigitalZoo.city.toLowerCase()) ||
              r.institutionName
                .toLowerCase()
                .includes(activeDigitalZoo.name.split('·')[0].trim().toLowerCase())
          )}
          onClose={() => setActiveDigitalZoo(null)}
        />
      )}
    </section>
  );
};

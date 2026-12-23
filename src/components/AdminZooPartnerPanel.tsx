import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  MapPin,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import { ZOO_DIRECTORY } from '../data/zooDirectory';
import { getFallbackSpeciesAtlas } from '../services/crocodiliaSyncService';
import type { CitesStatus, ZooCameraStatus, ZooPartnerEntry } from '../types';

const CAMERA_STATUS_LABELS: Record<ZooCameraStatus, string> = {
  online: 'Transmisja online (aktywna)',
  external_portal: 'Link do portalu ZOO',
  maintenance: 'Przerwa serwisowa kamery',
  planned: 'Kamera w przygotowaniu',
};

const REQUEST_STATUS_LABELS: Record<ZooPartnerEntry['requestStatus'], string> = {
  nowy: 'Nowy wniosek',
  w_analizie: 'W analizie',
  zatwierdzony: 'Zatwierdzony partner',
  archiwalny: 'Archiwalny',
};

export const AdminZooPartnerPanel: React.FC = () => {
  const {
    isAdmin,
    reptiles,
    mediaLicenses,
    zooPartnerEntries,
    saveZooPartnerEntry,
    deleteZooPartnerEntry,
    submitPartnerZooRecord,
    jumpToReptileOnMap,
    pushToast,
  } = useApp();

  const allSpecies = useMemo(() => getFallbackSpeciesAtlas(), []);

  // Selected ZOO from Polish & Global directory
  const [zooScopeFilter, setZooScopeFilter] = useState<'all' | 'polish' | 'world'>('all');
  const [selectedZooId, setSelectedZooId] = useState<string>(ZOO_DIRECTORY[0].id);

  const visibleZoos = useMemo(() => {
    if (zooScopeFilter === 'polish') return ZOO_DIRECTORY.filter((z) => z.isPolish);
    if (zooScopeFilter === 'world') return ZOO_DIRECTORY.filter((z) => !z.isPolish);
    return ZOO_DIRECTORY;
  }, [zooScopeFilter]);

  const selectedZoo = useMemo(
    () => ZOO_DIRECTORY.find((z) => z.id === selectedZooId) || ZOO_DIRECTORY[0],
    [selectedZooId]
  );

  const existingPartnerEntry = useMemo(
    () => zooPartnerEntries.find((e) => e.zooId === selectedZoo.id) || null,
    [zooPartnerEntries, selectedZoo.id]
  );

  // Camera status, species assignment & partner notes form
  const [cameraStatus, setCameraStatus] = useState<ZooCameraStatus>(selectedZoo.cameraStatus);
  const [cameraUrl, setCameraUrl] = useState(selectedZoo.cameraUrl);
  const [cameraLabel, setCameraLabel] = useState(selectedZoo.cameraLabel);
  const [assignedSpecies, setAssignedSpecies] = useState<string[]>(selectedZoo.keptSpecies);
  const [partnerNote, setPartnerNote] = useState('');
  const [requestStatus, setRequestStatus] = useState<ZooPartnerEntry['requestStatus']>('w_analizie');
  const [savingEntry, setSavingEntry] = useState(false);

  // New specimen assignment form for selected ZOO
  const [specCode, setSpecCode] = useState(`DC-ZOO-${Math.floor(200 + Math.random() * 799)}`);
  const [specName, setSpecName] = useState('');
  const [specLatin, setSpecLatin] = useState(selectedZoo.keptSpecies[0] || 'Crocodylus niloticus');
  const [specCites, setSpecCites] = useState<CitesStatus>('CITES II');
  const [specStreamUrl, setSpecStreamUrl] = useState(selectedZoo.cameraUrl);
  const [licenseAuthor, setLicenseAuthor] = useState(`Dział Edukacji · ${selectedZoo.name}`);
  const [consentRef, setConsentRef] = useState('ZOO-MEDIA-2026');
  const [savingSpecimen, setSavingSpecimen] = useState(false);

  useEffect(() => {
    if (existingPartnerEntry) {
      setCameraStatus(existingPartnerEntry.cameraStatus);
      setCameraUrl(existingPartnerEntry.cameraUrl);
      setCameraLabel(existingPartnerEntry.cameraLabel);
      setAssignedSpecies(existingPartnerEntry.assignedSpecies);
      setPartnerNote(existingPartnerEntry.partnerNote);
      setRequestStatus(existingPartnerEntry.requestStatus);
    } else {
      setCameraStatus(selectedZoo.cameraStatus);
      setCameraUrl(selectedZoo.cameraUrl);
      setCameraLabel(selectedZoo.cameraLabel);
      setAssignedSpecies(selectedZoo.keptSpecies);
      setPartnerNote('');
      setRequestStatus('nowy');
    }
    setSpecLatin(selectedZoo.keptSpecies[0] || 'Crocodylus niloticus');
    setSpecStreamUrl(selectedZoo.cameraUrl);
    setLicenseAuthor(`Dział Edukacji · ${selectedZoo.name}`);
  }, [selectedZoo, existingPartnerEntry]);

  if (!isAdmin) {
    return null;
  }

  const zooAssignedReptiles = reptiles.filter(
    (r) =>
      r.institutionName.toLowerCase().includes(selectedZoo.city.toLowerCase()) ||
      r.institutionName.toLowerCase().includes(selectedZoo.name.split('·')[0].trim().toLowerCase())
  );

  const toggleSpeciesAssignment = (latin: string) => {
    setAssignedSpecies((prev) =>
      prev.includes(latin) ? prev.filter((item) => item !== latin) : [...prev, latin]
    );
  };

  const handleSavePartnerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEntry(true);
    try {
      await saveZooPartnerEntry(
        {
          id: existingPartnerEntry?.id || `zpe-${selectedZoo.id.replace('zoo-', '')}`,
          zooId: selectedZoo.id,
          zooName: selectedZoo.name,
          city: selectedZoo.city,
          country: selectedZoo.country,
          worldRegion: selectedZoo.worldRegion,
          cameraStatus,
          cameraUrl: cameraUrl.trim(),
          cameraLabel: cameraLabel.trim() || selectedZoo.cameraLabel,
          assignedSpecies: assignedSpecies.length > 0 ? assignedSpecies : selectedZoo.keptSpecies,
          partnerNote:
            partnerNote.trim() || `Aktualizacja panelu partnerskiego dla ${selectedZoo.name}.`,
          requestStatus,
        },
        !existingPartnerEntry
      );
    } catch (err) {
      pushToast(
        'Błąd zapisu Partnera ZOO',
        err instanceof Error ? err.message : 'Nie udało się zapisać wpisu partnerskiego.',
        'error'
      );
    } finally {
      setSavingEntry(false);
    }
  };

  const handleAssignSpecimen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specName.trim()) return;
    const matchedSp = allSpecies.find(
      (s) => s.speciesLatin.toLowerCase() === specLatin.toLowerCase()
    );
    setSavingSpecimen(true);
    try {
      await submitPartnerZooRecord({
        reptile: {
          id: '',
          code: specCode.trim().toUpperCase(),
          name: specName.trim(),
          speciesPl: matchedSp?.speciesPl || specLatin,
          speciesLatin: matchedSp?.speciesLatin || specLatin,
          speciesGroup: matchedSp?.speciesGroup || 'krokodyle',
          habitatType: 'ex-situ',
          institutionName: selectedZoo.name,
          connectorId: selectedZoo.isPolish ? 'conn-species360-eu' : 'conn-neotropics-wild',
          country: selectedZoo.country,
          regionLabel: `${selectedZoo.city}, ${selectedZoo.country}`,
          lat: selectedZoo.lat,
          lng: selectedZoo.lng,
          isSensitive: false,
          citesStatus: specCites,
          microchipId: `ISO-900-${Math.floor(100000000 + Math.random() * 899999999)}`,
          delayHours: 0,
          shortSummary: `Osobnik przypisany w Panelu Partnera ZOO (${selectedZoo.name}) · program patronacki DCD.`,
          isPublic: true,
          sandboxHealthStatus: 'Stabilny · Panel Partnera ZOO',
          sandboxImageUrl: ASSETS.heroCroc,
          sandboxCameraLabel: cameraLabel.trim() || selectedZoo.cameraLabel,
          vitalityScore: 93,
          powerScore: 88,
          agilityScore: 84,
          speedScore: 85,
          guardianProfitSharePct: 12,
          supportCounterPln: 0,
          streamUrl: specStreamUrl.trim() || cameraUrl.trim(),
          lastFeedingNote: `Przypisano w Panelu Administratora dla ${selectedZoo.name}.`,
          expeditionEligible: true,
          popularZooSpecies: assignedSpecies.slice(0, 6),
        },
        mediaLicense: {
          title: `${selectedZoo.name} — ${specName.trim()}`,
          sourceProvider: 'ZOO_Partner',
          licenseType: 'Zgoda Partnerska ZOO / Edukacja DCD',
          attributionAuthor: licenseAuthor.trim(),
          consentDocRef: consentRef.trim(),
          validUntil: '2029-12-31',
          attributionRequired: true,
          linkedReptileCode: specCode.trim().toUpperCase(),
        },
      });
      setSpecName('');
      setSpecCode(`DC-ZOO-${Math.floor(200 + Math.random() * 799)}`);
    } catch (err) {
      pushToast(
        'Błąd przypisania osobnika',
        err instanceof Error ? err.message : 'Nie udało się zapisać osobnika.',
        'error'
      );
    } finally {
      setSavingSpecimen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] text-[#10B981] uppercase tracking-[0.08em]">
            Moduł Partnerski RBAC · Wyłącznie Administrator / Partner ZOO
          </p>
          <h2 className="font-stencil text-2xl text-[#F5EFE0] uppercase tracking-[0.03em]">
            Panel Partnera ZOO · Polskie i Światowe Ogrody Zoologiczne
          </h2>
          <p className="text-xs text-[#B4AA8C] max-w-2xl">
            Wybierz ogród zoologiczny z Polski lub ze świata, przypisz utrzymywane gatunki i indywidualne osobniki,
            zarządzaj statusem kamer online oraz dokumentuj notatki i wnioski partnerskie.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#0F0D09] border border-[#332C1D] rounded-lg shrink-0">
          {(
            [
              { id: 'all', label: `Wszystkie (${ZOO_DIRECTORY.length})` },
              { id: 'polish', label: 'Polskie ZOO' },
              { id: 'world', label: 'Światowe ZOO' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setZooScopeFilter(f.id);
                const firstMatch =
                  f.id === 'polish'
                    ? ZOO_DIRECTORY.find((z) => z.isPolish)
                    : f.id === 'world'
                    ? ZOO_DIRECTORY.find((z) => !z.isPolish)
                    : ZOO_DIRECTORY[0];
                if (firstMatch) setSelectedZooId(firstMatch.id);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                zooScopeFilter === f.id
                  ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                  : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* ZOO Selector + Active Zoo Profile */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-7 space-y-1.5">
            <label className="text-[#E4CA86] font-medium block">
              Wybierz ogród zoologiczny (Polska i Świat)
            </label>
            <select
              value={selectedZooId}
              onChange={(e) => setSelectedZooId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            >
              {visibleZoos.map((z) => (
                <option key={z.id} value={z.id}>
                  [{z.isPolish ? 'PL' : z.worldRegion}] {z.city} — {z.name} ({z.country})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
            <div>
              <p className="text-[#9A8F73] text-[11px]">Położenie i gatunki</p>
              <p className="text-[#F5EFE0] font-medium">
                {selectedZoo.city}, {selectedZoo.country} · {zooAssignedReptiles.length} osobników w bazie
              </p>
            </div>
            <a
              href={cameraUrl || selectedZoo.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B]"
            >
              <Video className="w-3.5 h-3.5" />
              Podgląd linku
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Form 1: Camera Status + Species Assignment + Partner Notes & Requests */}
        <form onSubmit={(e) => void handleSavePartnerEntry(e)} className="space-y-5 pt-4 border-t border-[#332C1D]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Status kamery / transmisji ZOO</label>
              <select
                value={cameraStatus}
                onChange={(e) => setCameraStatus(e.target.value as ZooCameraStatus)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                {(Object.keys(CAMERA_STATUS_LABELS) as ZooCameraStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {CAMERA_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Nazwa / oznaczenie kamery</label>
              <input
                value={cameraLabel}
                onChange={(e) => setCameraLabel(e.target.value)}
                maxLength={120}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Status wniosku partnerskiego</label>
              <select
                value={requestStatus}
                onChange={(e) => setRequestStatus(e.target.value as ZooPartnerEntry['requestStatus'])}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#DFB85B]"
              >
                {(Object.keys(REQUEST_STATUS_LABELS) as ZooPartnerEntry['requestStatus'][]).map((st) => (
                  <option key={st} value={st}>
                    {REQUEST_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 space-y-1">
              <label className="text-[#B4AA8C]">Adres URL transmisji kamery / portalu ZOO (HTTPS)</label>
              <input
                type="url"
                value={cameraUrl}
                onChange={(e) => setCameraUrl(e.target.value)}
                maxLength={300}
                placeholder="https://..."
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>
          </div>

          {/* Multi-species assignment checkboxes */}
          <div className="space-y-2">
            <label className="text-[#E4CA86] font-medium block">
              Przypisane gatunki Crocodilia dla {selectedZoo.name} ({assignedSpecies.length} wybranych)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
              {allSpecies.map((sp) => {
                const checked = assignedSpecies.includes(sp.speciesLatin);
                return (
                  <label
                    key={sp.id}
                    className={`flex items-center gap-2 p-1.5 rounded cursor-pointer ${
                      checked ? 'text-[#DFB85B]' : 'text-[#B4AA8C]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSpeciesAssignment(sp.speciesLatin)}
                      className="accent-[#DFB85B]"
                    />
                    <span className="truncate">
                      {sp.speciesPl} <span className="italic text-[#8C8266]">({sp.speciesLatin})</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Partner Notes */}
          <div className="space-y-1">
            <label className="text-[#B4AA8C]">Notatka / treść wniosku partnerskiego (widoczna wyłącznie dla Admina)</label>
            <textarea
              rows={3}
              maxLength={800}
              value={partnerNote}
              onChange={(e) => setPartnerNote(e.target.value)}
              placeholder="Opisz ustalenia z ogrodem ZOO, status tabliczek NFC/QR, harmonogram transmisji kamer lub wniosek grantowy..."
              className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            />
          </div>

          <button
            type="submit"
            disabled={savingEntry}
            className="inline-flex items-center gap-2 px-5 py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {savingEntry ? 'Zapisywanie wpisu...' : 'Zapisz status kamery, gatunki i notatkę partnerską'}
          </button>
        </form>
      </div>

      {/* Form 2: Assign New Specimen to Selected Zoo + Linked Specimens */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
        <form
          onSubmit={(e) => void handleAssignSpecimen(e)}
          className="lg:col-span-7 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4"
        >
          <div className="space-y-1 border-b border-[#332C1D] pb-3">
            <p className="font-mono text-[11px] text-[#10B981]">
              Przypisanie osobnika do wybranego ogrodu ZOO
            </p>
            <h3 className="text-base font-semibold text-[#F5EFE0]">
              Dodaj zaczipowanego gada do: {selectedZoo.name}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Kod identyfikacyjny</label>
              <input
                required
                value={specCode}
                onChange={(e) => setSpecCode(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Imię gada</label>
              <input
                required
                value={specName}
                onChange={(e) => setSpecName(e.target.value)}
                placeholder="np. Odra Rex"
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Gatunek z Encyklopedii Crocodilia</label>
              <select
                value={specLatin}
                onChange={(e) => setSpecLatin(e.target.value)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                {allSpecies.map((sp) => (
                  <option key={sp.id} value={sp.speciesLatin}>
                    {sp.speciesPl} ({sp.speciesLatin})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Status ochrony CITES / IUCN</label>
              <select
                value={specCites}
                onChange={(e) => setSpecCites(e.target.value as CitesStatus)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                <option value="CITES I">CITES I</option>
                <option value="CITES II">CITES II</option>
                <option value="IUCN CR">IUCN CR</option>
                <option value="IUCN VU">IUCN VU</option>
                <option value="IUCN LC">IUCN LC</option>
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[#B4AA8C]">Link kamery / strumienia osobnika (HTTPS)</label>
              <input
                type="url"
                value={specStreamUrl}
                onChange={(e) => setSpecStreamUrl(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Autor mediów (atrybucja ZOO)</label>
              <input
                required
                value={licenseAuthor}
                onChange={(e) => setLicenseAuthor(e.target.value)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#B4AA8C]">Nr dokumentu zgody medialnej</label>
              <input
                required
                value={consentRef}
                onChange={(e) => setConsentRef(e.target.value)}
                className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSpecimen}
            className="inline-flex items-center gap-2 px-5 py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {savingSpecimen ? 'Zapisywanie osobnika...' : 'Dodaj osobnika do ZOO i na Mapę Live'}
          </button>
        </form>

        {/* Assigned Specimens + Saved Partner Notes */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#332C1D] pb-2.5">
              <h3 className="text-sm font-semibold text-[#F5EFE0]">
                Osobniki przypisane do {selectedZoo.city} ({zooAssignedReptiles.length})
              </h3>
              <Building2 className="w-4 h-4 text-[#DFB85B]" />
            </div>

            {zooAssignedReptiles.length === 0 ? (
              <p className="text-[#9A8F73]">
                Brak jeszcze indywidualnych kart osobników przypisanych do {selectedZoo.name}. Dodaj powyżej.
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {zooAssignedReptiles.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#F5EFE0] truncate">
                        {rep.name} <span className="font-mono text-[10px] text-[#10B981]">({rep.code})</span>
                      </p>
                      <p className="text-[#9A8F73] truncate">{rep.speciesPl}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => jumpToReptileOnMap(rep.code)}
                      className="inline-flex items-center gap-1 text-sky-300 hover:underline shrink-0 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      Mapa
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#332C1D] pb-2.5">
              <h3 className="text-sm font-semibold text-[#F5EFE0]">
                Notatki i wnioski partnerskie ({zooPartnerEntries.length})
              </h3>
              <FileCheck2 className="w-4 h-4 text-[#E4CA86]" />
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {zooPartnerEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedZooId(entry.zooId)}
                      className="font-semibold text-[#F5EFE0] hover:text-[#DFB85B] text-left cursor-pointer"
                    >
                      {entry.zooName}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono text-[10px] text-[#10B981]">
                        {REQUEST_STATUS_LABELS[entry.requestStatus]}
                      </span>
                      <button
                        type="button"
                        aria-label={`Usuń wpis ${entry.zooName}`}
                        onClick={() => void deleteZooPartnerEntry(entry.id)}
                        className="p-1 text-[#9A8F73] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#E4CA86]">
                    Kamera: {CAMERA_STATUS_LABELS[entry.cameraStatus]} · Gatunków: {entry.assignedSpecies.length}
                  </p>
                  <p className="text-[#9A8F73] leading-relaxed">{entry.partnerNote}</p>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[#8C8266] pt-1 border-t border-[#1E1A11]">
              Zgody medialne w rejestrze: {mediaLicenses.length} (pełne zarządzanie także w zakładce Agent ZOO).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

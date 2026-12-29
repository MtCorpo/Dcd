import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  FileCheck2,
  HeartHandshake,
  Plus,
  ScrollText,
  Server,
  Vote,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { DaoProposal, GuardianPassport, MediaLicenseRecord, ZooScoutDiscovery } from '../types';

export const AdminConservationModule: React.FC = () => {
  const {
    scoutDiscoveries,
    runReptileScoutAgent,
    updateScoutDiscoveryStatus,
    guardianPassports,
    updateGuardianPassportAdmin,
    mediaLicenses,
    saveMediaLicense,
    daoProposals,
    saveDaoProposal,
    auditLogs,
    pushToast,
  } = useApp();

  // Server health integration booleans (no secrets)
  const [serverStatus, setServerStatus] = useState<{
    stripeConfigured: boolean;
    geminiConfigured: boolean;
    iucnConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { stripeConfigured?: boolean; geminiConfigured?: boolean; iucnConfigured?: boolean }) => {
        setServerStatus({
          stripeConfigured: Boolean(d.stripeConfigured),
          geminiConfigured: Boolean(d.geminiConfigured),
          iucnConfigured: Boolean(d.iucnConfigured),
        });
      })
      .catch(() => {});
  }, []);

  // 1. Zoo Scout Agent state
  const [regionFocus, setRegionFocus] = useState('Europa Środkowa, Ameryka Południowa i Indie');
  const [scouting, setScouting] = useState(false);

  // 2. Guardian Passport edit drafts
  const [feedingDrafts, setFeedingDrafts] = useState<Record<string, string>>({});
  const [healthDrafts, setHealthDrafts] = useState<Record<string, string>>({});
  const [expDrafts, setExpDrafts] = useState<Record<string, GuardianPassport['expeditionStatus']>>({});

  // 3. New Media License form
  const [licTitle, setLicTitle] = useState('');
  const [licProvider, setLicProvider] = useState<MediaLicenseRecord['sourceProvider']>('ZOO_Partner');
  const [licType, setLicType] = useState('Zgoda Partnerska ZOO');
  const [licAuthor, setLicAuthor] = useState('');
  const [licRef, setLicRef] = useState('ZOO-MEDIA-2026-01');
  const [savingLic, setSavingLic] = useState(false);

  // 4. New DAO Proposal form
  const [daoTitle, setDaoTitle] = useState('');
  const [daoInst, setDaoInst] = useState('ZOO Wrocław · Afrykarium');
  const [daoQuarter, setDaoQuarter] = useState('Q3 2026');
  const [daoBudget, setDaoBudget] = useState(12000);
  const [savingDao, setSavingDao] = useState(false);

  const handleRunScout = async (e: React.FormEvent) => {
    e.preventDefault();
    setScouting(true);
    try {
      await runReptileScoutAgent(regionFocus);
    } catch (err) {
      pushToast(
        'Błąd Agenta Badawczego',
        err instanceof Error ? err.message : 'Nie udało się wyszukać nowych ogrodów ZOO.',
        'error'
      );
    } finally {
      setScouting(false);
    }
  };

  const handleSaveLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licTitle.trim() || !licAuthor.trim()) return;
    setSavingLic(true);
    try {
      await saveMediaLicense(
        {
          id: '',
          title: licTitle.trim(),
          sourceProvider: licProvider,
          licenseType: licType.trim(),
          attributionAuthor: licAuthor.trim(),
          consentDocRef: licRef.trim(),
          validUntil: '2029-12-31',
          attributionRequired: true,
        },
        true
      );
      setLicTitle('');
      setLicAuthor('');
    } finally {
      setSavingLic(false);
    }
  };

  const handleSaveDao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!daoTitle.trim()) return;
    setSavingDao(true);
    try {
      await saveDaoProposal(
        {
          id: '',
          title: daoTitle.trim(),
          institutionName: daoInst.trim(),
          quarterLabel: daoQuarter.trim(),
          budgetPln: Math.max(500, Number(daoBudget)),
          votesCount: 0,
          status: 'active',
        },
        true
      );
      setDaoTitle('');
    } finally {
      setSavingDao(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner + Open API Health */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] text-[#10B981] uppercase tracking-[0.08em]">
              // DILLOCROCODILLO CONSERVATION OS · AGENT ZOO · OPIEKUNOWIE CYFROWI · DAO
            </p>
            <h2 className="font-stencil text-2xl text-[#F5EFE0] uppercase tracking-[0.03em]">
              Centrum Gadów i Audytu (Opiekun Cyfrowy — niedostępny)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D]">
              <Server className="w-3.5 h-3.5 text-[#DFB85B]" />
              Gemini AI:{' '}
              <strong className={serverStatus?.geminiConfigured ? 'text-[#10B981]' : 'text-amber-300'}>
                {serverStatus?.geminiConfigured ? 'GOTOWE' : 'BRAK KLUCZA'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D]">
              IUCN API:{' '}
              <strong className={serverStatus?.iucnConfigured ? 'text-[#10B981]' : 'text-[#E4CA86]'}>
                {serverStatus?.iucnConfigured ? 'LIVE' : 'FALLBACK'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D]">
              Stripe:{' '}
              <strong className={serverStatus?.stripeConfigured ? 'text-[#10B981]' : 'text-[#E4CA86]'}>
                {serverStatus?.stripeConfigured ? 'LIVE' : 'TEST GATEWAY'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* 1. DAILY REPTILE SCOUT AGENT */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332C1D] pb-3">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#DFB85B]" />
            <div>
              <h3 className="text-base font-semibold text-[#F5EFE0]">
                1. Codzienny Agent AI Wyszukujący Ogrody ZOO, Rezerwaty i Klucze API
              </h3>
              <p className="text-[#9A8F73]">
                Skanuje potencjalne ogrody zoologiczne i ośrodki badawcze do podłączenia telemetrii i programu Opiekuna.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleRunScout(e)} className="flex flex-wrap items-center gap-3">
          <input
            value={regionFocus}
            onChange={(e) => setRegionFocus(e.target.value)}
            placeholder="Region lub rodzina gadów (np. Polska, Europa, Okawango)..."
            className="flex-1 min-w-[240px] px-3 py-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
          />
          <button
            type="submit"
            disabled={scouting}
            className="inline-flex items-center gap-2 px-5 py-2.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-4 h-4" />
            {scouting ? 'Agent wyszukuje ZOO i rezerwaty...' : 'Uruchom Agenta AI teraz'}
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scoutDiscoveries.map((disc) => (
            <div key={disc.id} className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] text-[#10B981]">
                    {disc.habitatType === 'wildlife' ? 'REZERWAT IN-SITU' : 'OGRÓD ZOO'} · {disc.country} ·{' '}
                    {disc.discoveredAt}
                  </p>
                  <h4 className="text-sm font-semibold text-[#F5EFE0] mt-0.5">{disc.institutionName}</h4>
                </div>
                <select
                  value={disc.status}
                  onChange={(e) =>
                    void updateScoutDiscoveryStatus(disc.id, e.target.value as ZooScoutDiscovery['status'])
                  }
                  className="px-2 py-1 text-[11px] bg-[#15120C] border border-[#332C1D] rounded text-[#DFB85B]"
                >
                  <option value="discovered">Odkryty</option>
                  <option value="contacted">Skontaktowano</option>
                  <option value="api_linked">API połączone</option>
                  <option value="archived">Archiwum</option>
                </select>
              </div>
              <p className="text-[#E4CA86]">Gatunki: {disc.targetSpecies}</p>
              <p className="text-[#9A8F73] leading-relaxed">{disc.apiReadinessNote}</p>
              <div className="font-mono text-[10px] text-[#8C8266] space-y-0.5">
                {disc.suggestedEndpoint && <div className="truncate">Endpoint: {disc.suggestedEndpoint}</div>}
                <div>Kontakt: {disc.contactChannel}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. PRIVATE GUARDIAN PASSPORTS MANAGEMENT */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4 text-xs">
        <div className="flex items-center gap-2 border-b border-[#332C1D] pb-3">
          <HeartHandshake className="w-5 h-5 text-[#10B981]" />
          <div>
            <h3 className="text-base font-semibold text-[#F5EFE0]">
              2. Prywatne Karty Opiekunów Cyfrowych ({guardianPassports.length}) — Żywienie, Zdrowie i Podróże
            </h3>
            <p className="text-[#9A8F73]">
              Dostępne wyłącznie dla przypisanego Opiekuna Cyfrowego oraz Administratora. Zapis wysyła raport push.
            </p>
          </div>
        </div>

        {guardianPassports.length === 0 ? (
          <p className="text-[#9A8F73] py-4">
            Brak aktywnych kart Opiekunów w bazie. Klienci mogą adoptować gada z poziomu Mapy Live lub Atlasu ZOO.
          </p>
        ) : (
          <div className="space-y-3">
            {guardianPassports.map((gp) => {
              const draftFeed = feedingDrafts[gp.id] ?? gp.lastFeedingUpdate;
              const draftHealth = healthDrafts[gp.id] ?? gp.lastHealthUpdate;
              const draftExp = expDrafts[gp.id] ?? gp.expeditionStatus;

              return (
                <div key={gp.id} className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[#DFB85B]">{gp.passportCode}</span>{' '}
                      <span className="text-[#F5EFE0] font-semibold">· {gp.guardianName}</span>{' '}
                      <span className="text-[#9A8F73]">({gp.tier})</span>
                    </div>
                    <div className="font-mono text-[11px] text-[#10B981] tabular-nums">
                      {gp.reptileName} ({gp.reptileCode}) · {gp.donationPln} PLN + {gp.dropSupportPct}% dropów
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#9A8F73]">Raport żywienia gada</label>
                      <input
                        value={draftFeed}
                        onChange={(e) => setFeedingDrafts((p) => ({ ...p, [gp.id]: e.target.value }))}
                        className="w-full px-2.5 py-2 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#9A8F73]">Zmiany w zdrowiu / witalność</label>
                      <input
                        value={draftHealth}
                        onChange={(e) => setHealthDrafts((p) => ({ ...p, [gp.id]: e.target.value }))}
                        className="w-full px-2.5 py-2 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-[#9A8F73]">Status globalnych podróży DCD</label>
                      <div className="flex gap-2">
                        <select
                          value={draftExp}
                          onChange={(e) =>
                            setExpDrafts((p) => ({
                              ...p,
                              [gp.id]: e.target.value as GuardianPassport['expeditionStatus'],
                            }))
                          }
                          className="flex-1 px-2.5 py-2 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                        >
                          <option value="kwalifikacja">Kwalifikacja</option>
                          <option value="zaproszony">Zaproszony na ekspedycję</option>
                          <option value="ambasador_vip">Ambasador VIP</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            void updateGuardianPassportAdmin(gp, {
                              lastFeedingUpdate: draftFeed,
                              lastHealthUpdate: draftHealth,
                              expeditionStatus: draftExp,
                            })
                          }
                          className="px-3 py-2 rounded bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                        >
                          Wyślij raport
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. MEDIA LICENSES & DAO PROPOSALS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        {/* Media Licenses */}
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#332C1D] pb-3">
            <FileCheck2 className="w-4 h-4 text-[#E4CA86]" />
            <h3 className="text-base font-semibold text-[#F5EFE0]">
              3. Rejestr Zgód i Licencji Mediów ({mediaLicenses.length})
            </h3>
          </div>

          <form onSubmit={(e) => void handleSaveLicense(e)} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={licTitle}
                onChange={(e) => setLicTitle(e.target.value)}
                placeholder="Tytuł materiału / zbioru"
                className="px-2.5 py-2 bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
              <select
                value={licProvider}
                onChange={(e) => setLicProvider(e.target.value as MediaLicenseRecord['sourceProvider'])}
                className="px-2.5 py-2 bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              >
                <option value="ZOO_Partner">ZOO Partner</option>
                <option value="iNaturalist">iNaturalist</option>
                <option value="Wikimedia">Wikimedia Commons</option>
                <option value="GBIF">GBIF</option>
                <option value="Studio_DCD">Studio DCD</option>
              </select>
              <input
                required
                value={licAuthor}
                onChange={(e) => setLicAuthor(e.target.value)}
                placeholder="Autor / instytucja"
                className="px-2.5 py-2 bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
              <input
                required
                value={licRef}
                onChange={(e) => setLicRef(e.target.value)}
                placeholder="Nr zgody / licencji"
                className="px-2.5 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
            </div>
            <input
              required
              value={licType}
              onChange={(e) => setLicType(e.target.value)}
              placeholder="Typ licencji (np. CC-BY 4.0 / Zgoda ZOO)"
              className="w-full px-2.5 py-2 bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
            />
            <button
              type="submit"
              disabled={savingLic}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#DFB85B] font-semibold hover:border-[#DFB85B] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Dodaj licencję mediów
            </button>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {mediaLicenses.map((l) => (
              <div key={l.id} className="p-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
                <div className="flex justify-between font-mono text-[10px] text-[#E4CA86]">
                  <span>{l.sourceProvider}</span>
                  <span>{l.licenseType}</span>
                </div>
                <div className="text-[#F5EFE0] font-medium">{l.title}</div>
                <div className="text-[11px] text-[#9A8F73]">
                  {l.attributionAuthor} · {l.consentDocRef}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* DAO Conservation Proposals */}
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#332C1D] pb-3">
            <Vote className="w-4 h-4 text-[#10B981]" />
            <h3 className="text-base font-semibold text-[#F5EFE0]">
              4. Granty DAO Conservation ({daoProposals.length})
            </h3>
          </div>

          <form onSubmit={(e) => void handleSaveDao(e)} className="space-y-2.5">
            <input
              required
              value={daoTitle}
              onChange={(e) => setDaoTitle(e.target.value)}
              placeholder="Nazwa wniosku grantowego DAO"
              className="w-full px-2.5 py-2 bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                value={daoInst}
                onChange={(e) => setDaoInst(e.target.value)}
                placeholder="Instytucja"
                className="col-span-2 px-2.5 py-2 bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
              <input
                type="number"
                min={500}
                value={daoBudget}
                onChange={(e) => setDaoBudget(Number(e.target.value))}
                className="px-2.5 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
            </div>
            <div className="flex gap-2">
              <input
                required
                value={daoQuarter}
                onChange={(e) => setDaoQuarter(e.target.value)}
                placeholder="Kwartał np. Q3 2026"
                className="w-32 px-2.5 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded text-[#F5EFE0]"
              />
              <button
                type="submit"
                disabled={savingDao}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Dodaj wniosek DAO
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {daoProposals.map((prop) => (
              <div key={prop.id} className="p-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[#F5EFE0] font-medium truncate">{prop.title}</div>
                  <div className="text-[11px] text-[#9A8F73]">
                    {prop.institutionName} · {prop.quarterLabel} · {prop.votesCount} głosów
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveDaoProposal(
                      {
                        ...prop,
                        status: prop.status === 'active' ? 'closed' : 'active',
                      } as Omit<DaoProposal, 'createdAt' | 'updatedAt'>,
                      false
                    )
                  }
                  className="px-2.5 py-1 rounded border border-[#332C1D] text-[11px] text-[#E4CA86] hover:border-[#DFB85B] shrink-0 cursor-pointer"
                >
                  {prop.status === 'active' ? 'Zamknij' : 'Wznów'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. AUDIT LOG */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-3 text-xs">
        <div className="flex items-center gap-2 border-b border-[#332C1D] pb-3">
          <ScrollText className="w-4 h-4 text-[#DFB85B]" />
          <h3 className="text-base font-semibold text-[#F5EFE0]">
            5. Dziennik Audytu Operacji Administratora ({auditLogs.length})
          </h3>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-[#9A8F73]">
            Dziennik zapisuje automatycznie operacje seedowania, edycji produktów, emisji NFC, zleceń szwalni i agenta ZOO.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1 font-mono text-[11px]">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-[#0F0D09] border border-[#1E1A11]">
                <span className="text-[#DFB85B]">
                  <Activity className="w-3 h-3 inline mr-1" />
                  {log.action}
                </span>
                <span className="text-[#D6CAA8] flex-1 truncate">{log.summary}</span>
                <span className="text-[#8C8266]">{log.actorEmail}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

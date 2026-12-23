import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe2,
  Handshake,
  LayoutTemplate,
  Mail,
  Megaphone,
  Palette,
  Plus,
  Radar,
  RotateCcw,
  Scale,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSETS } from '../data/seedData';
import { uploadLocalGraphicToServer } from '../lib/uploadLocalGraphic';
import { ZOO_DIRECTORY } from '../data/zooDirectory';
import type {
  CitesStatus,
  OutreachLanguage,
  OutreachRecord,
  OutreachRecordType,
  OutreachStatus,
  SiteInterfaceConfig,
  SpeciesGroup,
} from '../types';
import { SafeImage } from './SafeImage';

type SuiteTab = 'partnership' | 'legal_daily' | 'ads_sponsors' | 'site_ai_editor';

interface UnifiedSystemEntity {
  id: string;
  name: string;
  entityKind: string;
  country: string;
  region: string;
  sourceSystem: string;
  contactChannel: string;
  suggestedEndpoint: string;
  targetSpecies: string;
}

interface BatchGeneratedDocument {
  entityId: string;
  docRef: string;
  organizationName: string;
  countryScope: string;
  contactTarget: string;
  recordType: OutreachRecordType;
  subject: string;
  bodyContent: string;
}

interface LegalAccountingBrief {
  legalSummary: string;
  accountingTaxStatus: string;
  advertisingStrategySummary: string;
  legalChecklist: string[];
  accountingChecklist: string[];
  strategicAdChannels: Array<{
    channel: string;
    objective: string;
    budgetSharePct: number;
    kpiNote: string;
  }>;
  recommendedTasks: Array<{
    category: string;
    title: string;
    counterpart: string;
    summary: string;
  }>;
}

interface DailySyncSpecimen {
  code: string;
  name: string;
  speciesPl: string;
  speciesLatin: string;
  speciesGroup: string;
  habitatType: string;
  institutionName: string;
  country: string;
  regionLabel: string;
  lat: number;
  lng: number;
  citesStatus: string;
  shortSummary: string;
}

interface DailySyncInstitution {
  institutionName: string;
  country: string;
  habitatType: string;
  targetSpecies: string;
  apiReadinessNote: string;
  suggestedEndpoint: string;
  contactChannel: string;
}

interface AdsSponsorsPlan {
  campaignHeadline: string;
  adCreatives: Array<{
    channel: string;
    title: string;
    copy: string;
    cta: string;
  }>;
  sponsorPackages: Array<{
    tierName: string;
    suggestedContributionPln: number;
    targetSector: string;
    deliverables: string;
    pitchEmailSubject: string;
    pitchMessage: string;
  }>;
}

const DAILY_SYNC_STORAGE_KEY = 'dcd_daily_discovery_last_run_v1';

const HERO_IMAGE_PRESETS = [
  { label: 'Główna grafika DCD (zachód)', url: ASSETS.brandLogo },
  { label: 'Krokodyl Nilowy (foto studyjne)', url: ASSETS.heroCroc },
  { label: 'Karta Phygital NFC', url: ASSETS.phygitalCard },
  { label: 'Bluza Tactical Heavyweight', url: ASSETS.hoodie },
  { label: 'Ekspozycja Streetwear Pakiet', url: ASSETS.tacticalPack },
  { label: 'Katalog 11 Kategorii Flat-Lay', url: ASSETS.marketplaceCatalogFlatlay },
];

const ACCENT_PRESETS = [
  { label: 'Złoto Sawanny', hex: '#DFB85B' },
  { label: 'Szmaragd Nilowy', hex: '#10B981' },
  { label: 'Miedź Taktyczna', hex: '#D97706' },
  { label: 'Piasek Pustynny', hex: '#E4CA86' },
];

function extractFirstEmail(raw: string): string | null {
  const match = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : null;
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const STATUS_LABELS: Record<OutreachStatus, string> = {
  draft: 'Szkic',
  sent: 'Wysłano',
  replied: 'Odpowiedź',
  approved: 'Zgoda / Podpisano',
  active: 'Aktywne API / Partner',
};

const RECORD_TYPE_LABELS: Record<OutreachRecordType, string> = {
  zoo_consent: 'Zgoda ZOO',
  api_key_request: 'Wniosek o klucz API',
  research_foundation: 'Instytut / Fundacja',
  sponsor_partner: 'Sponsor / Partner B2B',
  legal_accounting: 'Prawo / Księgowość',
  ad_campaign: 'Kampania Reklamowa',
};

export const AdminStrategicAgentsSuite: React.FC = () => {
  const {
    reptiles,
    products,
    orders,
    connectors,
    scoutDiscoveries,
    zooPartnerEntries,
    mediaLicenses,
    outreachRecords,
    siteConfig,
    saveSiteConfig,
    resetSiteConfig,
    saveOutreachRecord,
    updateOutreachStatus,
    deleteOutreachRecord,
    updateScoutDiscoveryStatus,
    addApprovalQueueItem,
    addPersonalTask,
    saveReptile,
    saveMediaLicense,
    logAuditEvent,
    setView,
    pushToast,
  } = useApp();

  const [suiteTab, setSuiteTab] = useState<SuiteTab>('partnership');

  // ---------------------------------------------------------------------------
  // 1. AGENT PARTNERSKI: Unified Multi-System Entity Registry & Batch Dispatch
  // ---------------------------------------------------------------------------
  const [customEntities, setCustomEntities] = useState<UnifiedSystemEntity[]>([
    {
      id: 'ext-iucn-csg',
      name: 'IUCN SSC Crocodile Specialist Group',
      entityKind: 'Fundacja / Sieć Naukowa',
      country: 'Global (Szwajcaria / USA)',
      region: 'Świat',
      sourceSystem: 'Sieć Naukowa',
      contactChannel: 'csg@iucncsg.org',
      suggestedEndpoint: 'https://www.iucncsg.org',
      targetSpecies: 'Wszystkie gatunki Crocodylia',
    },
    {
      id: 'ext-mcbt',
      name: 'Madras Crocodile Bank Trust & Centre for Herpetology',
      entityKind: 'Instytut Badawczy / Fundacja',
      country: 'Indie',
      region: 'Azja',
      sourceSystem: 'Sieć Naukowa',
      contactChannel: 'info@madrascrocodilebank.org',
      suggestedEndpoint: 'https://madrascrocodilebank.org',
      targetSpecies: 'Gavialis gangeticus, Crocodylus palustris',
    },
    {
      id: 'ext-species360',
      name: 'Species360 ZIMS Global Conservation Network',
      entityKind: 'Globalna Baza Danych ZOO',
      country: 'USA / Global',
      region: 'Świat',
      sourceSystem: 'Rejestr ZIMS',
      contactChannel: 'partners@species360.org',
      suggestedEndpoint: 'https://species360.org/api',
      targetSpecies: 'Ex-situ Crocodilia Global',
    },
  ]);

  const [extraName, setExtraName] = useState('');
  const [extraKind, setExtraKind] = useState('Ośrodek Badawczy / Fundacja');
  const [extraCountry, setExtraCountry] = useState('Polska / UE');
  const [extraEmail, setExtraEmail] = useState('');
  const [extraEndpoint, setExtraEndpoint] = useState('');
  const [extraSpecies, setExtraSpecies] = useState('Crocodylia');

  const allSystemEntities = useMemo<UnifiedSystemEntity[]>(() => {
    const map = new Map<string, UnifiedSystemEntity>();
    const addUnique = (ent: UnifiedSystemEntity) => {
      const key = ent.name.trim().toLowerCase().replace(/[^a-z0-9ąęółśżźćń]/gi, '').slice(0, 48);
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, ent);
      } else {
        const prev = map.get(key)!;
        map.set(key, {
          ...prev,
          contactChannel: prev.contactChannel || ent.contactChannel,
          suggestedEndpoint: prev.suggestedEndpoint || ent.suggestedEndpoint,
          sourceSystem: prev.sourceSystem.includes(ent.sourceSystem)
            ? prev.sourceSystem
            : `${prev.sourceSystem} + ${ent.sourceSystem}`,
        });
      }
    };

    for (const z of ZOO_DIRECTORY) {
      addUnique({
        id: `dir-${z.id}`,
        name: z.name,
        entityKind: z.isPolish ? 'Polski Ogród ZOO' : 'Światowy Ogród ZOO',
        country: z.country,
        region: z.worldRegion,
        sourceSystem: 'Atlas ZOO',
        contactChannel: z.websiteUrl,
        suggestedEndpoint: z.cameraUrl || z.websiteUrl,
        targetSpecies: z.keptSpecies.join(', '),
      });
    }

    for (const zpe of zooPartnerEntries) {
      addUnique({
        id: `zpe-${zpe.id}`,
        name: zpe.zooName,
        entityKind: 'Ogród Partnerski ZOO',
        country: zpe.country,
        region: zpe.worldRegion,
        sourceSystem: 'Partner ZOO',
        contactChannel: zpe.cameraUrl || '',
        suggestedEndpoint: zpe.cameraUrl || '',
        targetSpecies: zpe.assignedSpecies.join(', ') || 'Crocodylia',
      });
    }

    for (const sc of scoutDiscoveries) {
      addUnique({
        id: `sc-${sc.id}`,
        name: sc.institutionName,
        entityKind: sc.habitatType === 'wildlife' ? 'Rezerwat / Instytut Terenowy' : 'Ogród ZOO (Skaner)',
        country: sc.country,
        region: sc.country,
        sourceSystem: 'Agent Badawczy',
        contactChannel: sc.contactChannel,
        suggestedEndpoint: sc.suggestedEndpoint,
        targetSpecies: sc.targetSpecies,
      });
    }

    for (const conn of connectors) {
      addUnique({
        id: `conn-${conn.id}`,
        name: conn.name,
        entityKind: conn.institutionType === 'wildlife' ? 'Telemetria In-Situ API' : 'Konektor ZOO API',
        country: 'Global / Polska',
        region: 'API Registry',
        sourceSystem: 'Konektory API',
        contactChannel: conn.endpointUrl || 'Wymaga kontaktu o klucz API',
        suggestedEndpoint: conn.endpointUrl,
        targetSpecies: 'Crocodylia Telemetry',
      });
    }

    for (const ce of customEntities) {
      addUnique(ce);
    }

    return Array.from(map.values());
  }, [zooPartnerEntries, scoutDiscoveries, connectors, customEntities]);

  const [batchPurpose, setBatchPurpose] = useState<'api_key_request' | 'zoo_consent' | 'research_foundation'>(
    'api_key_request'
  );
  const [batchLanguage, setBatchLanguage] = useState<OutreachLanguage>('pl_en');
  const [batchTermsNote, setBatchTermsNote] = useState(
    'Zaproszenie globalne DCD: bezpłatny wniosek o klucz API READ-ONLY + zgoda edukacyjno-wizerunkowa + 10–15% wsparcia na ochronę Crocodilia.'
  );
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchResult, setBatchResult] = useState<{
    batchId: string;
    totalPrepared: number;
    documents: BatchGeneratedDocument[];
  } | null>(null);
  const [entityFilter, setEntityFilter] = useState('');

  // Single tailored letter writer
  const [selectedEntityId, setSelectedEntityId] = useState<string>('');
  const [letterOrgName, setLetterOrgName] = useState('ZOO Wrocław · Afrykarium / Herpetarium');
  const [letterOrgType, setLetterOrgType] = useState('Ogród Zoologiczny');
  const [letterCountry, setLetterCountry] = useState('Polska');
  const [letterContact, setLetterContact] = useState('Dział Edukacji i Herpetarium');
  const [letterPurpose, setLetterPurpose] = useState<OutreachRecordType>('api_key_request');
  const [letterLang, setLetterLang] = useState<OutreachLanguage>('pl');
  const [letterSpecies, setLetterSpecies] = useState('Crocodylus niloticus, Gavialis gangeticus');
  const [letterCustomInstr, setLetterCustomInstr] = useState('');
  const [generatingLetter, setGeneratingLetter] = useState(false);
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [letterChecklist, setLetterChecklist] = useState<string[]>([]);
  const [savingLetter, setSavingLetter] = useState(false);

  // Archive filters
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<'all' | OutreachStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSelectEntityForLetter = (entId: string) => {
    setSelectedEntityId(entId);
    const found = allSystemEntities.find((e) => e.id === entId);
    if (!found) return;
    setLetterOrgName(found.name);
    setLetterOrgType(found.entityKind);
    setLetterCountry(found.country);
    setLetterContact(found.contactChannel || 'Sekretariat / Dział Kuratorski');
    setLetterSpecies(found.targetSpecies || 'Crocodylia');
    setLetterLang(found.country.toLowerCase().includes('polsk') ? 'pl' : 'pl_en');
  };

  const handleAddCustomEntity = (e: React.FormEvent) => {
    e.preventDefault();
    if (extraName.trim().length < 2) return;
    const newEnt: UnifiedSystemEntity = {
      id: `custom-${Date.now()}`,
      name: extraName.trim(),
      entityKind: extraKind.trim() || 'Instytucja Partnerska',
      country: extraCountry.trim() || 'Świat',
      region: extraCountry.trim() || 'Świat',
      sourceSystem: 'Dodane ręcznie',
      contactChannel: extraEmail.trim() || extraEndpoint.trim() || 'Sekretariat',
      suggestedEndpoint: extraEndpoint.trim(),
      targetSpecies: extraSpecies.trim() || 'Crocodylia',
    };
    setCustomEntities((prev) => [newEnt, ...prev]);
    setExtraName('');
    setExtraEmail('');
    setExtraEndpoint('');
    pushToast('Dodano podmiot do rejestru wysyłki', newEnt.name, 'success');
  };

  const handleOneClickBatchCreateAndSend = async () => {
    if (allSystemEntities.length === 0) {
      pushToast('Brak podmiotów', 'Dodaj co najmniej jeden podmiot do rejestru.', 'warning');
      return;
    }
    setBatchRunning(true);
    try {
      const payloadEntities = allSystemEntities.slice(0, 60).map((ent) => ({
        id: ent.id,
        name: ent.name,
        entityKind: ent.entityKind,
        country: ent.country,
        region: ent.region,
        contactChannel: ent.contactChannel,
        suggestedEndpoint: ent.suggestedEndpoint,
        targetSpecies: ent.targetSpecies,
      }));

      const res = await fetch('/api/agents/partnership-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entities: payloadEntities,
          documentPurpose: batchPurpose,
          language: batchLanguage,
          sharedTermsNote: batchTermsNote,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        batchId?: string;
        totalPrepared?: number;
        documents?: BatchGeneratedDocument[];
        message?: string;
      };
      if (!res.ok || !data.ok || !data.documents) {
        throw new Error(data.message || 'Nie udało się wygenerować pakietu dokumentacji.');
      }

      // Persist each document in outreachRecords as 'sent'
      for (const docItem of data.documents) {
        await saveOutreachRecord(
          {
            recordType: docItem.recordType,
            organizationName: docItem.organizationName,
            countryScope: docItem.countryScope,
            contactTarget: docItem.contactTarget,
            subject: docItem.subject,
            bodyContent: docItem.bodyContent,
            language: batchLanguage,
            status: 'sent',
            apiKeyStatus: 'requested',
            notes: `Masowa dokumentacja ${data.batchId} · Ref: ${docItem.docRef}`,
          },
          true
        );
      }

      // Mark discovered scout entries as 'contacted'
      for (const sc of scoutDiscoveries) {
        if (sc.status === 'discovered') {
          await updateScoutDiscoveryStatus(sc.id, 'contacted').catch(() => {});
        }
      }

      // Log consolidated summary in Approval Queue & Audit Logs
      await addApprovalQueueItem({
        itemType: 'document_letter',
        channel: 'Dokumentacja',
        title: `Masowa dokumentacja i wysyłka (${data.totalPrepared} podmiotów) · ${data.batchId}`,
        content: `Wygenerowano i zarejestrowano w Archiwum Pism komplet ${data.totalPrepared} wniosków (klucze API READ-ONLY, zgody wizerunkowe ZOO oraz porozumienia z fundacjami i instytutami).`,
        status: 'pending_admin',
      }).catch(() => {});

      await logAuditEvent(
        'BATCH_PARTNERSHIP_DISPATCH',
        'outreachRecords',
        data.batchId || 'batch',
        `Masowo utworzono dokumentację i wysłano wnioski do ${data.totalPrepared} podmiotów.`
      );

      setBatchResult({
        batchId: data.batchId || 'BATCH-DCD',
        totalPrepared: data.totalPrepared || data.documents.length,
        documents: data.documents,
      });

      pushToast(
        'Dokumentacja utworzona i wysłana masowo',
        `Przygotowano i zapisano w archiwum ${data.documents.length} kompletnych dokumentów dla wszystkich podmiotów w systemie.`,
        'success'
      );
    } catch (err) {
      pushToast(
        'Błąd wysyłki masowej',
        err instanceof Error ? err.message : 'Wystąpił problem z przygotowaniem pakietu.',
        'error'
      );
    } finally {
      setBatchRunning(false);
    }
  };

  const handleDownloadBatchHtml = () => {
    if (!batchResult) return;
    const sections = batchResult.documents
      .map(
        (d, i) => `
      <section style="border:1px solid #333;padding:20px;margin-bottom:20px;border-radius:8px;page-break-inside:avoid;">
        <h2 style="margin:0 0 6px 0;font-size:16px;">${i + 1}. ${d.organizationName} (${d.countryScope})</h2>
        <p style="margin:0 0 8px 0;font-size:12px;color:#555;">Ref: ${d.docRef} | Kontakt: ${d.contactTarget}</p>
        <p style="margin:0 0 10px 0;font-weight:bold;">Temat: ${d.subject}</p>
        <pre style="white-space:pre-wrap;font-family:monospace;font-size:12px;background:#f7f7f5;padding:12px;border-radius:6px;">${d.bodyContent}</pre>
      </section>`
      )
      .join('\n');

    const html = `<!doctype html>
<html lang="pl">
<head><meta charset="utf-8"><title>Dokumentacja Partnerska DCD · ${batchResult.batchId}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#111;">
  <h1>DCD · DilloCrocodillo (MTC Grupa) — Kompletna Dokumentacja Partnerska (${batchResult.batchId})</h1>
  <p>Liczba podmiotów: <strong>${batchResult.totalPrepared}</strong> | Data wygenerowania: ${new Date().toLocaleString('pl-PL')}</p>
  <hr/>
  ${sections}
</body>
</html>`;
    downloadTextFile(`DCD_Dokumentacja_${batchResult.batchId}.html`, html, 'text/html;charset=utf-8');
  };

  const handleOpenBatchMailto = () => {
    if (!batchResult) return;
    const emails = Array.from(
      new Set(
        batchResult.documents
          .map((d) => extractFirstEmail(d.contactTarget))
          .filter((e): e is string => Boolean(e))
      )
    );
    const bcc = emails.join(',');
    const subject = encodeURIComponent(
      `[DCD · DilloCrocodillo] Global Partnership, Telemetry API Key & Media Consent (${batchResult.batchId})`
    );
    const body = encodeURIComponent(
      `Szanowni Państwo / Dear Partners,\n\nW imieniu DCD · DilloCrocodillo (MTC Grupa) przesyłamy zaproszenie do programu partnerskiego ochrony rzędu Crocodilia, uzyskania zgody wizerunkowej oraz integracji API (READ-ONLY).\n\nKontakt: Daniel Leśniak | tel. +48 667 040 109 | rec.global2@gmail.com`
    );
    window.location.href = `mailto:?bcc=${encodeURIComponent(bcc)}&subject=${subject}&body=${body}`;
  };

  const handleGenerateSingleLetter = async () => {
    setGeneratingLetter(true);
    try {
      const res = await fetch('/api/agents/partnership-letters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: letterOrgName,
          organizationType: letterOrgType,
          countryScope: letterCountry,
          targetContact: letterContact,
          documentPurpose: letterPurpose,
          language: letterLang,
          targetSpecies: letterSpecies,
          customInstructions: letterCustomInstr,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        letter?: {
          subject: string;
          body: string;
          keyChecklist?: string[];
          recommendedAction?: string;
        };
        message?: string;
      };
      if (!res.ok || !data.ok || !data.letter) {
        throw new Error(data.message || 'Błąd generowania pisma AI.');
      }
      setDraftSubject(data.letter.subject);
      setDraftBody(data.letter.body);
      setLetterChecklist(data.letter.keyChecklist || []);
      pushToast('Wygenerowano pismo AI', letterOrgName, 'success');
    } catch (err) {
      pushToast('Błąd generatora pism', err instanceof Error ? err.message : 'Błąd połączenia', 'error');
    } finally {
      setGeneratingLetter(false);
    }
  };

  const handleSaveSingleLetter = async (status: OutreachStatus) => {
    if (!draftSubject.trim() || !draftBody.trim()) {
      pushToast('Uzupełnij pismo', 'Najpierw wygeneruj lub wpisz temat oraz treść dokumentu.', 'warning');
      return;
    }
    setSavingLetter(true);
    try {
      const saved = await saveOutreachRecord(
        {
          recordType: letterPurpose,
          organizationName: letterOrgName,
          countryScope: letterCountry,
          contactTarget: letterContact,
          subject: draftSubject,
          bodyContent: draftBody,
          language: letterLang,
          status,
          apiKeyStatus: letterPurpose === 'api_key_request' ? (status === 'sent' ? 'requested' : 'pending') : undefined,
        },
        true
      );
      pushToast(
        status === 'sent' ? 'Zapisano jako wysłane' : 'Zapisano szkic dokumentu',
        `${saved.organizationName} (${saved.subject.slice(0, 42)}...)`,
        'success'
      );
    } finally {
      setSavingLetter(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 2. AGENT PRAWO, KSIĘGOWOŚĆ, STRATEGIA & CODZIENNY SKANER
  // ---------------------------------------------------------------------------
  const [lastDailyRunDate, setLastDailyRunDate] = useState<string>(() => {
    try {
      return localStorage.getItem(DAILY_SYNC_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const todayStr = new Date().toISOString().slice(0, 10);
  const checkedToday = lastDailyRunDate === todayStr;

  const [dailyScope, setDailyScope] = useState('Global + Polska: nowe osobniki, ZOO, ośrodki badawcze i fundacje');
  const [runningDailySync, setRunningDailySync] = useState(false);
  const [dailySyncReport, setDailySyncReport] = useState('');
  const [discoveredSpecimens, setDiscoveredSpecimens] = useState<DailySyncSpecimen[]>([]);
  const [discoveredInstitutions, setDiscoveredInstitutions] = useState<DailySyncInstitution[]>([]);
  const [addedSpecimenCodes, setAddedSpecimenCodes] = useState<Record<string, true>>({});
  const [sentInstNames, setSentInstNames] = useState<Record<string, true>>({});

  const [businessForm, setBusinessForm] = useState(
    'Działalność nierejestrowana PL (limit 10 000 PLN / kwartał) + przygotowanie do JDG'
  );
  const [legalQuestionFocus, setLegalQuestionFocus] = useState(
    'Ochrona prawna zdjęć ZOO, rozliczanie datków BLIK vs sprzedaż odzieży NFC oraz podział budżetu reklamowego'
  );
  const [runningLegalAgent, setRunningLegalAgent] = useState(false);
  const [legalBrief, setLegalBrief] = useState<LegalAccountingBrief | null>(null);

  const totalRevenuePln = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + o.totalPln, 0),
    [orders]
  );
  const activeProductsCount = useMemo(() => products.filter((p) => p.isActive).length, [products]);

  const handleRunDailySync = async () => {
    setRunningDailySync(true);
    try {
      const existingCodes = reptiles.map((r) => r.code);
      const res = await fetch('/api/agents/daily-discovery-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: dailyScope, existingCodes }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        dailySyncReport?: string;
        newSpecimens?: DailySyncSpecimen[];
        newInstitutions?: DailySyncInstitution[];
        message?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.message || 'Codzienny skaner nie zwrócił raportu.');
      }
      setDailySyncReport(data.dailySyncReport || '');
      setDiscoveredSpecimens(data.newSpecimens || []);
      setDiscoveredInstitutions(data.newInstitutions || []);
      setLastDailyRunDate(todayStr);
      try {
        localStorage.setItem(DAILY_SYNC_STORAGE_KEY, todayStr);
      } catch {
        // Ignore storage error
      }
      pushToast(
        'Codzienny skan globalny zakończony',
        `Znaleziono ${data.newSpecimens?.length || 0} nowych osobników oraz ${data.newInstitutions?.length || 0} instytucji.`,
        'success'
      );
    } catch (err) {
      pushToast('Błąd codziennego skanera', err instanceof Error ? err.message : 'Błąd sieci', 'error');
    } finally {
      setRunningDailySync(false);
    }
  };

  const handleImportSpecimenToMap = async (spec: DailySyncSpecimen) => {
    const validGroup: SpeciesGroup =
      spec.speciesGroup === 'kajmany' || spec.speciesGroup === 'aligatory' || spec.speciesGroup === 'gawiale'
        ? spec.speciesGroup
        : 'krokodyle';
    const validCites: CitesStatus =
      spec.citesStatus === 'CITES I' ||
      spec.citesStatus === 'CITES II' ||
      spec.citesStatus === 'IUCN CR' ||
      spec.citesStatus === 'IUCN VU' ||
      spec.citesStatus === 'IUCN LC'
        ? spec.citesStatus
        : 'CITES II';
    const habitat = spec.habitatType === 'in-situ' ? 'in-situ' : 'ex-situ';
    const microchipId = `ISO-900-${Math.floor(100000000 + Math.random() * 899999999)}`;

    await saveReptile(
      {
        id: '',
        code: spec.code.toUpperCase().slice(0, 32),
        name: spec.name.slice(0, 80),
        speciesPl: spec.speciesPl.slice(0, 100),
        speciesLatin: spec.speciesLatin.slice(0, 100),
        speciesGroup: validGroup,
        habitatType: habitat,
        institutionName: spec.institutionName.slice(0, 140),
        connectorId: connectors[0]?.id || 'conn-species360-eu',
        country: spec.country.slice(0, 60),
        regionLabel: spec.regionLabel.slice(0, 100),
        lat: Number(spec.lat) || 51.1,
        lng: Number(spec.lng) || 17.07,
        isSensitive: habitat === 'in-situ' || validCites === 'CITES I' || validCites === 'IUCN CR',
        citesStatus: validCites,
        microchipId,
        delayHours: habitat === 'in-situ' ? 72 : 0,
        shortSummary: spec.shortSummary.slice(0, 280),
        isPublic: true,
        sandboxImageUrl: ASSETS.heroCroc,
        vitalityScore: 92,
        powerScore: 88,
        agilityScore: 84,
        speedScore: 85,
        guardianProfitSharePct: 12,
        supportCounterPln: 0,
      },
      true
    );

    await saveMediaLicense(
      {
        id: '',
        title: `Wpis skanera dziennego · ${spec.name} (${spec.institutionName})`,
        sourceProvider: 'ZOO_Partner',
        licenseType: 'Licencja edukacyjna / weryfikacja partnerska',
        attributionAuthor: spec.institutionName.slice(0, 120),
        consentDocRef: `SCAN-${todayStr}-${spec.code}`,
        validUntil: '2029-12-31',
        attributionRequired: true,
        linkedReptileCode: spec.code,
      },
      true
    ).catch(() => {});

    setAddedSpecimenCodes((prev) => ({ ...prev, [spec.code]: true }));
  };

  const handleInviteDiscoveredInstitution = async (inst: DailySyncInstitution) => {
    // Also add to in-memory registry so batch send can include it too
    setCustomEntities((prev) => [
      {
        id: `scan-inst-${Date.now()}`,
        name: inst.institutionName,
        entityKind: inst.habitatType === 'wildlife' ? 'Rezerwat / Ośrodek Badawczy' : 'Ogród ZOO (Dzienny Skaner)',
        country: inst.country,
        region: inst.country,
        sourceSystem: 'Dzienny Skaner',
        contactChannel: inst.contactChannel,
        suggestedEndpoint: inst.suggestedEndpoint,
        targetSpecies: inst.targetSpecies,
      },
      ...prev,
    ]);

    const subject = `[DCD-${todayStr}] Zaproszenie partnerskie & Wniosek o klucz API — ${inst.institutionName}`;
    const body = `Adresat: ${inst.institutionName} (${inst.country})\nKanał: ${inst.contactChannel}\nEndpoint: ${inst.suggestedEndpoint}\n\nW imieniu DCD · DilloCrocodillo zapraszamy do programu partnerskiego ochrony gatunków (${inst.targetSpecies}), integracji API READ-ONLY oraz objęcia osobników wsparciem patronackim 10–15%.\n\nDaniel Leśniak · tel. +48 667 040 109`;

    await saveOutreachRecord(
      {
        recordType: inst.habitatType === 'wildlife' ? 'research_foundation' : 'api_key_request',
        organizationName: inst.institutionName,
        countryScope: inst.country,
        contactTarget: inst.contactChannel,
        subject,
        bodyContent: body,
        language: inst.country.toLowerCase().includes('polsk') ? 'pl' : 'pl_en',
        status: 'sent',
        apiKeyStatus: 'requested',
        notes: inst.apiReadinessNote.slice(0, 480),
      },
      true
    );
    setSentInstNames((prev) => ({ ...prev, [inst.institutionName]: true }));
    pushToast('Wysłano i zapisano w Archiwum Pism', inst.institutionName, 'success');
  };

  const handleRunLegalAccountingStrategy = async () => {
    setRunningLegalAgent(true);
    try {
      const res = await fetch('/api/agents/legal-accounting-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ordersRevenuePln: totalRevenuePln,
          ordersCount: orders.length,
          activeProductsCount,
          reptilesCount: reptiles.length,
          mediaLicensesCount: mediaLicenses.length,
          businessForm,
          questionFocus: legalQuestionFocus,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        brief?: LegalAccountingBrief;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.brief) {
        throw new Error(data.message || 'Błąd agenta Prawo & Księgowość.');
      }
      setLegalBrief(data.brief);
      pushToast('Analiza Prawo, Księgowość & Strategia gotowa', undefined, 'success');
    } catch (err) {
      pushToast('Błąd analizy', err instanceof Error ? err.message : 'Błąd sieci', 'error');
    } finally {
      setRunningLegalAgent(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 3. AGENT REKLAMA, PARTNERZY & SPONSORZY
  // ---------------------------------------------------------------------------
  const [adIndustry, setAdIndustry] = useState('Outdoor, Militaria Tactical, Odzież Konopna & Web3 Conservation');
  const [adAudience, setAdAudience] = useState('Kolekcjonerzy NFC, fani streetwearu, miłośnicy krokodyli i ZOO');
  const [adBudgetPln, setAdBudgetPln] = useState(2500);
  const [adFlagshipOffer, setAdFlagshipOffer] = useState('Bluza Heavyweight DCD + Karta Phygital NFC DPP');
  const [runningAdsAgent, setRunningAdsAgent] = useState(false);
  const [adsPlan, setAdsPlan] = useState<AdsSponsorsPlan | null>(null);

  const handleRunAdsSponsorsAgent = async () => {
    setRunningAdsAgent(true);
    try {
      const res = await fetch('/api/agents/ads-partners-sponsors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focusIndustry: adIndustry,
          targetAudience: adAudience,
          budgetPln: adBudgetPln,
          flagshipOffer: adFlagshipOffer,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        plan?: AdsSponsorsPlan;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.plan) {
        throw new Error(data.message || 'Błąd agenta reklamy i sponsorów.');
      }
      setAdsPlan(data.plan);
      pushToast('Wygenerowano plan reklamowy i pakiety sponsorskie', undefined, 'success');
    } catch (err) {
      pushToast('Błąd agenta reklamowego', err instanceof Error ? err.message : 'Błąd sieci', 'error');
    } finally {
      setRunningAdsAgent(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 4. ASYSTENT AI EDYCJI STRON, GRAFIK I INTERFEJSU
  // ---------------------------------------------------------------------------
  const [siteDraft, setSiteDraft] = useState<Omit<SiteInterfaceConfig, 'id' | 'updatedAt' | 'updatedBy'>>({
    isPublic: siteConfig.isPublic,
    heroTitle: siteConfig.heroTitle,
    heroImageUrl: siteConfig.heroImageUrl,
    heroPrimaryCtaLabel: siteConfig.heroPrimaryCtaLabel,
    heroSecondaryCtaLabel: siteConfig.heroSecondaryCtaLabel,
    marketplaceTitle: siteConfig.marketplaceTitle,
    phygitalHeading: siteConfig.phygitalHeading,
    phygitalSubtitle: siteConfig.phygitalSubtitle,
    aboutHeadline: siteConfig.aboutHeadline,
    aboutLead: siteConfig.aboutLead,
    promoBannerText: siteConfig.promoBannerText,
    showPromoBanner: siteConfig.showPromoBanner,
    accentColorHex: siteConfig.accentColorHex,
    cardRadiusPx: siteConfig.cardRadiusPx,
    heroHeightMode: siteConfig.heroHeightMode,
  });

  useEffect(() => {
    setSiteDraft({
      isPublic: siteConfig.isPublic,
      heroTitle: siteConfig.heroTitle,
      heroImageUrl: siteConfig.heroImageUrl,
      heroPrimaryCtaLabel: siteConfig.heroPrimaryCtaLabel,
      heroSecondaryCtaLabel: siteConfig.heroSecondaryCtaLabel,
      marketplaceTitle: siteConfig.marketplaceTitle,
      phygitalHeading: siteConfig.phygitalHeading,
      phygitalSubtitle: siteConfig.phygitalSubtitle,
      aboutHeadline: siteConfig.aboutHeadline,
      aboutLead: siteConfig.aboutLead,
      promoBannerText: siteConfig.promoBannerText,
      showPromoBanner: siteConfig.showPromoBanner,
      accentColorHex: siteConfig.accentColorHex,
      cardRadiusPx: siteConfig.cardRadiusPx,
      heroHeightMode: siteConfig.heroHeightMode,
    });
  }, [siteConfig]);

  const [uiInstruction, setUiInstruction] = useState('');
  const [runningUiAi, setRunningUiAi] = useState(false);
  const [uiAiExplanation, setUiAiExplanation] = useState('');
  const [uiGraphicPrompt, setUiGraphicPrompt] = useState('');
  const [generatingHeroGfx, setGeneratingHeroGfx] = useState(false);
  const [publishingSite, setPublishingSite] = useState(false);

  const handleRunSiteInterfaceAi = async () => {
    if (uiInstruction.trim().length < 3) {
      pushToast('Wpisz polecenie', 'Opisz co AI ma zmienić w treściach, grafikach lub interfejsie.', 'warning');
      return;
    }
    setRunningUiAi(true);
    try {
      const res = await fetch('/api/agents/site-interface-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: uiInstruction,
          currentConfig: siteDraft,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        proposal?: {
          explanation: string;
          graphicPrompt?: string;
          patch: Partial<SiteInterfaceConfig>;
        };
        message?: string;
      };
      if (!res.ok || !data.ok || !data.proposal) {
        throw new Error(data.message || 'Asystent AI nie zwrócił propozycji zmian.');
      }
      const p = data.proposal.patch || {};
      setSiteDraft((prev) => ({
        ...prev,
        ...p,
        heroHeightMode:
          p.heroHeightMode === 'compact' || p.heroHeightMode === 'tall' || p.heroHeightMode === 'standard'
            ? p.heroHeightMode
            : prev.heroHeightMode,
        cardRadiusPx:
          typeof p.cardRadiusPx === 'number'
            ? Math.max(4, Math.min(24, Math.round(p.cardRadiusPx)))
            : prev.cardRadiusPx,
      }));
      setUiAiExplanation(data.proposal.explanation);
      if (data.proposal.graphicPrompt) setUiGraphicPrompt(data.proposal.graphicPrompt);
      pushToast('Wczytano propozycję AI do podglądu', 'Sprawdź pola poniżej i kliknij „Zapisz i opublikuj na żywo”.', 'info');
    } catch (err) {
      pushToast('Błąd asystenta UI AI', err instanceof Error ? err.message : 'Błąd sieci', 'error');
    } finally {
      setRunningUiAi(false);
    }
  };

  const handleGenerateHeroGraphicAi = async () => {
    const promptToUse =
      uiGraphicPrompt.trim() ||
      `Mroczna taktyczna ilustracja krokodyla nilowego w świetle zachodu słońca, tło banera DCD DilloCrocodillo, ${siteDraft.heroTitle}`;
    setGeneratingHeroGfx(true);
    try {
      const res = await fetch('/api/ai/fashion-graphic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'text_to_graphic',
          prompt: promptToUse,
          garmentTarget: 'hero_banner',
          stylePreset: 'tactical_stencil',
          aspectRatio: '4:3',
          brandColors: {
            primary: '#0B0A07',
            secondary: '#E4CA86',
            accent: siteDraft.accentColorHex,
          },
        }),
      });
      const data = (await res.json()) as { ok: boolean; imageUrl?: string; message?: string };
      if (!res.ok || !data.ok || !data.imageUrl) {
        throw new Error(data.message || 'Nie udało się wygenerować grafiki Hero.');
      }
      setSiteDraft((prev) => ({ ...prev, heroImageUrl: data.imageUrl! }));
      pushToast('Wygenerowano nową grafikę Hero', 'Kliknij „Zapisz i opublikuj na żywo”, aby ustawić ją na stronie.', 'success');
    } catch (err) {
      pushToast('Błąd generowania grafiki', err instanceof Error ? err.message : 'Błąd sieci', 'error');
    } finally {
      setGeneratingHeroGfx(false);
    }
  };

  const handlePublishSiteDraft = async () => {
    setPublishingSite(true);
    try {
      await saveSiteConfig(siteDraft);
    } finally {
      setPublishingSite(false);
    }
  };

  const filteredEntities = useMemo(() => {
    const q = entityFilter.trim().toLowerCase();
    if (!q) return allSystemEntities;
    return allSystemEntities.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.country.toLowerCase().includes(q) ||
        e.entityKind.toLowerCase().includes(q) ||
        e.targetSpecies.toLowerCase().includes(q)
    );
  }, [allSystemEntities, entityFilter]);

  const filteredArchive = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    return outreachRecords.filter((rec) => {
      if (archiveStatusFilter !== 'all' && rec.status !== archiveStatusFilter) return false;
      if (!q) return true;
      return (
        rec.organizationName.toLowerCase().includes(q) ||
        rec.subject.toLowerCase().includes(q) ||
        rec.countryScope.toLowerCase().includes(q)
      );
    });
  }, [outreachRecords, archiveSearch, archiveStatusFilter]);

  const zooCount = allSystemEntities.filter((e) => e.entityKind.toLowerCase().includes('zoo')).length;
  const researchCount = allSystemEntities.filter(
    (e) =>
      e.entityKind.toLowerCase().includes('instytut') ||
      e.entityKind.toLowerCase().includes('fundacj') ||
      e.entityKind.toLowerCase().includes('rezerwat') ||
      e.entityKind.toLowerCase().includes('baza')
  ).length;

  return (
    <div className="space-y-6">
      {/* Header & Single-line Navigation */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#332C1D] pb-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#E4CA86]">
              DCD · Centrum Agentów Strategicznych i Edycji AI
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#F5EFE0]">
              Partnerstwa Globalne ZOO, Prawo &amp; Księgowość, Reklama, Edytor AI Strony
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#B4AA8C] tabular-nums">
            <span>{allSystemEntities.length} podmiotów w systemach</span>
            <span aria-hidden="true">·</span>
            <span>{outreachRecords.length} pism w archiwum</span>
            <span aria-hidden="true">·</span>
            <span className={checkedToday ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {checkedToday ? 'Skan dzienny: aktualny' : 'Skan dzienny: oczekuje'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'partnership', label: 'Agent Partnerski & Masowa Wysyłka', icon: Handshake },
              { id: 'legal_daily', label: 'Prawo, Księgowość & Codzienny Skaner', icon: Scale },
              { id: 'ads_sponsors', label: 'Reklama, Partnerzy & Sponsorzy', icon: Megaphone },
              { id: 'site_ai_editor', label: 'Edytor AI Strony, Grafik i UI', icon: LayoutTemplate },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = suiteTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSuiteTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#DFB85B] text-[#0B0A07]'
                    : 'bg-[#0F0D09] border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: AGENT PARTNERSKI & MASOWA WYSYŁKA 1 KLIKNIĘCIEM                */}
      {/* ===================================================================== */}
      {suiteTab === 'partnership' && (
        <div className="space-y-6">
          {/* Metrics Strip */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 border border-[#332C1D] rounded-xl bg-[#15120C] divide-y lg:divide-y-0 lg:divide-x divide-[#332C1D] tabular-nums">
            <div className="p-4">
              <dt className="text-xs text-[#9A8F73]">Wszystkie podmioty w systemach</dt>
              <dd className="font-mono text-2xl font-semibold text-[#F5EFE0] mt-1">
                {allSystemEntities.length}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-xs text-[#9A8F73]">Ogrody ZOO (PL i Świat)</dt>
              <dd className="font-mono text-2xl font-semibold text-[#DFB85B] mt-1">{zooCount}</dd>
            </div>
            <div className="p-4">
              <dt className="text-xs text-[#9A8F73]">Instytuty, Fundacje &amp; Bazy</dt>
              <dd className="font-mono text-2xl font-semibold text-[#F5EFE0] mt-1">{researchCount}</dd>
            </div>
            <div className="p-4">
              <dt className="text-xs text-[#9A8F73]">Wysłane / Aktywne dokumenty</dt>
              <dd className="font-mono text-2xl font-semibold text-emerald-400 mt-1">
                {outreachRecords.filter((r) => r.status !== 'draft').length}
              </dd>
            </div>
          </dl>

          {/* SINGLE ONE-CLICK TILE: CREATE DOCUMENTATION & SEND TO ALL SYSTEM ENTITIES */}
          <div className="bg-[#15120C] border-2 border-[#DFB85B]/75 rounded-xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#DFB85B]">
                  Kafelek Zbiorczej Dokumentacji i Wysyłki Globalnej
                </p>
                <h3 className="text-lg font-semibold text-[#F5EFE0]">
                  Utwórz pełną dokumentację i wyślij do wszystkich podmiotów znalezionych w systemach
                </h3>
                <p className="text-xs text-[#B4AA8C] leading-relaxed">
                  Jednym kliknięciem agregujesz wszystkie ogrody ZOO (Polska i świat), instytuty badawcze,
                  fundacje, rezerwaty ze skanera oraz konektory API ({allSystemEntities.length} podmiotów),
                  generujesz imienne wnioski o zgodę i klucze API, zapisujesz komplet w Archiwum Pism oraz
                  pobierasz paczkę dokumentów do wysyłki.
                </p>
              </div>

              <button
                type="button"
                disabled={batchRunning}
                onClick={() => void handleOneClickBatchCreateAndSend()}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {batchRunning
                  ? 'Tworzenie dokumentacji i wysyłka...'
                  : `Utwórz dokumentację i wyślij do wszystkich (${allSystemEntities.length})`}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs border-t border-[#332C1D] pt-4">
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Zakres wniosków masowych</label>
                <select
                  value={batchPurpose}
                  onChange={(e) =>
                    setBatchPurpose(
                      e.target.value as 'api_key_request' | 'zoo_consent' | 'research_foundation'
                    )
                  }
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  <option value="api_key_request">Klucz API (READ-ONLY) + Zgoda wizerunkowa</option>
                  <option value="zoo_consent">Zgoda na publikację osobników i zdjęć ZOO</option>
                  <option value="research_foundation">Partnerstwo Naukowo-Badawcze / Fundacja</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Język dokumentacji</label>
                <select
                  value={batchLanguage}
                  onChange={(e) => setBatchLanguage(e.target.value as OutreachLanguage)}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  <option value="pl_en">Automatycznie: Polski (PL) / Angielski (Świat)</option>
                  <option value="pl">Wyłącznie Polski</option>
                  <option value="en">Wyłącznie English Global</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Wspólna klauzula dokumentacyjna</label>
                <input
                  value={batchTermsNote}
                  onChange={(e) => setBatchTermsNote(e.target.value)}
                  maxLength={260}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
            </div>

            {batchResult && (
              <div className="bg-[#0F0D09] border border-[#4D422B] rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Pakiet {batchResult.batchId}: utworzono i zapisano {batchResult.totalPrepared} dokumentów.
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadBatchHtml}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Pobierz pełną dokumentację (.html)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `DCD_Manifest_${batchResult.batchId}.json`,
                          JSON.stringify(batchResult, null, 2),
                          'application/json'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenBatchMailto}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Otwórz zbiorczy e-mail (BCC)
                    </button>
                  </div>
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-[#332C1D]/60 text-xs">
                  {batchResult.documents.map((docItem) => (
                    <div key={docItem.docRef} className="py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[#F5EFE0] truncate">
                          {docItem.docRef} · {docItem.organizationName}
                        </p>
                        <p className="text-[11px] text-[#9A8F73] truncate">
                          {docItem.countryScope} · {docItem.contactTarget}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-400 shrink-0">Zapisano · Sent</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Grid: Left = Registry of All System Entities + Add New; Right = Individual Letter Writer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Entity Registry */}
            <div className="lg:col-span-5 bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#DFB85B]" />
                  <span>Podmioty wykryte w systemach ({filteredEntities.length})</span>
                </h3>
              </div>

              <input
                value={entityFilter}
                onChange={(e) => setEntityFilter(e.target.value)}
                placeholder="Szukaj ZOO, kraju, fundacji, gatunku..."
                className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {filteredEntities.map((ent) => (
                  <button
                    key={ent.id}
                    type="button"
                    onClick={() => handleSelectEntityForLetter(ent.id)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                      selectedEntityId === ent.id
                        ? 'bg-[#1E1A11] border-[#DFB85B]'
                        : 'bg-[#0F0D09] border-[#332C1D] hover:border-[#4D422B]'
                    }`}
                  >
                    <p className="font-semibold text-[#F5EFE0] truncate">{ent.name}</p>
                    <p className="text-[11px] text-[#B4AA8C] mt-0.5 truncate">
                      {ent.entityKind} · {ent.country} · {ent.sourceSystem}
                    </p>
                    <p className="text-[10px] text-[#9A8F73] mt-0.5 truncate">{ent.targetSpecies}</p>
                  </button>
                ))}
              </div>

              {/* Add extra institution */}
              <form onSubmit={handleAddCustomEntity} className="border-t border-[#332C1D] pt-4 space-y-2.5 text-xs">
                <p className="font-semibold text-[#E4CA86]">Dodaj nowy ogród, instytut lub fundację</p>
                <input
                  required
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  placeholder="Nazwa instytucji / fundacji"
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={extraKind}
                    onChange={(e) => setExtraKind(e.target.value)}
                    placeholder="Typ (np. Fundacja)"
                    className="px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                  <input
                    value={extraCountry}
                    onChange={(e) => setExtraCountry(e.target.value)}
                    placeholder="Kraj / Region"
                    className="px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={extraEmail}
                    onChange={(e) => setExtraEmail(e.target.value)}
                    placeholder="E-mail / kontakt"
                    className="px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                  <input
                    value={extraSpecies}
                    onChange={(e) => setExtraSpecies(e.target.value)}
                    placeholder="Gatunki"
                    className="px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <input
                  value={extraEndpoint}
                  onChange={(e) => setExtraEndpoint(e.target.value)}
                  placeholder="URL / endpoint API (opcjonalnie)"
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold rounded-lg border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Dopisz podmiot do listy wysyłki
                </button>
              </form>
            </div>

            {/* Individual Letter Generator & Editor */}
            <div className="lg:col-span-7 bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#DFB85B]" />
                  <span>Kreator Pism, Wniosków o Klucze API i Zgód</span>
                </h3>
                <button
                  type="button"
                  disabled={generatingLetter}
                  onClick={() => void handleGenerateSingleLetter()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generatingLetter ? 'Pisanie pisma AI...' : 'Napisz pismo z AI'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Adresat (ZOO / Instytut / Fundacja)</label>
                  <input
                    value={letterOrgName}
                    onChange={(e) => setLetterOrgName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Typ instytucji</label>
                  <input
                    value={letterOrgType}
                    onChange={(e) => setLetterOrgType(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Kraj / Zasięg</label>
                  <input
                    value={letterCountry}
                    onChange={(e) => setLetterCountry(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Adresat / E-mail / Kanał</label>
                  <input
                    value={letterContact}
                    onChange={(e) => setLetterContact(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Rodzaj dokumentu</label>
                  <select
                    value={letterPurpose}
                    onChange={(e) => setLetterPurpose(e.target.value as OutreachRecordType)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  >
                    <option value="api_key_request">Wniosek o klucz API &amp; integrację danych</option>
                    <option value="zoo_consent">Zgoda wizerunkowa i edukacyjna ZOO</option>
                    <option value="research_foundation">Partnerstwo z Fundacją / Instytutem Badawczym</option>
                    <option value="sponsor_partner">Zaproszenie Partnerskie / Sponsoring</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Język pisma</label>
                  <select
                    value={letterLang}
                    onChange={(e) => setLetterLang(e.target.value as OutreachLanguage)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  >
                    <option value="pl">Polski (PL)</option>
                    <option value="en">Angielski (EN Global)</option>
                    <option value="pl_en">Dwujęzyczny (PL + EN)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Gatunki objęte współpracą</label>
                  <input
                    value={letterSpecies}
                    onChange={(e) => setLetterSpecies(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Dodatkowe wytyczne do AI</label>
                  <input
                    value={letterCustomInstr}
                    onChange={(e) => setLetterCustomInstr(e.target.value)}
                    placeholder="np. prośba o dostęp do kamery live lub wymianę próbek"
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-[#332C1D] pt-4">
                <label className="text-[#B4AA8C] block">Temat listu / wniosku</label>
                <input
                  value={draftSubject}
                  onChange={(e) => setDraftSubject(e.target.value)}
                  placeholder="Kliknij „Napisz pismo z AI” lub wpisz własny temat..."
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] font-medium"
                />
                <label className="text-[#B4AA8C] block pt-1">Treść dokumentu</label>
                <textarea
                  rows={10}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Wygenerowana treść oficjalnego wniosku gotowa do edycji i wysłania..."
                  className="w-full px-3 py-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] leading-relaxed font-mono text-[11px]"
                />
              </div>

              {letterChecklist.length > 0 && (
                <div className="bg-[#0F0D09] border border-[#332C1D] rounded-lg p-3 space-y-1">
                  <p className="text-[11px] font-semibold text-[#E4CA86]">Kluczowe elementy zawarte w piśmie:</p>
                  {letterChecklist.map((item, i) => (
                    <p key={i} className="text-[11px] text-[#B4AA8C]">
                      • {item}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingLetter}
                  onClick={() => void handleSaveSingleLetter('sent')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Zapisz i oznacz jako Wysłane
                </button>
                <button
                  type="button"
                  disabled={savingLetter}
                  onClick={() => void handleSaveSingleLetter('draft')}
                  className="px-3.5 py-2 font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  Zapisz szkic
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const email = extractFirstEmail(letterContact) || '';
                    window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
                      draftSubject
                    )}&body=${encodeURIComponent(draftBody)}`;
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium rounded-lg border border-[#332C1D] text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Wyślij e-mail
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `Pismo_${letterOrgName.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 32)}.txt`,
                      `${draftSubject}\n\n${draftBody}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 font-medium rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Pobierz .TXT
                </button>
              </div>
            </div>
          </div>

          {/* Outreach Records Archive */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#332C1D] pb-4">
              <h3 className="text-base font-semibold text-[#F5EFE0]">
                Archiwum Pism, Zgód i Wniosków o Klucze API ({filteredArchive.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  value={archiveSearch}
                  onChange={(e) => setArchiveSearch(e.target.value)}
                  placeholder="Filtruj po nazwie / kraju..."
                  className="px-3 py-1.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
                <select
                  value={archiveStatusFilter}
                  onChange={(e) => setArchiveStatusFilter(e.target.value as 'all' | OutreachStatus)}
                  className="px-3 py-1.5 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  <option value="all">Wszystkie statusy</option>
                  {(Object.keys(STATUS_LABELS) as OutreachStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredArchive.length === 0 ? (
              <p className="text-xs text-[#9A8F73] py-6 text-center">
                Brak zapisanych dokumentów. Użyj kafelka masowej wysyłki powyżej lub wygeneruj pismo AI.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredArchive.map((rec: OutreachRecord) => (
                  <div
                    key={rec.id}
                    className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#F5EFE0]">
                          {rec.organizationName}{' '}
                          <span className="font-normal text-[#B4AA8C]">· {rec.countryScope}</span>
                        </p>
                        <p className="text-[11px] text-[#E4CA86]">
                          {RECORD_TYPE_LABELS[rec.recordType]} · {rec.subject}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={rec.status}
                          onChange={(e) =>
                            void updateOutreachStatus(rec, e.target.value as OutreachStatus)
                          }
                          className="px-2.5 py-1 bg-[#15120C] border border-[#332C1D] rounded text-[#F5EFE0]"
                        >
                          {(Object.keys(STATUS_LABELS) as OutreachStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                        <select
                          value={rec.apiKeyStatus || 'requested'}
                          onChange={(e) =>
                            void updateOutreachStatus(rec, rec.status, e.target.value)
                          }
                          className="px-2.5 py-1 bg-[#15120C] border border-[#332C1D] rounded text-[#B4AA8C]"
                        >
                          <option value="pending">Klucz: oczekuje</option>
                          <option value="requested">Klucz: zawnioskowany</option>
                          <option value="received_sandbox">Klucz: sandbox</option>
                          <option value="active">Klucz: aktywny</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(`${rec.subject}\n\n${rec.bodyContent}`);
                            setCopiedId(rec.id);
                            window.setTimeout(() => setCopiedId(null), 2000);
                          }}
                          className="p-1.5 rounded border border-[#332C1D] text-[#B4AA8C] hover:text-[#DFB85B] cursor-pointer"
                          title="Kopiuj treść"
                        >
                          {copiedId === rec.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `${rec.organizationName.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 28)}.txt`,
                              `${rec.subject}\n\n${rec.bodyContent}`
                            )
                          }
                          className="p-1.5 rounded border border-[#332C1D] text-[#B4AA8C] hover:text-[#DFB85B] cursor-pointer"
                          title="Pobierz .TXT"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteOutreachRecord(rec.id)}
                          className="p-1.5 rounded border border-red-900/50 text-red-400 hover:bg-red-950/40 cursor-pointer"
                          title="Usuń z archiwum"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#9A8F73] line-clamp-2 whitespace-pre-line">
                      {rec.bodyContent}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: PRAWO, KSIĘGOWOŚĆ, STRATEGIA & CODZIENNY SKANER OSOBNIKÓW/ZOO  */}
      {/* ===================================================================== */}
      {suiteTab === 'legal_daily' && (
        <div className="space-y-6">
          {/* 2A. Codzienny Skaner i Aktualizator Globalny */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#332C1D] pb-4">
              <div className="space-y-1">
                <p className="font-mono text-xs text-[#E4CA86]">
                  Codzienna Aktualizacja AI · Ostatnie sprawdzenie: {lastDailyRunDate || 'jeszcze nie uruchomiono dzisiaj'}
                </p>
                <h3 className="text-lg font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <Radar className="w-4 h-4 text-[#DFB85B]" />
                  <span>Codzienny Skaner Nowych Osobników, Ogrodów ZOO i Ośrodków Badawczych</span>
                </h3>
              </div>

              <button
                type="button"
                disabled={runningDailySync}
                onClick={() => void handleRunDailySync()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe2 className="w-4 h-4" />
                {runningDailySync ? 'Skanowanie globalne...' : 'Sprawdź dzisiaj nowe osobniki i ośrodki'}
              </button>
            </div>

            <div className="space-y-1 text-xs">
              <label className="text-[#B4AA8C]">Zakres codziennego przeszukiwania AI</label>
              <input
                value={dailyScope}
                onChange={(e) => setDailyScope(e.target.value)}
                className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>

            {dailySyncReport && (
              <div className="bg-[#0F0D09] border border-[#4D422B] rounded-lg p-4 text-xs text-[#D6CAA8] leading-relaxed">
                {dailySyncReport}
              </div>
            )}

            {(discoveredSpecimens.length > 0 || discoveredInstitutions.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* New Specimens */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-[#F5EFE0]">
                    Wykryte nowe osobniki ({discoveredSpecimens.length})
                  </h4>
                  {discoveredSpecimens.map((spec) => {
                    const alreadyAdded = Boolean(addedSpecimenCodes[spec.code]);
                    return (
                      <div
                        key={spec.code}
                        className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#F5EFE0]">
                              {spec.name} <span className="font-mono text-[#DFB85B]">({spec.code})</span>
                            </p>
                            <p className="text-[11px] text-[#B4AA8C]">
                              {spec.speciesPl} (<em>{spec.speciesLatin}</em>) · {spec.citesStatus}
                            </p>
                          </div>
                          <span className="text-[11px] text-[#E4CA86] shrink-0">{spec.habitatType}</span>
                        </div>
                        <p className="text-[11px] text-[#9A8F73]">
                          {spec.institutionName} · {spec.country}
                        </p>
                        <p className="text-[11px] text-[#D6CAA8] leading-relaxed">{spec.shortSummary}</p>
                        <button
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => void handleImportSpecimenToMap(spec)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {alreadyAdded ? 'Dodano na mapę live' : 'Dodaj osobnika na mapę live'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* New Institutions */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-[#F5EFE0]">
                    Nowe ogrody, fundacje i ośrodki badawcze ({discoveredInstitutions.length})
                  </h4>
                  {discoveredInstitutions.map((inst) => {
                    const invited = Boolean(sentInstNames[inst.institutionName]);
                    return (
                      <div
                        key={inst.institutionName}
                        className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2 text-xs"
                      >
                        <p className="font-semibold text-[#F5EFE0]">{inst.institutionName}</p>
                        <p className="text-[11px] text-[#E4CA86]">
                          {inst.country} · {inst.targetSpecies}
                        </p>
                        <p className="text-[11px] text-[#B4AA8C] leading-relaxed">{inst.apiReadinessNote}</p>
                        <p className="font-mono text-[10px] text-[#9A8F73] truncate">
                          {inst.contactChannel} · {inst.suggestedEndpoint}
                        </p>
                        <button
                          type="button"
                          disabled={invited}
                          onClick={() => void handleInviteDiscoveredInstitution(inst)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] disabled:opacity-45 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {invited ? 'Wysłano wniosek i zapisano' : 'Wyślij wniosek & dopisz do bazy'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2B. Agent Prawo, Księgowość & Strategia Reklamowa */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#332C1D] pb-4">
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#DFB85B]" />
                  <span>Agent Prawo, Księgowość &amp; Strategia Reklamowa</span>
                </h3>
                <p className="text-xs text-[#B4AA8C] tabular-nums">
                  Dane bieżące z bazy: Przychód {totalRevenuePln.toLocaleString('pl-PL')} PLN · {orders.length}{' '}
                  zamówień · {activeProductsCount} SKU · {mediaLicenses.length} zgód mediowych
                </p>
              </div>
              <button
                type="button"
                disabled={runningLegalAgent}
                onClick={() => void handleRunLegalAccountingStrategy()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {runningLegalAgent ? 'Analizowanie...' : 'Uruchom audyt Prawo, Księgowość i Strategię'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Forma prawna / Rozliczenie</label>
                <input
                  value={businessForm}
                  onChange={(e) => setBusinessForm(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Priorytet analizy AI</label>
                <input
                  value={legalQuestionFocus}
                  onChange={(e) => setLegalQuestionFocus(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
            </div>

            {legalBrief && (
              <div className="space-y-5 border-t border-[#332C1D] pt-5 text-xs">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5">
                    <h4 className="font-semibold text-[#DFB85B]">Prawo, Zgody ZOO &amp; RODO</h4>
                    <p className="text-[#D6CAA8] leading-relaxed">{legalBrief.legalSummary}</p>
                    <ul className="space-y-1 text-[11px] text-[#B4AA8C] border-t border-[#332C1D] pt-2">
                      {legalBrief.legalChecklist.map((c, idx) => (
                        <li key={idx}>• {c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5">
                    <h4 className="font-semibold text-[#DFB85B]">Księgowość, Limity &amp; Datki</h4>
                    <p className="text-[#D6CAA8] leading-relaxed">{legalBrief.accountingTaxStatus}</p>
                    <ul className="space-y-1 text-[11px] text-[#B4AA8C] border-t border-[#332C1D] pt-2">
                      {legalBrief.accountingChecklist.map((c, idx) => (
                        <li key={idx}>• {c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5">
                    <h4 className="font-semibold text-[#DFB85B]">Strategia Reklamowa &amp; Alokacja</h4>
                    <p className="text-[#D6CAA8] leading-relaxed">{legalBrief.advertisingStrategySummary}</p>
                    <div className="space-y-1.5 border-t border-[#332C1D] pt-2 tabular-nums">
                      {legalBrief.strategicAdChannels.map((ch, idx) => (
                        <div key={idx} className="flex items-start justify-between gap-2 text-[11px]">
                          <div>
                            <p className="font-medium text-[#F5EFE0]">{ch.channel}</p>
                            <p className="text-[#9A8F73]">{ch.objective} · {ch.kpiNote}</p>
                          </div>
                          <span className="font-mono text-[#DFB85B] shrink-0">{ch.budgetSharePct}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#F5EFE0]">Zapisz raport i utwórz zadania dla Twórcy</p>
                    <p className="text-[11px] text-[#9A8F73]">
                      Raport prawno-księgowy trafi do Archiwum Pism, a zalecenia do listy spraw osobistych.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await saveOutreachRecord(
                          {
                            recordType: 'legal_accounting',
                            organizationName: 'DCD · Audyt Prawno-Księgowy',
                            countryScope: 'Polska / UE',
                            contactTarget: businessForm,
                            subject: `Raport Prawo, Księgowość & Strategia (${todayStr})`,
                            bodyContent: `PRAWO:\n${legalBrief.legalSummary}\n\nKSIĘGOWOŚĆ:\n${legalBrief.accountingTaxStatus}\n\nSTRATEGIA:\n${legalBrief.advertisingStrategySummary}`,
                            language: 'pl',
                            status: 'approved',
                          },
                          true
                        );
                        pushToast('Zapisano raport w Archiwum Pism', undefined, 'success');
                      }}
                      className="px-3.5 py-2 font-semibold rounded-lg border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                    >
                      Zapisz raport w Archiwum
                    </button>
                    {legalBrief.recommendedTasks.map((t, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          void addPersonalTask({
                            category: t.category === 'partner_zoo_szwalnia' ? 'partner_zoo_szwalnia' : 'urzad',
                            title: t.title,
                            counterpart: t.counterpart,
                            contactInfo: 'Daniel Leśniak · tel. 667 040 109',
                            summary: t.summary,
                            dueDate: todayStr,
                            requiresPhysicalContact: true,
                            status: 'do_zalatwienia',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Dodaj: {t.title.slice(0, 34)}...
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: AGENT REKLAMA, PARTNERZY & SPONSORZY                           */}
      {/* ===================================================================== */}
      {suiteTab === 'ads_sponsors' && (
        <div className="space-y-6">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#332C1D] pb-4">
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#DFB85B]" />
                  <span>Agent Reklama, Partnerzy B2B &amp; Sponsorzy</span>
                </h3>
                <p className="text-xs text-[#B4AA8C]">
                  Tworzy gotowe kreacje reklamowe pod FB/TikTok/IG (z wysyłką 1 kliknięciem do Kolejki Publikacji)
                  oraz oferty sponsorskie dla marek outdoor, konopnych i technologicznych.
                </p>
              </div>
              <button
                type="button"
                disabled={runningAdsAgent}
                onClick={() => void handleRunAdsSponsorsAgent()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {runningAdsAgent ? 'Tworzenie kampanii...' : 'Generuj kreacje & oferty sponsorskie'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Branża partnerów / sponsorów</label>
                <input
                  value={adIndustry}
                  onChange={(e) => setAdIndustry(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Grupa docelowa reklam</label>
                <input
                  value={adAudience}
                  onChange={(e) => setAdAudience(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Budżet kampanii (PLN)</label>
                <input
                  type="number"
                  min={100}
                  max={500000}
                  value={adBudgetPln}
                  onChange={(e) => setAdBudgetPln(Number(e.target.value))}
                  className="w-full px-3 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Flagowa oferta / drop</label>
                <input
                  value={adFlagshipOffer}
                  onChange={(e) => setAdFlagshipOffer(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
            </div>
          </div>

          {adsPlan && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Ad Creatives */}
              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4">
                <h4 className="text-base font-semibold text-[#F5EFE0]">
                  Kreacje Reklamowe ({adsPlan.adCreatives.length})
                </h4>
                {adsPlan.adCreatives.map((ad, idx) => (
                  <div key={idx} className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#DFB85B]">{ad.channel}</span>
                      <span className="text-[11px] text-[#9A8F73]">CTA: {ad.cta}</span>
                    </div>
                    <p className="font-semibold text-[#F5EFE0]">{ad.title}</p>
                    <p className="text-[#B4AA8C] leading-relaxed">{ad.copy}</p>
                    <button
                      type="button"
                      onClick={() => {
                        const normalizedChannel =
                          ad.channel.toLowerCase().includes('tiktok')
                            ? 'TikTok'
                            : ad.channel.toLowerCase().includes('instagram')
                            ? 'Instagram'
                            : 'Facebook Profil';
                        void addApprovalQueueItem({
                          itemType: 'social_post',
                          channel: normalizedChannel,
                          title: ad.title,
                          content: `${ad.copy}\n\nCTA: ${ad.cta}`,
                          imageUrl: ASSETS.hoodie,
                          status: 'pending_admin',
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Wyślij do Kolejki Publikacji
                    </button>
                  </div>
                ))}
              </div>

              {/* Sponsor Packages */}
              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4">
                <h4 className="text-base font-semibold text-[#F5EFE0]">
                  Pakiety Sponsorskie i Partnerskie ({adsPlan.sponsorPackages.length})
                </h4>
                {adsPlan.sponsorPackages.map((sp, idx) => (
                  <div key={idx} className="bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="font-semibold text-[#F5EFE0]">{sp.tierName}</span>
                      <span className="font-mono font-semibold text-[#DFB85B]">
                        {sp.suggestedContributionPln.toLocaleString('pl-PL')} PLN
                      </span>
                    </div>
                    <p className="text-[11px] text-[#E4CA86]">Sektor: {sp.targetSector}</p>
                    <p className="text-[11px] text-[#B4AA8C]">Świadczenia: {sp.deliverables}</p>
                    <p className="text-[11px] text-[#D6CAA8] border-t border-[#332C1D] pt-2 leading-relaxed">
                      <strong>Temat:</strong> {sp.pitchEmailSubject}
                      <br />
                      {sp.pitchMessage}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await saveOutreachRecord(
                            {
                              recordType: 'sponsor_partner',
                              organizationName: `${sp.tierName} (${sp.targetSector.slice(0, 40)})`,
                              countryScope: 'Polska / Global B2B',
                              contactTarget: sp.targetSector,
                              subject: sp.pitchEmailSubject,
                              bodyContent: `${sp.pitchMessage}\n\nPakiet świadczeń: ${sp.deliverables}\nSugerowany budżet: ${sp.suggestedContributionPln} PLN`,
                              language: 'pl',
                              status: 'draft',
                            },
                            true
                          );
                          pushToast('Zapisano ofertę sponsorską w Archiwum Pism', sp.tierName, 'success');
                        }}
                        className="px-3 py-1.5 font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                      >
                        Zapisz ofertę w Archiwum
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `mailto:?subject=${encodeURIComponent(
                            sp.pitchEmailSubject
                          )}&body=${encodeURIComponent(sp.pitchMessage)}`;
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Szkic e-mail
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: ASYSTENT AI EDYCJI STRON, GRAFIK I INTERFEJSU                  */}
      {/* ===================================================================== */}
      {suiteTab === 'site_ai_editor' && (
        <div className="space-y-6">
          {/* AI Prompt Bar */}
          <div className="bg-[#15120C] border border-[#4D422B] rounded-xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-[#F5EFE0] flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[#DFB85B]" />
                  <span>Wsparcie AI do Edycji Stron, Grafik i Interfejsu na Żywo</span>
                </h3>
                <p className="text-xs text-[#B4AA8C]">
                  Wpisz polecenie naturalnym językiem (np. zmiana haseł na stronie głównej, włączenie paska ogłoszeń,
                  zmiana akcentu kolorystycznego, wygenerowanie nowej grafiki tła Hero).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setView('home')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Podgląd Strony Głównej
                </button>
                <button
                  type="button"
                  onClick={() => setView('about')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Podgląd O nas
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <textarea
                rows={2}
                value={uiInstruction}
                onChange={(e) => setUiInstruction(e.target.value)}
                placeholder="Opisz jakie zmiany ma zaproponować AI: np. 'Włącz górny pasek promo o premierze kart Phygital NFC, zmień akcent na szmaragdowy i odśwież tytuł Hero...'"
                className="flex-1 px-3.5 py-2.5 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-xl text-[#F5EFE0]"
              />
              <button
                type="button"
                disabled={runningUiAi}
                onClick={() => void handleRunSiteInterfaceAi()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {runningUiAi ? 'Przygotowywanie...' : 'Zaproponuj zmiany z AI'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px]">
              {[
                'Włącz górny pasek ogłoszeń: Premiera Dropu 02 & Kart NFC od 19 PLN',
                'Ustaw akcent na szmaragdowy (#10B981) i zaokrąglenia kart 10px',
                'Ustaw kompaktową wysokość Hero i skróć opis przycisku na Odkryj Mapę',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUiInstruction(preset)}
                  className="px-2.5 py-1 rounded-lg bg-[#0F0D09] border border-[#332C1D] text-[#B4AA8C] hover:text-[#DFB85B] cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            {uiAiExplanation && (
              <div className="bg-[#0F0D09] border border-emerald-500/40 rounded-lg p-3 text-xs text-emerald-300">
                {uiAiExplanation}
              </div>
            )}
          </div>

          {/* Live Draft Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Copy & Sections */}
            <div className="lg:col-span-7 bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4 text-xs">
              <h4 className="text-sm font-semibold text-[#F5EFE0]">Treści Strony Głównej, Marketplace &amp; O nas</h4>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Nagłówek główny (Hero Title)</label>
                <input
                  maxLength={140}
                  value={siteDraft.heroTitle}
                  onChange={(e) => setSiteDraft({ ...siteDraft, heroTitle: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Przycisk główny Hero (CTA 1)</label>
                  <input
                    maxLength={50}
                    value={siteDraft.heroPrimaryCtaLabel}
                    onChange={(e) => setSiteDraft({ ...siteDraft, heroPrimaryCtaLabel: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Przycisk drugi Hero (CTA 2)</label>
                  <input
                    maxLength={50}
                    value={siteDraft.heroSecondaryCtaLabel}
                    onChange={(e) => setSiteDraft({ ...siteDraft, heroSecondaryCtaLabel: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Tytuł sekcji Marketplace</label>
                  <input
                    maxLength={80}
                    value={siteDraft.marketplaceTitle}
                    onChange={(e) => setSiteDraft({ ...siteDraft, marketplaceTitle: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Nagłówek sekcji O nas</label>
                  <input
                    maxLength={140}
                    value={siteDraft.aboutHeadline}
                    onChange={(e) => setSiteDraft({ ...siteDraft, aboutHeadline: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Nagłówek sekcji Kart NFC (Phygital)</label>
                <input
                  maxLength={140}
                  value={siteDraft.phygitalHeading}
                  onChange={(e) => setSiteDraft({ ...siteDraft, phygitalHeading: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Podtytuł sekcji Kart NFC</label>
                <input
                  maxLength={240}
                  value={siteDraft.phygitalSubtitle}
                  onChange={(e) => setSiteDraft({ ...siteDraft, phygitalSubtitle: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#B4AA8C]">Opis platformy w zakładce O nas</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={siteDraft.aboutLead}
                  onChange={(e) => setSiteDraft({ ...siteDraft, aboutLead: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="border-t border-[#332C1D] pt-3 space-y-2">
                <label className="flex items-center gap-2 text-[#F5EFE0] font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={siteDraft.showPromoBanner}
                    onChange={(e) => setSiteDraft({ ...siteDraft, showPromoBanner: e.target.checked })}
                    className="accent-[#DFB85B]"
                  />
                  Pokaż górny pasek ogłoszeń / kampanii na stronie
                </label>
                <input
                  maxLength={240}
                  value={siteDraft.promoBannerText}
                  onChange={(e) => setSiteDraft({ ...siteDraft, promoBannerText: e.target.value })}
                  placeholder="Treść górnego paska (np. Nowy Drop Delta 02 + Karty NFC od 19 PLN)"
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
            </div>

            {/* Hero Graphics & UI Style Controls */}
            <div className="lg:col-span-5 bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-4 text-xs">
              <h4 className="text-sm font-semibold text-[#F5EFE0]">Grafika Tła Hero &amp; Parametry Interfejsu</h4>

              <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#332C1D] bg-[#0B0A07]">
                <SafeImage
                  src={siteDraft.heroImageUrl}
                  alt="Podgląd grafiki tła Hero"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[#B4AA8C]">Wybierz grafikę lub wgraj z dysku</label>
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#4D422B] bg-[#0F0D09] text-[#DFB85B] hover:border-[#DFB85B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Wgraj z dysku
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const res = await uploadLocalGraphicToServer(file, 'site-hero');
                        if (res.serverUrl.startsWith('/')) {
                          setSiteDraft((prev) => ({ ...prev, heroImageUrl: res.serverUrl }));
                          pushToast(
                            'Wgrano grafikę Hero z dysku',
                            'Kliknij „Zapisz i opublikuj na żywo”, aby ustawić ją na stronie.',
                            'success'
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <select
                  value={
                    HERO_IMAGE_PRESETS.some((p) => p.url === siteDraft.heroImageUrl)
                      ? siteDraft.heroImageUrl
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      setSiteDraft({ ...siteDraft, heroImageUrl: e.target.value });
                    }
                  }}
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  {HERO_IMAGE_PRESETS.map((p) => (
                    <option key={p.url} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">Własna / Wgrana z dysku / AI</option>
                </select>
                <input
                  maxLength={300}
                  value={siteDraft.heroImageUrl}
                  onChange={(e) => setSiteDraft({ ...siteDraft, heroImageUrl: e.target.value })}
                  className="w-full px-3 py-2 font-mono text-[11px] bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#B4AA8C]"
                />
              </div>

              <div className="space-y-2 border-t border-[#332C1D] pt-3">
                <label className="text-[#E4CA86] font-medium block">Generator Nowej Grafiki Tła Hero (AI)</label>
                <input
                  value={uiGraphicPrompt}
                  onChange={(e) => setUiGraphicPrompt(e.target.value)}
                  placeholder="Opisz nową grafikę tła Hero (np. Krokodyl gawialowy w złotej mgle)..."
                  className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
                <button
                  type="button"
                  disabled={generatingHeroGfx}
                  onClick={() => void handleGenerateHeroGraphicAi()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold rounded-lg border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] disabled:opacity-45 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generatingHeroGfx ? 'Generowanie grafiki Hero...' : 'Wygeneruj nową grafikę tła Hero AI'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[#332C1D] pt-3">
                <div className="space-y-1">
                  <label className="text-[#B4AA8C]">Kolor akcentu UI</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={siteDraft.accentColorHex}
                      onChange={(e) => setSiteDraft({ ...siteDraft, accentColorHex: e.target.value })}
                      className="h-9 w-12 rounded bg-[#0F0D09] border border-[#332C1D] cursor-pointer"
                    />
                    <input
                      maxLength={20}
                      value={siteDraft.accentColorHex}
                      onChange={(e) => setSiteDraft({ ...siteDraft, accentColorHex: e.target.value })}
                      className="flex-1 px-2.5 py-2 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {ACCENT_PRESETS.map((pr) => (
                      <button
                        key={pr.hex}
                        type="button"
                        onClick={() => setSiteDraft({ ...siteDraft, accentColorHex: pr.hex })}
                        className="px-2 py-0.5 text-[10px] rounded bg-[#0F0D09] border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[#B4AA8C]">Wysokość sekcji Hero</label>
                    <select
                      value={siteDraft.heroHeightMode}
                      onChange={(e) =>
                        setSiteDraft({
                          ...siteDraft,
                          heroHeightMode: e.target.value as SiteInterfaceConfig['heroHeightMode'],
                        })
                      }
                      className="w-full px-3 py-2 bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    >
                      <option value="compact">Kompaktowa</option>
                      <option value="standard">Standardowa</option>
                      <option value="tall">Wysoka (Full Showcase)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[#B4AA8C] flex justify-between">
                      <span>Zaokrąglenie kart</span>
                      <span className="font-mono text-[#DFB85B]">{siteDraft.cardRadiusPx} px</span>
                    </label>
                    <input
                      type="range"
                      min={4}
                      max={24}
                      value={siteDraft.cardRadiusPx}
                      onChange={(e) =>
                        setSiteDraft({ ...siteDraft, cardRadiusPx: Number(e.target.value) })
                      }
                      className="w-full accent-[#DFB85B]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#332C1D]">
                <button
                  type="button"
                  disabled={publishingSite}
                  onClick={() => void handlePublishSiteDraft()}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-45 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {publishingSite ? 'Publikowanie...' : 'Zapisz i opublikuj na żywo'}
                </button>
                <button
                  type="button"
                  onClick={() => void resetSiteConfig()}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Domyślne
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

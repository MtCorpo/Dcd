import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Crown,
  ExternalLink,
  MapPin,
  Printer,
  Route,
  Ticket,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Reptile, ZooInstitution, ZooReservation, ZooTourType } from '../types';

type DigitalZooTab = 'virtual' | 'tickets' | 'planner' | 'bookings';

interface DigitalZooModalProps {
  zoo: ZooInstitution;
  linkedReptiles: Reptile[];
  onClose: () => void;
}

const TIME_SLOTS = ['09:30', '11:30', '13:30', '15:30'];

const TOUR_TYPES: Array<{ id: ZooTourType; label: string; desc: string; baseTimeMin: number }> = [
  { id: 'rodzinna', label: 'Rodzinna', desc: 'Łagodne tempo, strefa edukacyjna i karmienie', baseTimeMin: 120 },
  { id: 'szkolna', label: 'Szkolna / Naukowa', desc: 'Taksonomia, biologia i program CITES', baseTimeMin: 150 },
  { id: 'fotograficzna', label: 'Fotograficzna', desc: 'Najlepsze punkty obserwacyjne i światło', baseTimeMin: 180 },
  { id: 'vip_backstage', label: 'VIP Backstage', desc: 'Zaplecze terrarium, pomiar wody i przewodnik', baseTimeMin: 180 },
];

const TICKET_PRICES = {
  normal: { label: 'Normalny', price: 65 },
  reduced: { label: 'Ulgowy (uczeń / student / senior)', price: 45 },
  family: { label: 'Rodzinny (2+2)', price: 175 },
  vip: { label: 'VIP Backstage & Karmienie', price: 240 },
};

function getDefaultVisitDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().slice(0, 10);
}

export const DigitalZooModal: React.FC<DigitalZooModalProps> = ({ zoo, linkedReptiles, onClose }) => {
  const {
    user,
    signInWithGoogle,
    myPhygitalCards,
    zooReservations,
    createZooReservation,
    cancelZooReservation,
    jumpToReptileOnMap,
    setView,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<DigitalZooTab>('virtual');
  const [visitedZones, setVisitedZones] = useState<Record<string, boolean>>({});
  const [activeZoneId, setActiveZoneId] = useState<string>('zone-arrival');

  // Ticket booking state
  const [visitDate, setVisitDate] = useState<string>(getDefaultVisitDate);
  const [timeSlot, setTimeSlot] = useState<string>('11:30');
  const [qtyNormal, setQtyNormal] = useState<number>(2);
  const [qtyReduced, setQtyReduced] = useState<number>(0);
  const [qtyFamily, setQtyFamily] = useState<number>(0);
  const [qtyVip, setQtyVip] = useState<number>(0);
  const [visitorName, setVisitorName] = useState<string>(user?.displayName || '');
  const [visitorEmail, setVisitorEmail] = useState<string>(user?.email || '');
  const [ticketNotes, setTicketNotes] = useState<string>('');
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [lastConfirmed, setLastConfirmed] = useState<ZooReservation | null>(null);

  // Tour planner state
  const [tourType, setTourType] = useState<ZooTourType>('rodzinna');
  const [duration, setDuration] = useState<'2h' | '4h' | 'full'>('4h');
  const [groupSize, setGroupSize] = useState<number>(4);
  const [tourDate, setTourDate] = useState<string>(getDefaultVisitDate);
  const [tourStartSlot, setTourStartSlot] = useState<string>('09:30');
  const [selectedStops, setSelectedStops] = useState<string[]>(() => [
    'Pawilon Wejściowy i Mapa CITES',
    ...zoo.keptSpecies.slice(0, 3),
    'Strefa Obserwacyjna i Pokaz Karmienia',
  ]);
  const [savingTour, setSavingTour] = useState(false);
  const [copiedPlan, setCopiedPlan] = useState(false);

  // Bookings filter
  const [showAllZoos, setShowAllZoos] = useState(false);

  const hasPhygitalVip = myPhygitalCards.length > 0;

  const virtualZones = useMemo(
    () => [
      {
        id: 'zone-arrival',
        title: '1. Strefa Wejściowa i Edukacja CITES',
        duration: '15 min',
        summary: `Wirtualne wprowadzenie do ${zoo.name} w mieście ${zoo.city} (${zoo.country}). Poznaj historię ochrony gadów oraz status CITES wszystkich gatunków utrzymywanych w ogrodzie.`,
        highlights: ['Plan pawilonów', 'Kodeks cichej obserwacji', 'Mapa siedlisk globalnych'],
      },
      {
        id: 'zone-terrarium',
        title: '2. Główny Pawilon Wodny & Terrarium Crocodilia',
        duration: '35 min',
        summary: `Centralna ekspozycja gatunków: ${zoo.keptSpecies.join(', ')}. Temperatura wody 26–28°C, strefy wygrzewania UV i panoramiczne szyby obserwacyjne.`,
        highlights: zoo.keptSpecies.slice(0, 4),
      },
      {
        id: 'zone-feeding',
        title: '3. Platforma Karmienia i Telemetria Ex-situ',
        duration: '25 min',
        summary:
          linkedReptiles.length > 0
            ? `Bezpośredni wgląd w osobniki monitorowane przez DCD: ${linkedReptiles.map((r) => r.name).join(', ')}. Sprawdź parametry życiowe i status weterynaryjny.`
            : 'Stanowisko edukacyjne pokazujące dietę, cykl trawienny i zasady bioasekuracji w ogrodach zoologicznych.',
        highlights:
          linkedReptiles.length > 0
            ? linkedReptiles.map((r) => `${r.name} (${r.code})`)
            : ['Harmonogram karmienia', 'Pomiary biometryczne', 'System kamer ZOO'],
      },
      {
        id: 'zone-research',
        title: '4. Centrum Ochrony, Zaplecze i Partnerstwo DCD',
        duration: '20 min',
        summary: `Dowiedz się, jak ${zoo.name} współpracuje z międzynarodowymi rejestrami hodowlanymi oraz jak 10–15% z dropów DilloCrocodillo wspiera opiekę nad gatunkami.`,
        highlights: ['Program Opiekuna Cyfrowego', 'Wsparcie in-situ', 'Oficjalny portal ogrodu'],
      },
    ],
    [zoo, linkedReptiles]
  );

  const visitedCount = virtualZones.filter((z) => visitedZones[z.id]).length;
  const activeZone = virtualZones.find((z) => z.id === activeZoneId) || virtualZones[0];

  const totalVisitors = qtyNormal + qtyReduced + qtyFamily * 4 + qtyVip;
  const rawTotalPln =
    qtyNormal * TICKET_PRICES.normal.price +
    qtyReduced * TICKET_PRICES.reduced.price +
    qtyFamily * TICKET_PRICES.family.price +
    qtyVip * TICKET_PRICES.vip.price;
  const discountPln = hasPhygitalVip ? Math.round(rawTotalPln * 0.15) : 0;
  const finalTotalPln = Math.max(0, rawTotalPln - discountPln);

  const ticketSummaryText = useMemo(() => {
    const parts: string[] = [];
    if (qtyNormal > 0) parts.push(`${qtyNormal}× Normalny`);
    if (qtyReduced > 0) parts.push(`${qtyReduced}× Ulgowy`);
    if (qtyFamily > 0) parts.push(`${qtyFamily}× Rodzinny (2+2)`);
    if (qtyVip > 0) parts.push(`${qtyVip}× VIP Backstage`);
    return parts.join(', ');
  }, [qtyNormal, qtyReduced, qtyFamily, qtyVip]);

  const availableStops = useMemo(
    () => [
      'Pawilon Wejściowy i Mapa CITES',
      ...zoo.keptSpecies,
      ...linkedReptiles.map((r) => `Osobnik DCD: ${r.name} (${r.code})`),
      'Strefa Obserwacyjna i Pokaz Karmienia',
      'Laboratorium Edukacyjne i Sklepik Pamiątkowy',
    ],
    [zoo.keptSpecies, linkedReptiles]
  );

  const itinerary = useMemo(() => {
    const [hStr, mStr] = tourStartSlot.split(':');
    let totalMin = (Number(hStr) || 9) * 60 + (Number(mStr) || 30);
    const stepMin = duration === '2h' ? 22 : duration === '4h' ? 38 : 65;

    return selectedStops.map((stop, idx) => {
      const startH = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
      const startM = String(totalMin % 60).padStart(2, '0');
      totalMin += stepMin;
      const endH = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
      const endM = String(totalMin % 60).padStart(2, '0');
      return { idx: idx + 1, window: `${startH}:${startM}–${endH}:${endM}`, stop };
    });
  }, [selectedStops, tourStartSlot, duration]);

  const displayedBookings = useMemo(
    () => (showAllZoos ? zooReservations : zooReservations.filter((r) => r.zooId === zoo.id)),
    [zooReservations, showAllZoos, zoo.id]
  );

  const toggleStop = (stop: string) => {
    setSelectedStops((prev) =>
      prev.includes(stop)
        ? prev.filter((s) => s !== stop)
        : prev.length < 10
        ? [...prev, stop]
        : prev
    );
  };

  const handleBookTickets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (totalVisitors < 1) {
      pushToast('Wybierz bilety', 'Dodaj przynajmniej 1 bilet, aby złożyć rezerwację.', 'warning');
      return;
    }
    setSubmittingTicket(true);
    try {
      const res = await createZooReservation({
        zooId: zoo.id,
        zooName: zoo.name,
        city: zoo.city,
        country: zoo.country,
        bookingType: 'ticket',
        visitDate,
        timeSlot,
        visitorsCount: Math.min(80, totalVisitors),
        totalPln: finalTotalPln,
        ticketSummary: ticketSummaryText,
        phygitalDiscountApplied: hasPhygitalVip,
        visitorName: visitorName.trim() || user.displayName || undefined,
        visitorEmail: visitorEmail.trim() || user.email || undefined,
        notes: ticketNotes.trim() || undefined,
      });
      setLastConfirmed(res);
      setTab('bookings');
    } catch (err) {
      pushToast('Błąd rezerwacji', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSaveTourPlan = async () => {
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (selectedStops.length === 0) {
      pushToast('Brak przystanków', 'Zaznacz minimum 1 punkt trasy wycieczki.', 'warning');
      return;
    }
    setSavingTour(true);
    try {
      await createZooReservation({
        zooId: zoo.id,
        zooName: zoo.name,
        city: zoo.city,
        country: zoo.country,
        bookingType: 'tour_plan',
        visitDate: tourDate,
        timeSlot: tourStartSlot,
        visitorsCount: Math.max(1, Math.min(80, groupSize)),
        totalPln: 0,
        tourType,
        tourStops: selectedStops.slice(0, 10),
        notes: `Wycieczka ${tourType} · czas: ${duration === 'full' ? 'cały dzień' : duration}`,
      });
      setTab('bookings');
    } catch (err) {
      pushToast('Błąd zapisu planu', err instanceof Error ? err.message : 'Spróbuj ponownie.', 'error');
    } finally {
      setSavingTour(false);
    }
  };

  const handleCopyItinerary = async () => {
    const text = [
      `Plan wycieczki — ${zoo.name} (${zoo.city}, ${zoo.country})`,
      `Data: ${tourDate} · Start: ${tourStartSlot} · Grupa: ${groupSize} os. · Typ: ${tourType}`,
      '',
      ...itinerary.map((i) => `${i.idx}. [${i.window}] ${i.stop}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPlan(true);
      window.setTimeout(() => setCopiedPlan(false), 1800);
    } catch {
      pushToast('Kopiowanie niedostępne', 'Skorzystaj z opcji Drukuj plan.', 'warning');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Cyfrowy Ogród ZOO: ${zoo.name}`}
    >
      <div className="bg-[#0F0D09] border border-[#4D422B] rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0F0D09]/95 backdrop-blur border-b border-[#332C1D] px-5 py-4 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#10B981]">
              Cyfrowy Ogród ZOO · {zoo.city}, {zoo.country} ({zoo.worldRegion})
            </p>
            <h2 className="text-lg sm:text-xl font-semibold text-[#F5EFE0] truncate">{zoo.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij Cyfrowy Ogród ZOO"
            className="p-2 rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] hover:border-[#DFB85B] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-4 flex flex-wrap items-center gap-1.5 border-b border-[#1E1A11] pb-3 text-xs">
          {(
            [
              { id: 'virtual', label: 'Wirtualny przegląd ogrodu', icon: Compass },
              { id: 'tickets', label: 'Rezerwacja biletów', icon: Ticket },
              { id: 'planner', label: 'Organizator wycieczek', icon: Route },
              { id: 'bookings', label: `Moje rezerwacje (${zooReservations.length})`, icon: Calendar },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'bg-[#15120C] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* TAB 1: VIRTUAL ZOO TOUR */}
          {tab === 'virtual' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#15120C] border border-[#332C1D]">
                <div className="space-y-1 max-w-xl">
                  <p className="text-[#D6CAA8] leading-relaxed">{zoo.description}</p>
                  <p className="font-mono text-[11px] text-[#9A8F73]">
                    Postęp wirtualnego spaceru: <span className="text-[#10B981]">{visitedCount}/{virtualZones.length} stref</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={zoo.cameraUrl || zoo.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972]"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{zoo.cameraLabel || 'Kamera / Strona ZOO'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (linkedReptiles[0]) jumpToReptileOnMap(linkedReptiles[0].code);
                      else setView('map');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] text-sky-300 hover:border-sky-500/50 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Mapa Live
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-2">
                  {virtualZones.map((zone) => {
                    const isVisited = Boolean(visitedZones[zone.id]);
                    const isActive = activeZone.id === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => {
                          setActiveZoneId(zone.id);
                          setVisitedZones((prev) => ({ ...prev, [zone.id]: true }));
                        }}
                        className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#1E1A11] border-[#DFB85B]'
                            : 'bg-[#15120C] border-[#332C1D] hover:border-[#4D422B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#F5EFE0]">{zone.title}</span>
                          {isVisited && <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#9A8F73] mt-1 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> czas przejścia: {zone.duration}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7 bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#DFB85B]">PRZYSTANEK WIRTUALNY</span>
                      <span className="font-mono text-[11px] text-[#9A8F73]">{activeZone.duration}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F5EFE0]">{activeZone.title}</h3>
                    <p className="text-[#B4AA8C] leading-relaxed">{activeZone.summary}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {activeZone.highlights.map((hl) => (
                        <span
                          key={hl}
                          className="px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D] text-[#E4CA86] text-[11px]"
                        >
                          {hl}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#1E1A11] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setVisitedZones((prev) => ({ ...prev, [activeZone.id]: true }))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#102016] border border-[#10B981]/50 text-[#10B981] font-medium cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {visitedZones[activeZone.id] ? 'Strefa zwiedzona' : 'Oznacz jako zwiedzoną'}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('tickets')}
                        className="px-3.5 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                      >
                        Kup bilet na żywo
                      </button>
                      <a
                        href={zoo.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0]"
                      >
                        Strona ZOO <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TICKET RESERVATION */}
          {tab === 'tickets' && (
            <form onSubmit={(e) => void handleBookTickets(e)} className="space-y-5">
              {hasPhygitalVip && (
                <div className="p-3.5 rounded-xl bg-[#102016] border border-[#10B981]/50 flex items-center gap-2.5 text-[#10B981]">
                  <Crown className="w-4 h-4 text-[#DFB85B] shrink-0" />
                  <span>
                    Wykryto aktywną kartę Phygital NFC ({myPhygitalCards[0].serialNumber}) — automatycznie naliczono{' '}
                    <strong>rabat VIP -15%</strong>!
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] text-[#9A8F73]">Data wizyty</label>
                  <input
                    type="date"
                    required
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] text-[#9A8F73]">Godzina wejścia</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {TIME_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`py-2 rounded-lg font-mono border cursor-pointer ${
                          timeSlot === slot
                            ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B] font-semibold'
                            : 'bg-[#15120C] border-[#332C1D] text-[#D6CAA8]'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-3">
                <p className="font-semibold text-[#F5EFE0]">Wybierz liczbę biletów</p>
                {(
                  [
                    { key: 'normal', label: TICKET_PRICES.normal.label, price: TICKET_PRICES.normal.price, val: qtyNormal, set: setQtyNormal },
                    { key: 'reduced', label: TICKET_PRICES.reduced.label, price: TICKET_PRICES.reduced.price, val: qtyReduced, set: setQtyReduced },
                    { key: 'family', label: TICKET_PRICES.family.label, price: TICKET_PRICES.family.price, val: qtyFamily, set: setQtyFamily },
                    { key: 'vip', label: TICKET_PRICES.vip.label, price: TICKET_PRICES.vip.price, val: qtyVip, set: setQtyVip },
                  ] as const
                ).map((t) => (
                  <div key={t.key} className="flex items-center justify-between gap-3 py-2 border-b border-[#1E1A11] last:border-b-0">
                    <div>
                      <p className="text-[#F5EFE0] font-medium">{t.label}</p>
                      <p className="font-mono text-[11px] text-[#DFB85B]">{t.price} PLN</p>
                    </div>
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => t.set(Math.max(0, t.val - 1))}
                        className="w-7 h-7 rounded bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-mono font-semibold text-[#F5EFE0]">{t.val}</span>
                      <button
                        type="button"
                        onClick={() => t.set(Math.min(20, t.val + 1))}
                        className="w-7 h-7 rounded bg-[#0F0D09] border border-[#332C1D] text-[#F5EFE0] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  maxLength={120}
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  placeholder="Imię i nazwisko (opcjonalnie)"
                  className="px-3 py-2.5 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
                <input
                  type="email"
                  maxLength={160}
                  value={visitorEmail}
                  onChange={(e) => setVisitorEmail(e.target.value)}
                  placeholder="E-mail do potwierdzenia"
                  className="px-3 py-2.5 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <input
                maxLength={400}
                value={ticketNotes}
                onChange={(e) => setTicketNotes(e.target.value)}
                placeholder="Uwagi dodatkowe (np. wózek dziecięcy, przewodnik EN)"
                className="w-full px-3 py-2.5 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />

              <div className="p-4 rounded-xl bg-[#15120C] border border-[#4D422B] flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-[#9A8F73]">
                    Łącznie: <span className="text-[#F5EFE0] font-semibold">{totalVisitors} os.</span> · {ticketSummaryText || 'brak wybranych'}
                  </p>
                  {discountPln > 0 && (
                    <p className="text-[#10B981] font-mono text-[11px]">Rabat Phygital VIP (-15%): -{discountPln} PLN</p>
                  )}
                  <p className="font-mono text-lg font-semibold text-[#DFB85B]">{finalTotalPln} PLN</p>
                </div>
                <button
                  type="submit"
                  disabled={submittingTicket || totalVisitors < 1}
                  className="px-5 py-3 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                >
                  {user
                    ? submittingTicket
                      ? 'Zapisywanie...'
                      : `Potwierdź rezerwację (${finalTotalPln} PLN)`
                    : 'Zaloguj się, aby zarezerwować'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: TOUR ORGANIZER */}
          {tab === 'planner' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#9A8F73]">Data wycieczki</label>
                    <input
                      type="date"
                      value={tourDate}
                      onChange={(e) => setTourDate(e.target.value)}
                      className="w-full px-3 py-2 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#9A8F73]">Godzina startu</label>
                    <select
                      value={tourStartSlot}
                      onChange={(e) => setTourStartSlot(e.target.value)}
                      className="w-full px-3 py-2 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    >
                      {TIME_SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#9A8F73]">Czas trwania</label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(e.target.value as '2h' | '4h' | 'full')}
                      className="w-full px-3 py-2 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    >
                      <option value="2h">2 godziny (ekspres)</option>
                      <option value="4h">4 godziny (zalecane)</option>
                      <option value="full">Cały dzień (edukacja)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#9A8F73] inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> Liczebność grupy
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={groupSize}
                      onChange={(e) => setGroupSize(Math.max(1, Math.min(80, Number(e.target.value) || 1)))}
                      className="w-full px-3 py-2 bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#9A8F73]">Charakter wycieczki</p>
                  <div className="grid grid-cols-2 gap-2">
                    {TOUR_TYPES.map((tt) => (
                      <button
                        key={tt.id}
                        type="button"
                        onClick={() => setTourType(tt.id)}
                        className={`text-left p-2.5 rounded-lg border cursor-pointer ${
                          tourType === tt.id
                            ? 'bg-[#1E1A11] border-[#DFB85B] text-[#F5EFE0]'
                            : 'bg-[#15120C] border-[#332C1D] text-[#B4AA8C]'
                        }`}
                      >
                        <p className="font-semibold text-[11px]">{tt.label}</p>
                        <p className="text-[10px] text-[#9A8F73] mt-0.5">{tt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] text-[#9A8F73]">Przystanki trasy ({selectedStops.length}/10)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableStops.map((stop) => {
                      const active = selectedStops.includes(stop);
                      return (
                        <button
                          key={stop}
                          type="button"
                          onClick={() => toggleStop(stop)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                            active
                              ? 'bg-[#102016] border-[#10B981]/60 text-[#10B981]'
                              : 'bg-[#15120C] border-[#332C1D] text-[#B4AA8C]'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {stop}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-[#15120C] border border-[#332C1D] rounded-xl p-4 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#F5EFE0]">Wygenerowany harmonogram</h3>
                    <span className="font-mono text-[11px] text-[#DFB85B]">{groupSize} os.</span>
                  </div>
                  {itinerary.length === 0 ? (
                    <p className="text-[#9A8F73]">Wybierz przynajmniej 1 przystanek po lewej stronie.</p>
                  ) : (
                    <ol className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {itinerary.map((item) => (
                        <li
                          key={`${item.idx}-${item.stop}`}
                          className="p-2.5 rounded-lg bg-[#0F0D09] border border-[#1E1A11] flex items-center gap-3"
                        >
                          <span className="font-mono text-[11px] text-[#DFB85B] shrink-0">{item.window}</span>
                          <span className="text-[#F5EFE0]">{item.stop}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#1E1A11]">
                  <button
                    type="button"
                    onClick={() => void handleCopyItinerary()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedPlan ? 'Skopiowano' : 'Kopiuj plan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Drukuj
                  </button>
                  <button
                    type="button"
                    disabled={savingTour || selectedStops.length === 0}
                    onClick={() => void handleSaveTourPlan()}
                    className="px-4 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer ml-auto"
                  >
                    {user ? (savingTour ? 'Zapisywanie...' : 'Zapisz plan w koncie') : 'Zaloguj się i zapisz'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MY RESERVATIONS & TOUR PLANS */}
          {tab === 'bookings' && (
            <div className="space-y-4">
              {lastConfirmed && (
                <div className="p-4 rounded-xl bg-[#102016] border border-[#10B981]/60 text-[#10B981] space-y-1">
                  <p className="font-semibold">
                    Rezerwacja potwierdzona · Kod: <span className="font-mono text-[#DFB85B]">{lastConfirmed.reservationCode}</span>
                  </p>
                  <p className="text-[11px] text-[#B4AA8C]">
                    Zapisano w bazie Firestore i dodano do Twojego Panelu Klienta (zakładka Cyfrowy ZOO).
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <p className="text-[#9A8F73]">
                  Wyświetlanie: <strong className="text-[#F5EFE0]">{showAllZoos ? 'wszystkie ogrody' : zoo.name}</strong>
                </p>
                <button
                  type="button"
                  onClick={() => setShowAllZoos((v) => !v)}
                  className="text-[#DFB85B] hover:underline cursor-pointer"
                >
                  {showAllZoos ? 'Tylko ten ogród' : 'Pokaż wszystkie ogrody'}
                </button>
              </div>

              {displayedBookings.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#15120C] border border-[#332C1D] text-center space-y-2 text-[#9A8F73]">
                  <p>Brak zapisanych rezerwacji ani planów wycieczek dla wybranego widoku.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedBookings.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-xl bg-[#15120C] border border-[#332C1D] space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[#DFB85B]">
                            {r.reservationCode} · {r.bookingType === 'ticket' ? 'Bilety' : 'Plan wycieczki'}
                            {r.phygitalDiscountApplied ? ' · VIP -15%' : ''}
                          </p>
                          <p className="font-semibold text-[#F5EFE0]">{r.zooName}</p>
                          <p className="text-[11px] text-[#9A8F73]">
                            {r.visitDate} · {r.timeSlot} · {r.visitorsCount} os.
                          </p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              r.status === 'confirmed'
                                ? 'text-[#10B981]'
                                : r.status === 'planned'
                                ? 'text-sky-300'
                                : 'text-red-400'
                            }`}
                          >
                            {r.status === 'confirmed'
                              ? 'Potwierdzona'
                              : r.status === 'planned'
                              ? 'Zaplanowana'
                              : 'Anulowana'}
                          </span>
                          {r.totalPln > 0 && (
                            <p className="font-mono font-semibold text-[#F5EFE0]">{r.totalPln} PLN</p>
                          )}
                        </div>
                      </div>
                      {r.ticketSummary && <p className="text-[#D6CAA8]">{r.ticketSummary}</p>}
                      {r.tourStops && r.tourStops.length > 0 && (
                        <p className="text-[#B4AA8C] text-[11px]">{r.tourStops.join(' → ')}</p>
                      )}
                      {r.status !== 'cancelled' && (
                        <div className="pt-2 border-t border-[#1E1A11] flex justify-end">
                          <button
                            type="button"
                            onClick={() => void cancelZooReservation(r.id)}
                            className="text-[11px] text-red-400 hover:underline cursor-pointer"
                          >
                            Anuluj
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

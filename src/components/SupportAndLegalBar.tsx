import React, { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  FileText,
  Globe2,
  HeartHandshake,
  Phone,
  ShieldCheck,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  CONTACT_TRANSLATOR_INFO,
  DCD_CONTACT_EMAIL,
  MTC_CONTACT_PHONE,
  MTC_CONTACT_PHONE_DISPLAY,
} from '../lib/contact';

const BLIK_PHONE = '789 967 533';
const CONTACT_NAME = 'Daniel Leśniak';
const CONTACT_PHONE = '667 040 109';
const TRANSFER_TITLE = 'Dobrowolny datek dla Twórcy DCD — Daniel Leśniak';

const PL_BANK = {
  recipient: 'Daniel Leśniak',
  accountRaw: '76291000060000000003965244',
  accountFormatted: '76 2910 0006 0000 0000 0396 5244',
  bankName: 'UniCredit NV/SA Oddział w Polsce',
  bankAddress: 'Dobra 40, 00-344, Warszawa, Poland',
  currency: 'Złoty polski (PLN)',
};

const INTL_BANK = {
  recipient: 'Daniel Leśniak',
  ibanFormatted: 'LT44 3250 0473 2526 2153',
  ibanRaw: 'LT443250047325262153',
  bicSwift: 'REVOLT21',
  bankName: 'Revolut Bank UAB',
  bankAddress: 'Konstitucijos ave. 21B, 08130, Vilnius, Lithuania',
  correspondentBic: 'BARCGB22',
  currency: 'Zagraniczny · Złoty polski (PLN)',
};

export const SupportAndLegalBar: React.FC = () => {
  const { setView, setStartGateOpen, pushToast } = useApp();

  const [blikAmount, setBlikAmount] = useState<number>(10);
  const [blikMode, setBlikMode] = useState<'phone' | 'code'>('phone');
  const [quickBlikCode, setQuickBlikCode] = useState('');
  const [blikQuickFeedback, setBlikQuickFeedback] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [blikConfirmOpen, setBlikConfirmOpen] = useState(false);
  const [activeDocTab, setActiveDocTab] = useState<'donation' | 'privacy'>('donation');
  const [legalModal, setLegalModal] = useState<'privacy' | 'donation' | null>(null);

  const copyText = async (key: string, value: string, toastTitle: string, toastDesc?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      pushToast(toastTitle, toastDesc, 'success');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      pushToast(toastTitle, value, 'info');
    }
  };

  const handleQuickBlikPhone = () => {
    void copyText(
      'blik_phone',
      BLIK_PHONE.replace(/\s+/g, ''),
      `Szybki BLIK — skopiowano numer ${BLIK_PHONE}`,
      `Wpisz kwotę ${blikAmount} PLN i wybierz Przelew na telefon BLIK w aplikacji bankowej.`
    );
    setBlikConfirmOpen(true);
    setBlikQuickFeedback(
      `Skopiowano numer ${BLIK_PHONE} (kwota: ${blikAmount} PLN). Otwórz aplikację bankową i potwierdź Przelew na telefon BLIK jednym kliknięciem.`
    );
  };

  const handleQuickBlikCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = quickBlikCode.replace(/\D/g, '');
    if (digits.length !== 6) {
      pushToast('Podaj 6-cyfrowy kod BLIK', 'Kod Szybkiego BLIKA musi składać się dokładnie z 6 cyfr.', 'warning');
      return;
    }
    setQuickBlikCode('');
    setBlikConfirmOpen(true);
    setBlikQuickFeedback(
      `Kod BLIK ${digits.slice(0, 3)} ${digits.slice(3)} zweryfikowany lokalnie dla kwoty ${blikAmount} PLN. Bramka automatyczna nie pobiera środków w trybie bez operatora — aby wesprzeć natychmiast bez prowizji, użyj Przelewu na telefon BLIK (${BLIK_PHONE}).`
    );
    pushToast(
      'Szybki BLIK — tryb bezpośredni',
      `Użyj Przelewu na telefon BLIK (${BLIK_PHONE}) na kwotę ${blikAmount} PLN w aplikacji banku.`,
      'info'
    );
  };

  const renderLegalBody = (doc: 'privacy' | 'donation') =>
    doc === 'privacy' ? (
      <>
        <p>
          <strong>1. Administrator Danych:</strong> Administratorem danych osobowych przetwarzanych w
          ekosystemie DCD · DilloCrocodillo (MTC Grupa) jest twórca platformy <strong>{CONTACT_NAME}</strong>{' '}
          (kontakt telefoniczny: <span className="font-mono">{CONTACT_PHONE}</span>).
        </p>
        <p>
          <strong>2. Zakres przetwarzania i bezpieczeństwo:</strong> Aplikacja korzysta z uwierzytelniania
          Google (Firebase Auth) do obsługi kont klientów, koszyka zamówień, paszportów Phygital NFC (DPP)
          oraz prywatnych kart Opiekunów Cyfrowych. Dane wrażliwe płatności nie są gromadzone ani
          przechowywane po stronie aplikacji — transakcje online realizowane są przez zewnętrznego
          operatora lub dobrowolny przelew BLIK na telefon / przelew bankowy bezpośrednio w aplikacji
          bankowej użytkownika.
        </p>
        <p>
          <strong>3. Ochrona lokalizacji dzikich gadów (In-Situ):</strong> Współrzędne osobników chronionych
          CITES / IUCN objęte są obowiązkową warstwą abstrakcji (blurring ±25 km) oraz opóźnieniem
          publikacji w celu przeciwdziałania kłusownictwu.
        </p>
        <p>
          <strong>4. Ochrona wieku 18+ i prywatność kart Opiekuna:</strong> Kategoria akcesoriów dla palaczy
          wymaga jednorazowej weryfikacji pełnoletności w sesji przeglądarki. Cyfrowo-fizyczne karty
          Opiekunów Cyfrowych są widoczne wyłącznie dla przypisanego opiekuna oraz administratora platformy.
        </p>
        <p>
          <strong>5. Prawa użytkownika:</strong> Użytkownik ma prawo wglądu, korekty danych w Panelu Klienta
          oraz żądania usunięcia konta i historii zamówień kontaktując się pod numerem{' '}
          <span className="font-mono">{CONTACT_PHONE}</span>.
        </p>
      </>
    ) : (
      <>
        <p>
          <strong>§1. Postanowienia ogólne i dane Twórcy:</strong> Niniejszy regulamin określa zasady
          przekazywania dobrowolnych datków (darowizn w symbolicznych kwotach, np. 5 PLN, 10 PLN, 15 PLN
          lub innych) na rzecz Twórcy platformy cyfrowej DCD —{' '}
          <strong>DilloCrocoDillo – {CONTACT_NAME}</strong> (kontakt:{' '}
          <span className="font-mono">{CONTACT_PHONE}</span>).
        </p>
        <p>
          <strong>§2. Kanał BLIK na telefon, przelewy bankowe i przeznaczenie datku dla Twórcy:</strong>{' '}
          Dobrowolny datek realizowany przez Szybki BLIK na telefon (poza Stripe — do decyzji Mikro, czy zostaje) (<strong className="font-mono">{BLIK_PHONE}</strong>),
          przelewem krajowym PLN (<span className="font-mono">{PL_BANK.accountRaw}</span>) lub przelewem
          zagranicznym IBAN (<span className="font-mono">{INTL_BANK.ibanFormatted}</span>) bezpośrednio w
          aplikacji bankowej darczyńcy trafia bezpośrednio na rzecz Twórcy (
          <strong>DilloCrocoDillo – {CONTACT_NAME}</strong>) i jest wykorzystywany przez Twórcę na jego
          własne cele, rozwój, utrzymanie oraz pracę twórczą. Platforma nie pobiera środków
          automatycznie i nie przechowuje danych bankowych darczyńcy.
        </p>
        <p>
          <strong>§3. Rozdzielenie finansowania na rzecz gadów:</strong> Środki przeznaczane na rzecz
          żyjących gadów, ogrodów zoologicznych i ośrodków partnerskich pochodzą wyłącznie z ustalonego
          zysku (np. 10%–15% przychodu z dedykowanych dropów, certyfikacji i produktów Marketplace) lub z
          wyznaczonego finansowania programu Opiekuna Gadów, a <strong>nie</strong> z dobrowolnego datku
          BLIK na telefon ani przelewów bankowych przekazywanych dla Twórcy.
        </p>
        <p>
          <strong>§4. Działalność nierejestrowana i limit przychodu:</strong> Do czasu
          osiągnięcia przychodu wymagającego odrębnej rejestracji działalności gospodarczej,
          platforma działa w trybie <strong>działalności nierejestrowanej</strong>, zgłaszanej i
          rozliczanej zgodnie z obowiązującymi przepisami prawa w granicach przychodu
          nieprzekraczającego <strong>10 000 zł na kwartał</strong>.
        </p>
        <p>
          <strong>§5. Dobrowolność i charakter nieodpłatny:</strong> Datek dla Twórcy ma charakter w pełni
          dobrowolnej darowizny, nie stanowi zakupu towaru ani usługi komercyjnej i jest niezależny od
          zamówień w Marketplace oraz aktywacji Kart Opiekuna Cyfrowego.
        </p>
      </>
    );

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-[#332C1D] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#E4CA86]">DCD · DilloCrocodillo · MTC Grupa</p>
          <h1 className="font-stencil text-3xl sm:text-4xl uppercase tracking-[0.03em] text-[#F5EFE0]">
            Datek dla Twórcy, Kontakt i Dokumenty
          </h1>
          <p className="text-sm text-[#B4AA8C] max-w-2xl">
            Szybki BLIK na telefon, przelew na polski rachunek oraz przelew zagraniczny w PLN dla Twórcy platformy, kontakt z DCD, Regulamin Datku i Polityka Prywatności.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setStartGateOpen(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] bg-[#15120C] text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          Wróć na stronę logowania
        </button>
      </div>

      {/* Quick Tiles: Kafelek BLIK (Szybki BLIK) · Kafelek Regulamin Datku · Kafelek Polityka Prywatności */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={handleQuickBlikPhone}
          className="text-left p-5 rounded-xl bg-[#15120C] border border-[#DFB85B]/65 hover:border-[#DFB85B] transition-colors flex items-start justify-between gap-3 cursor-pointer"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-[0.06em] text-[#DFB85B]">
              <Zap className="w-3 h-3" />
              Kafelek Szybki BLIK
            </span>
            <p className="text-base font-semibold text-[#F5EFE0]">BLIK na tel: {BLIK_PHONE}</p>
            <p className="text-xs text-[#B4AA8C]">Szybki BLIK ({blikAmount} PLN) · kliknij, aby skopiować</p>
          </div>
          <HeartHandshake className="w-5 h-5 text-[#DFB85B] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveDocTab('donation');
            setLegalModal('donation');
          }}
          className="text-left p-5 rounded-xl bg-[#15120C] border border-[#332C1D] hover:border-[#DFB85B] transition-colors flex items-start justify-between gap-3 cursor-pointer"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#E4CA86]">
              Kafelek Regulamin Datku
            </span>
            <p className="text-base font-semibold text-[#F5EFE0]">Regulamin Datku DCD</p>
            <p className="text-xs text-[#B4AA8C]">Zasady §1–§5 i rozdzielenie środków</p>
          </div>
          <FileText className="w-5 h-5 text-[#DFB85B] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveDocTab('privacy');
            setLegalModal('privacy');
          }}
          className="text-left p-5 rounded-xl bg-[#15120C] border border-[#332C1D] hover:border-[#DFB85B] transition-colors flex items-start justify-between gap-3 cursor-pointer"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#E4CA86]">
              Kafelek Polityka Prywatności
            </span>
            <p className="text-base font-semibold text-[#F5EFE0]">Polityka Prywatności</p>
            <p className="text-xs text-[#B4AA8C]">Dane osobowe i ochrona in-situ</p>
          </div>
          <ShieldCheck className="w-5 h-5 text-[#DFB85B] shrink-0" />
        </button>
      </div>

      {/* Main Row: Szybki BLIK Card + Contact DCD Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Szybki BLIK Card */}
        <article className="lg:col-span-7 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#E4CA86]">Dobrowolna darowizna · Szybki BLIK</span>
                <h2 className="text-xl font-semibold text-[#F5EFE0]">BLIK na telefon dla Twórcy</h2>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
                <button
                  type="button"
                  onClick={() => setBlikMode('phone')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    blikMode === 'phone'
                      ? 'bg-[#DFB85B] text-[#0B0A07]'
                      : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  Szybki BLIK na telefon
                </button>
                <button
                  type="button"
                  onClick={() => setBlikMode('code')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    blikMode === 'code'
                      ? 'bg-[#DFB85B] text-[#0B0A07]'
                      : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
                  }`}
                >
                  Kod BLIK (6 cyfr)
                </button>
              </div>
            </div>

            <p className="text-sm text-[#B4AA8C] leading-relaxed">
              Wesprzyj projekt DCD · DilloCrocodillo szybkim BLIKIEM dla Twórcy (<strong className="text-[#F5EFE0]">DilloCrocoDillo – {CONTACT_NAME}</strong>). Środki z datków Twórca przeznacza na swoje cele, utrzymanie i pracę twórczą.
            </p>

            {/* Amount Selector + Custom Amount */}
            <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#9A8F73]">
                    Numer BLIK na telefon
                  </span>
                  <p className="font-mono text-2xl font-bold text-[#DFB85B] tabular-nums">{BLIK_PHONE}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Kwota Szybkiego BLIKA">
                  {[5, 10, 15, 25, 50].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBlikAmount(amt)}
                      className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                        blikAmount === amt
                          ? 'bg-[#DFB85B] text-[#0B0A07]'
                          : 'bg-[#1E1A11] border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]'
                      }`}
                    >
                      {amt} zł
                    </button>
                  ))}
                  <div className="inline-flex items-center gap-1 bg-[#1E1A11] border border-[#332C1D] rounded-lg px-2 py-1">
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={blikAmount}
                      onChange={(e) => setBlikAmount(Math.max(1, Number(e.target.value) || 1))}
                      aria-label="Własna kwota BLIK w PLN"
                      className="w-12 bg-transparent text-xs font-mono text-[#F5EFE0] text-right focus:outline-none tabular-nums"
                    />
                    <span className="text-[11px] font-mono text-[#9A8F73]">PLN</span>
                  </div>
                </div>
              </div>

              {blikMode === 'code' && (
                <form
                  onSubmit={handleQuickBlikCodeSubmit}
                  className="pt-3 border-t border-[#332C1D] flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={quickBlikCode}
                    onChange={(e) => setQuickBlikCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Wpisz 6-cyfrowy kod BLIK"
                    className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#15120C] border border-[#4D422B] text-sm font-mono tracking-[0.22em] text-[#F5EFE0] placeholder:tracking-normal placeholder:text-[#8C8266] focus:border-[#DFB85B]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] text-xs font-bold uppercase tracking-[0.04em] whitespace-nowrap cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    <span>Szybki BLIK ({blikAmount} PLN)</span>
                  </button>
                </form>
              )}
            </div>

            {blikConfirmOpen && (
              <div className="p-4 rounded-xl bg-[#1E1A11] border border-[#DFB85B]/45 flex items-start justify-between gap-3 text-xs text-[#E8DFC5]">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#DFB85B] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    {blikQuickFeedback || (
                      <>
                        Otwórz aplikację bankową → wybierz <strong>Przelew na telefon BLIK</strong> → odbiorca{' '}
                        <strong className="font-mono text-[#DFB85B]">{BLIK_PHONE}</strong> → kwota{' '}
                        <strong className="font-mono text-[#DFB85B] tabular-nums">{blikAmount} PLN</strong> → tytuł:{' '}
                        <em>{TRANSFER_TITLE}</em>.
                      </>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setBlikConfirmOpen(false)}
                  className="text-[#9A8F73] hover:text-[#F5EFE0] px-2 py-0.5 cursor-pointer shrink-0"
                >
                  Zamknij
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#332C1D]">
            <button
              type="button"
              onClick={() =>
                void copyText(
                  'blik_title',
                  TRANSFER_TITLE,
                  'Skopiowano tytuł przelewu',
                  TRANSFER_TITLE
                )
              }
              className="text-xs font-medium text-[#E4CA86] hover:underline cursor-pointer"
            >
              {copiedKey === 'blik_title' ? 'Skopiowano tytuł przelewu' : 'Kopiuj tytuł przelewu'}
            </button>
            <button
              type="button"
              onClick={handleQuickBlikPhone}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] text-xs font-bold uppercase tracking-[0.04em] transition-colors cursor-pointer"
            >
              {copiedKey === 'blik_phone' ? <Check className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
              <span>
                {copiedKey === 'blik_phone'
                  ? 'Skopiowano numer BLIK'
                  : `Szybki BLIK · Kopiuj numer (${blikAmount} PLN)`}
              </span>
            </button>
          </div>
        </article>

        {/* Contact Card */}
        <article className="lg:col-span-5 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#E4CA86]">Twórca Platformy Cyfrowej DCD · MTC Grupa</span>
                <h2 className="text-xl font-semibold text-[#F5EFE0]">Kontakt z DCD</h2>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5 text-[#DFB85B]" />
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1">
                <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#9A8F73]">
                  Twórca i administrator danych
                </span>
                <p className="text-base font-semibold text-[#F5EFE0]">
                  DilloCrocoDillo – {CONTACT_NAME}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#9A8F73]">
                    Telefon kontaktowy
                  </span>
                  <p className="font-mono text-lg font-bold text-[#DFB85B] tabular-nums">
                    {CONTACT_PHONE}
                  </p>
                </div>
                <a
                  href={`tel:${CONTACT_PHONE.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] hover:text-[#DFB85B] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Zadzwoń</span>
                </a>
              </div>

              <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-[#9A8F73]">
                  Kontakt MTC / Dillo Crocodillo
                </span>
                <p className="text-sm text-[#D6CAA8] leading-relaxed">
                  Telefon MTC:{' '}
                  <a
                    href={`tel:+48${MTC_CONTACT_PHONE}`}
                    className="font-mono font-bold text-[#DFB85B] tabular-nums hover:underline"
                  >
                    {MTC_CONTACT_PHONE_DISPLAY} (PL)
                  </a>
                  <br />
                  E-mail:{' '}
                  <a
                    href={`mailto:${DCD_CONTACT_EMAIL}`}
                    className="font-semibold text-[#DFB85B] hover:underline break-all"
                  >
                    {DCD_CONTACT_EMAIL}
                  </a>
                </p>
                <p className="text-xs text-[#9A8F73] leading-relaxed">
                  {CONTACT_TRANSLATOR_INFO}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#332C1D] flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="inline-flex items-center gap-1.5 text-[#D6CAA8] hover:text-[#DFB85B] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#DFB85B]" />
              <span>Polityka Prywatności</span>
            </button>
            <button
              type="button"
              onClick={() => setView('home')}
              className="text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer"
            >
              Wróć na stronę główną
            </button>
          </div>
        </article>
      </div>

      {/* Bank Transfers: Polski rachunek PLN + Przelew zagraniczny PLN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Polski rachunek (Złoty polski) */}
        <article className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#E4CA86]">Przelew krajowy · {PL_BANK.currency}</span>
                <h2 className="text-xl font-semibold text-[#F5EFE0]">
                  Datek przelewem — Polski rachunek
                </h2>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-[#DFB85B]" />
              </div>
            </div>

            <dl className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
                <dt className="text-[#9A8F73]">Odbiorca (Polska)</dt>
                <dd className="text-sm font-semibold text-[#F5EFE0] mt-1">{PL_BANK.recipient}</dd>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <dt className="text-[#9A8F73]">Numer konta (Złoty polski)</dt>
                  <dd className="font-mono text-sm sm:text-base font-bold text-[#DFB85B] mt-1 break-all tabular-nums">
                    {PL_BANK.accountRaw}
                  </dd>
                  <p className="font-mono text-[11px] text-[#8C8266] mt-0.5">{PL_BANK.accountFormatted}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'pl_account',
                      PL_BANK.accountRaw,
                      'Skopiowano polski numer konta',
                      PL_BANK.accountRaw
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] hover:text-[#DFB85B] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {copiedKey === 'pl_account' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'pl_account' ? 'Skopiowano' : 'Kopiuj konto'}</span>
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1">
                <dt className="text-[#9A8F73]">Nazwa i adres banku</dt>
                <dd className="text-sm font-medium text-[#F5EFE0]">{PL_BANK.bankName}</dd>
                <dd className="text-xs text-[#B4AA8C]">{PL_BANK.bankAddress}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-[#332C1D] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[#9A8F73]">Tytuł: {TRANSFER_TITLE}</span>
            <button
              type="button"
              onClick={() =>
                void copyText(
                  'pl_all',
                  `Odbiorca: ${PL_BANK.recipient}\nNumer konta: ${PL_BANK.accountRaw}\nBank: ${PL_BANK.bankName}, ${PL_BANK.bankAddress}\nTytuł: ${TRANSFER_TITLE}`,
                  'Skopiowano dane do przelewu PLN'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] text-xs font-bold cursor-pointer"
            >
              {copiedKey === 'pl_all' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'pl_all' ? 'Skopiowano dane' : 'Kopiuj komplet danych'}</span>
            </button>
          </div>
        </article>

        {/* Przelew zagraniczny (Złoty polski PLN) */}
        <article className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#E4CA86]">{INTL_BANK.currency}</span>
                <h2 className="text-xl font-semibold text-[#F5EFE0]">
                  Datek przelewem — Przelew zagraniczny
                </h2>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center shrink-0">
                <Globe2 className="w-5 h-5 text-[#DFB85B]" />
              </div>
            </div>

            <dl className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
                <dt className="text-[#9A8F73]">Odbiorca</dt>
                <dd className="text-sm font-semibold text-[#F5EFE0] mt-1">{INTL_BANK.recipient}</dd>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <dt className="text-[#9A8F73]">IBAN</dt>
                  <dd className="font-mono text-sm sm:text-base font-bold text-[#DFB85B] mt-1 tabular-nums">
                    {INTL_BANK.ibanFormatted}
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText('intl_iban', INTL_BANK.ibanRaw, 'Skopiowano IBAN', INTL_BANK.ibanFormatted)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#F5EFE0] hover:border-[#DFB85B] hover:text-[#DFB85B] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {copiedKey === 'intl_iban' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'intl_iban' ? 'Skopiowano' : 'Kopiuj IBAN'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex items-center justify-between gap-2">
                  <div>
                    <dt className="text-[#9A8F73]">Kod BIC/SWIFT</dt>
                    <dd className="font-mono text-sm font-bold text-[#F5EFE0] mt-1">{INTL_BANK.bicSwift}</dd>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText('intl_bic', INTL_BANK.bicSwift, 'Skopiowano BIC/SWIFT', INTL_BANK.bicSwift)
                    }
                    className="p-2 rounded-lg bg-[#1E1A11] border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                    aria-label="Kopiuj kod BIC/SWIFT"
                  >
                    {copiedKey === 'intl_bic' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] flex items-center justify-between gap-2">
                  <div>
                    <dt className="text-[#9A8F73]">BIC banku korespondenta</dt>
                    <dd className="font-mono text-sm font-bold text-[#F5EFE0] mt-1">
                      {INTL_BANK.correspondentBic}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        'intl_corr',
                        INTL_BANK.correspondentBic,
                        'Skopiowano BIC banku korespondenta',
                        INTL_BANK.correspondentBic
                      )
                    }
                    className="p-2 rounded-lg bg-[#1E1A11] border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                    aria-label="Kopiuj BIC banku korespondenta"
                  >
                    {copiedKey === 'intl_corr' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-1">
                <dt className="text-[#9A8F73]">Nazwa i adres banku</dt>
                <dd className="text-sm font-medium text-[#F5EFE0]">{INTL_BANK.bankName}</dd>
                <dd className="text-xs text-[#B4AA8C]">{INTL_BANK.bankAddress}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-[#332C1D] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[#9A8F73]">Waluta: Złoty polski (PLN)</span>
            <button
              type="button"
              onClick={() =>
                void copyText(
                  'intl_all',
                  `Odbiorca: ${INTL_BANK.recipient}\nIBAN: ${INTL_BANK.ibanFormatted}\nKod BIC/SWIFT: ${INTL_BANK.bicSwift}\nBank: ${INTL_BANK.bankName}, ${INTL_BANK.bankAddress}\nBIC banku korespondenta: ${INTL_BANK.correspondentBic}\nTytuł: ${TRANSFER_TITLE}`,
                  'Skopiowano dane do przelewu zagranicznego'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] text-xs font-bold cursor-pointer"
            >
              {copiedKey === 'intl_all' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'intl_all' ? 'Skopiowano dane' : 'Kopiuj komplet danych'}</span>
            </button>
          </div>
        </article>
      </div>

      {/* Inline Full Legal Section (Regulamin Datku & Polityka Prywatności) */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#332C1D] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0F0D09]">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-[#15120C] border border-[#332C1D] w-fit">
            <button
              type="button"
              onClick={() => setActiveDocTab('donation')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeDocTab === 'donation'
                  ? 'bg-[#DFB85B] text-[#0B0A07]'
                  : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Regulamin Datku DCD</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDocTab('privacy')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeDocTab === 'privacy'
                  ? 'bg-[#DFB85B] text-[#0B0A07]'
                  : 'text-[#B4AA8C] hover:text-[#F5EFE0]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Polityka Prywatności</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setLegalModal(activeDocTab)}
            className="text-xs font-medium text-[#E4CA86] hover:underline cursor-pointer text-left sm:text-right"
          >
            Otwórz w oknie dokumentu
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-4 text-xs sm:text-sm text-[#D6CAA8] leading-relaxed">
          <h3 className="text-lg font-semibold text-[#F5EFE0]">
            {activeDocTab === 'privacy'
              ? 'Polityka Prywatności Platformy DCD'
              : 'Regulamin Datku / Darowizny dla Twórcy Platformy Cyfrowej DCD'}
          </h3>
          {renderLegalBody(activeDocTab)}

          <div className="pt-4 border-t border-[#332C1D] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setActiveDocTab(activeDocTab === 'privacy' ? 'donation' : 'privacy')}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
            >
              {activeDocTab === 'privacy' ? 'Pokaż Regulamin Datku' : 'Pokaż Politykę Prywatności'}
            </button>
            <button
              type="button"
              onClick={() => setView('home')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
            >
              Rozumiem
            </button>
          </div>
        </div>
      </div>

      {/* Legal Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="max-w-2xl w-full bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#332C1D] flex items-center justify-between">
              <div>
                <p className="font-mono text-[11px] text-[#E4CA86] uppercase tracking-[0.08em]">
                  DCD · DILLOCROCODILLO · DOKUMENTACJA PRAWNA
                </p>
                <h2 className="text-lg font-semibold text-[#F5EFE0] mt-0.5">
                  {legalModal === 'privacy'
                    ? 'Polityka Prywatności Platformy DCD'
                    : 'Regulamin Datku / Darowizny dla Twórcy Platformy Cyfrowej DCD'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Zamknij dokument"
                onClick={() => setLegalModal(null)}
                className="p-2 rounded-lg text-[#9A8F73] hover:text-[#F5EFE0] hover:bg-[#1E1A11] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-[#D6CAA8] leading-relaxed">
              {renderLegalBody(legalModal)}
            </div>

            <div className="px-6 py-4 border-t border-[#332C1D] bg-[#0F0D09] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setLegalModal(legalModal === 'privacy' ? 'donation' : 'privacy')}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
              >
                {legalModal === 'privacy' ? 'Pokaż Regulamin Datku' : 'Pokaż Politykę Prywatności'}
              </button>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
              >
                Rozumiem
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

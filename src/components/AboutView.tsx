import React from 'react';
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Facebook,
  HeartHandshake,
  Info,
  Nfc,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CREATOR_FACEBOOK_URL } from '../lib/socialLinks';

export const AboutView: React.FC = () => {
  const { setView, reptiles, phygitalCards, mapSettings, siteConfig } = useApp();

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-10">
      {/* Header / Moved Platform Overview */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-7 sm:p-10 space-y-5">
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#E4CA86]">
          DCD · DilloCrocodillo (MTC Grupa) · O nas &amp; Ekosystem
        </p>
        <h1 className="font-stencil text-3xl sm:text-5xl uppercase tracking-[0.025em] text-[#F5EFE0] leading-[1.05]">
          {siteConfig.aboutHeadline}
        </h1>
        <p className="text-sm sm:text-base text-[#D6CAA8] leading-relaxed max-w-3xl">
          {siteConfig.aboutLead}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setView('map')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            Otwórz mapę live
          </button>
          <button
            type="button"
            onClick={() => setView('marketplace')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg border border-[#4D422B] bg-[#0F0D09] text-[#F5EFE0] hover:border-[#DFB85B] hover:text-[#DFB85B] cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            Marketplace DCD
          </button>
          <button
            type="button"
            onClick={() => setView('phygital')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg border border-[#4D422B] bg-[#0F0D09] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
          >
            <Nfc className="w-4 h-4" />
            Karty DCD &amp; NFC
          </button>
          <button
            type="button"
            onClick={() => setView('support')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B] hover:text-[#DFB85B] cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4" />
            Datek i Info
          </button>
        </div>
      </div>

      {/* 4 Structured Descriptions Requested by User: O nas, Info, Marketplace, Funkcja NFC */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. O NAS */}
        <article className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center text-[#DFB85B] shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E4CA86]">01 · Misja</p>
              <h2 className="text-xl font-semibold text-[#F5EFE0]">O nas — DCD · DilloCrocodillo</h2>
            </div>
          </div>

          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Jesteśmy niezależnym projektem przyrodniczo-kolekcjonerskim tworzonym w ramach{' '}
            <strong className="text-[#F5EFE0]">MTC Grupa</strong> przez{' '}
            <strong className="text-[#F5EFE0]">Daniela Leśniaka</strong>. Naszym celem jest edukacja o wszystkich
            gatunkach rzędu <em>Crocodilia</em>, dokumentowanie osobników żyjących w ogrodach zoologicznych
            (ex-situ) i w naturze (in-situ) oraz realne wsparcie projektów ochronnych.
          </p>

          <ul className="space-y-2 text-xs text-[#D6CAA8] leading-relaxed border-t border-[#332C1D] pt-4">
            <li>
              • <strong className="text-[#F5EFE0]">{reptiles.length} monitorowanych osobników</strong> z numerami
              mikroczipów ISO, liniami hodowlanymi, metrykami CITES/IUCN i podglądem na żywo.
            </li>
            <li>
              • <strong className="text-[#F5EFE0]">Atlas ZOO &amp; Gatunki</strong> łączący polskie i światowe
              ogrody zoologiczne z otwartymi bazami GBIF, iNaturalist i Wikimedia Commons.
            </li>
            <li>
              • <strong className="text-[#F5EFE0]">Opiekunowie Cyfrowi</strong> — każdy użytkownik może objąć
              wybranego gada patronatem i obserwować przypisane wsparcie ochronne.
            </li>
          </ul>
        </article>

        {/* 2. INFO */}
        <article className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center text-[#DFB85B] shrink-0">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E4CA86]">02 · Zasady i Bezpieczeństwo</p>
              <h2 className="text-xl font-semibold text-[#F5EFE0]">Info — jak działa portal</h2>
            </div>
          </div>

          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Platforma została zaprojektowana w modelu <strong className="text-[#F5EFE0]">Conservation-First</strong>.
            Pozycje GPS dzikich osobników chronionych gatunków (CITES I / in-situ) są automatycznie zabezpieczone
            warstwą abstrakcji (blur ±{mapSettings.blurRadiusKm} km) oraz opóźnieniem publikacji ({mapSettings.inSituDelayHours} h),
            aby chronić siedliska przed kłusownictwem.
          </p>

          <ul className="space-y-2 text-xs text-[#D6CAA8] leading-relaxed border-t border-[#332C1D] pt-4">
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#DFB85B] shrink-0 mt-0.5" />
              <span>
                Społeczność DCD pozwala na tworzenie własnego profilu, galerii zdjęć z kontrolą komentarzy,
                dodawanie znajomych i prywatne wiadomości.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-[#DFB85B] shrink-0 mt-0.5" />
              <span>
                Bezpośredni kontakt z Twórcą DCD: <strong className="text-[#F5EFE0]">Daniel Leśniak · tel. 667 040 109</strong>.
              </span>
            </li>
          </ul>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={CREATOR_FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-xs font-semibold text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B]"
            >
              <Facebook className="w-4 h-4" />
              Profil Facebook DCD
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => setView('support')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFB85B] hover:underline cursor-pointer"
            >
              Regulamin datku, BLIK i przelewy
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </article>

        {/* 3. MARKETPLACE */}
        <article className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center text-[#DFB85B] shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E4CA86]">03 · Kolekcje i Ekwipunek</p>
              <h2 className="text-xl font-semibold text-[#F5EFE0]">Opis Marketplace DCD</h2>
            </div>
          </div>

          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            <strong className="text-[#F5EFE0]">Marketplace DCD</strong> to katalog 13 osobnych kategorii obejmujący odzież{' '}
            <em>Street Tactical System</em> (koszulki, bluzy, kurtki, spodnie cargo, czapki), maskotki, figurki kolekcjonerskie 3D,
            militaria, farby/spraye, akcesoria oraz edycje z kartami Phygital NFC.
          </p>

          <ul className="space-y-2 text-xs text-[#D6CAA8] leading-relaxed border-t border-[#332C1D] pt-4">
            <li>
              • <strong className="text-[#F5EFE0]">Ekologiczne materiały:</strong> certyfikowana bawełna organiczna,
              tkaniny konopne EU oraz precyzyjne zdobienia (sitodruk, haft, grawer laserowy, tłoczenie 3D).
            </li>
            <li>
              • <strong className="text-[#F5EFE0]">Wbudowany patronat ochronny:</strong> wybrane produkty i dropy
              przekazują 10–15% wsparcia na wskazane osobniki gadów oraz naliczają bonusowe punkty{' '}
              <span className="font-mono text-[#DFB85B]">$DCD</span>.
            </li>
            <li>
              • <strong className="text-[#F5EFE0]">Pełna obsługa zamówień:</strong> koszyk, statusy przesyłek i
              powiadomienia w Panelu Klienta.
            </li>
          </ul>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setView('marketplace')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFB85B] hover:underline cursor-pointer"
            >
              Przejdź do Marketplace DCD
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </article>

        {/* 4. FUNKCJA NFC */}
        <article className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#4D422B] flex items-center justify-center text-[#DFB85B] shrink-0">
              <Nfc className="w-5 h-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E4CA86]">04 · Technologia Phygital &amp; DPP</p>
              <h2 className="text-xl font-semibold text-[#F5EFE0]">Opis funkcji NFC i Kart DCD</h2>
            </div>
          </div>

          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Funkcja <strong className="text-[#F5EFE0]">Phygital NFC</strong> łączy fizyczną kartę lub metkę przy
            produkcie z jego cyfrowym odpowiednikiem —{' '}
            <strong className="text-[#F5EFE0]">Cyfrowym Paszportem Produktu (DPP)</strong> zabezpieczonym
            kryptograficznym skrótem SHA-256 ({phygitalCards.length} certyfikatów w rejestrze).
          </p>

          <ul className="space-y-2 text-xs text-[#D6CAA8] leading-relaxed border-t border-[#332C1D] pt-4">
            <li className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-[#DFB85B] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#F5EFE0]">Zbliżeniowa weryfikacja Web NFC / QR:</strong> przyłóż kartę z
                chipem NTAG 216 lub NTAG 424 DNA do telefonu (lub wpisz kod UID / zeskanuj QR{' '}
                <span className="font-mono">/verify/...</span>), aby potwierdzić oryginalność.
              </span>
            </li>
            <li>
              • <strong className="text-[#F5EFE0]">Aktywacja własności:</strong> po zalogowaniu możesz przypisać
              nieaktywowaną kartę do swojej kolekcji w portalu i pobrać certyfikat DPP.
            </li>
            <li>
              • <strong className="text-[#F5EFE0]">Konfigurator edycji (19 – 39 000 PLN):</strong> od kart cyfrowych
              i eko-papieru konopnego po bio-żywicę, karbon z wege-imitacją łuski oraz unikaty ze srebra i złota
              z indywidualnym grawerem i funkcjami kodowymi VIP / ZOO Pass.
            </li>
          </ul>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setView('phygital')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFB85B] hover:underline cursor-pointer"
            >
              Otwórz skaner i konfigurator Kart DCD
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
};

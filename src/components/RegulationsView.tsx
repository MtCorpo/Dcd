import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  FileCheck2,
  HeartHandshake,
  Lock,
  MapPin,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DILLO_REGULATIONS_PARTS,
  LOGIN_SHORT_PRIVACY_NOTICE,
} from '../data/regulationsContent';

const PART_ICONS = [
  BookOpen,
  MapPin,
  Trash2,
  Lock,
  Scale,
  ShieldCheck,
];

export const RegulationsView: React.FC = () => {
  const { setView } = useApp();

  const scrollToPart = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      {/* Header */}
      <header className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#DFB85B]">
              Centrum Prawne i Prywatności · System MTC OS
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F5EFE0] tracking-tight">
              Regulaminy DilloCrocodillo, Ochrona Danych (RODO) i Protokół Anonimowości
            </h1>
            <p className="text-sm text-[#B4AA8C] leading-relaxed">
              Pełny zbiór zasad korzystania z aplikacji, społeczności, geolokalizacji z opóźnieniem
              i błędem 10–20 km, trwałego kasowania czatu (Zero-Retention), Marketplace oraz
              zabezpieczeń przed nieuprawnioną inwigilacją.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                setView('social');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2.5 rounded-xl bg-red-950/50 border border-red-500/40 text-xs font-semibold text-red-200 hover:bg-red-950/70 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Część VIII · Zgłoś profil</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setView('support');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2.5 rounded-xl bg-[#1E1A11] border border-[#DFB85B]/45 text-xs font-semibold text-[#DFB85B] hover:bg-[#2A2417] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Regulamin Datku &amp; Kontakt</span>
            </button>
          </div>
        </div>

        {/* Quick chapter navigation */}
        <nav
          aria-label="Spis części regulaminów"
          className="pt-3 border-t border-[#332C1D] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
        >
          {DILLO_REGULATIONS_PARTS.map((part, idx) => {
            const Icon = PART_ICONS[idx] || FileCheck2;
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => scrollToPart(part.id)}
                className="flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl bg-[#0F0D09] border border-[#2C2518] hover:border-[#DFB85B]/60 text-xs text-[#D6CAA8] hover:text-[#F5EFE0] transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#DFB85B] shrink-0" />
                <span className="truncate font-medium">
                  <strong className="text-[#DFB85B] mr-1.5">{part.partLabel}:</strong>
                  {part.title}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Parts I - VI */}
      <div className="space-y-6">
        {DILLO_REGULATIONS_PARTS.map((part, idx) => {
          const Icon = PART_ICONS[idx] || FileCheck2;
          return (
            <article
              key={part.id}
              id={part.id}
              className="scroll-mt-24 bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-start gap-3 pb-4 border-b border-[#332C1D]">
                <div className="w-10 h-10 rounded-xl bg-[#1E1A11] border border-[#DFB85B]/40 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#DFB85B]" />
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#DFB85B]">
                    {part.partLabel}
                  </p>
                  <h2 className="text-lg sm:text-xl font-bold text-[#F5EFE0] mt-0.5">
                    {part.title}
                  </h2>
                </div>
              </div>

              <div className="space-y-5">
                {part.clauses.map((clause) => (
                  <div key={clause.heading} className="space-y-2.5">
                    <h3 className="text-sm sm:text-base font-semibold text-[#E4CA86]">
                      {clause.heading}
                    </h3>
                    {clause.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="text-xs sm:text-sm text-[#C8BE9E] leading-relaxed">
                        {p}
                      </p>
                    ))}
                    {clause.bullets && clause.bullets.length > 0 && (
                      <ul className="space-y-2 pt-1 pl-4 border-l border-[#3E3523]">
                        {clause.bullets.map((b, bIdx) => (
                          <li
                            key={bIdx}
                            className="text-xs sm:text-sm text-[#D6CAA8] leading-relaxed list-disc ml-3"
                          >
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {/* Part VII & Part VIII Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <article
          id="part-7"
          className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 space-y-3"
        >
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#DFB85B]">
            CZĘŚĆ VII · KOMUNIKAT LOGOWANIA I REJESTRACJI
          </p>
          <h2 className="text-lg font-bold text-[#F5EFE0]">
            {LOGIN_SHORT_PRIVACY_NOTICE.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#C8BE9E] leading-relaxed">
            {LOGIN_SHORT_PRIVACY_NOTICE.body}
          </p>
        </article>

        <article
          id="part-8"
          className="bg-[#15120C] border border-red-500/35 rounded-2xl p-6 space-y-4"
        >
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-red-300">
              CZĘŚĆ VIII · MODERACJA SPOŁECZNOŚCI
            </p>
            <h2 className="text-lg font-bold text-[#F5EFE0] mt-0.5">
              Rubryka „Zgłoś profil” i trwałe usuwanie naruszeń
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#C8BE9E] leading-relaxed">
            Zauważyłeś zdjęcie lub profil naruszający regulamin (nagość, treści obraźliwe,
            bezprawne lub naruszenie prywatności)? Zgłoś profil bezpośrednio w zakładce{' '}
            <strong className="text-[#F5EFE0]">Społeczność → Regulamin i Zgłoś profil</strong>.
            Zatwierdzenie naruszenia powoduje trwałe usunięcie zdjęcia i profilu bez ostrzeżenia.
          </p>
          <button
            type="button"
            onClick={() => {
              setView('social');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-4 py-2.5 rounded-xl bg-red-600/85 hover:bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>Przejdź do formularza „Zgłoś profil”</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </article>
      </div>
    </section>
  );
};

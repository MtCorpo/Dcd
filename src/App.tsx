import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LiveMapView } from './components/LiveMapView';
import { GalleryView } from './components/GalleryView';
import { MarketplaceView } from './components/MarketplaceView';
import { PhygitalView } from './components/PhygitalView';
import { ClientPanel } from './components/ClientPanel';
import { AdminPanel } from './components/AdminPanel';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { BrandLogo } from './components/BrandLogo';
import { SupportAndLegalBar } from './components/SupportAndLegalBar';
import { CrocodiliaAtlasView } from './components/CrocodiliaAtlasView';
import { StartPortalView } from './components/StartPortalView';
import { SocialProfileView } from './components/SocialProfileView';
import { VideoMemView } from './components/VideoMemView';
import { AboutView } from './components/AboutView';
import { RegulationsView } from './components/RegulationsView';
import { FriendsCallOverlay } from './components/FriendsCallOverlay';
import { CallProvider } from './context/CallContext';
import {
  CONTACT_TRANSLATOR_INFO,
  DCD_CONTACT_EMAIL,
  MTC_CONTACT_PHONE,
  MTC_CONTACT_PHONE_DISPLAY,
} from './lib/contact';
import firebaseConfig from '../firebase-applet-config.json';

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] no-print"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`bg-[#15120C] border rounded-xl p-4 shadow-xl flex items-start justify-between gap-3 ${
            t.tone === 'error'
              ? 'border-red-500/60'
              : t.tone === 'warning'
              ? 'border-amber-400/60'
              : t.tone === 'success'
              ? 'border-[#DFB85B]/70'
              : 'border-[#4D422B]'
          }`}
        >
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#F5EFE0]">{t.title}</p>
            {t.description && (
              <p className="text-[11px] text-[#B4AA8C] leading-relaxed break-words">{t.description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Zamknij komunikat"
            onClick={() => dismissToast(t.id)}
            className="text-[#8C8266] hover:text-[#F5EFE0] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const AppShell: React.FC = () => {
  const {
    view,
    setView,
    isAdmin,
    quotaExceeded,
    verifyTokenId,
    startGateOpen,
    setStartGateOpen,
    siteConfig,
  } = useApp();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const enterAsGuest = () => {
    setStartGateOpen(false);
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const enterAfterLogin = () => {
    setStartGateOpen(false);
    setView('social');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reopenStartGate = () => {
    setStartGateOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSupportFromStartGate = () => {
    setStartGateOpen(false);
    setView('support');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const firestoreUpgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

  if (startGateOpen && !verifyTokenId) {
    return (
      <>
        <StartPortalView
          onEnterAsGuest={enterAsGuest}
          onEnterAfterLogin={enterAfterLogin}
          onOpenSupport={openSupportFromStartGate}
        />
        <ToastStack />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0A07] text-[#F5EFE0]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {quotaExceeded && (
        <div className="bg-amber-950 border-b border-amber-700 text-amber-100 px-4 py-2.5 text-xs text-center no-print">
          Przekroczono dzienny limit zapytań Firestore (reset o północy czasu PT).{' '}
          <a
            href={firestoreUpgradeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold"
          >
            Zarządzaj planem w konsoli Firebase
          </a>
          .
        </div>
      )}

      <Header />

      {siteConfig.showPromoBanner && siteConfig.promoBannerText.trim().length > 0 && (
        <div className="bg-[var(--color-accent)] text-[#0B0A07] px-4 py-2 text-xs font-bold tracking-[0.04em] text-center no-print">
          {siteConfig.promoBannerText}
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && <HeroSection />}
        {view === 'about' && <AboutView />}
        {view === 'map' && <LiveMapView />}
        {view === 'atlas' && <CrocodiliaAtlasView />}
        {view === 'gallery' && <GalleryView />}
        {view === 'marketplace' && <MarketplaceView />}
        {view === 'phygital' && <PhygitalView />}
        {view === 'social' && <SocialProfileView />}
        {view === 'videomem' && <VideoMemView />}
        {view === 'legal' && <RegulationsView />}
        {view === 'support' && <SupportAndLegalBar />}
        {view === 'client' && <ClientPanel />}
        {view === 'admin' && <AdminPanel />}
      </main>

      <footer className="border-t border-[#332C1D] bg-[#0F0D09] no-print">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-8 text-xs text-[#9A8F73]">
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="DCD DilloCrocodillo — powrót na górę"
              className="block cursor-pointer text-left"
            >
              <BrandLogo variant="full" className="w-44 sm:w-52" />
            </button>
            <p className="max-w-md leading-relaxed">
              © {new Date().getFullYear()} DCD · DilloCrocodillo (MTC Grupa). Monitoring gadów, ochrona lokalizacji wrażliwych, Marketplace oraz paszporty DPP.
            </p>
            <address className="max-w-md leading-relaxed not-italic">
              Dillo Crocodillo / DCD (MTC MicroTechCorpo) · tel.{' '}
              <a
                href={`tel:+48${MTC_CONTACT_PHONE}`}
                className="font-mono text-[#D6CAA8] hover:text-[#DFB85B] transition-colors"
              >
                {MTC_CONTACT_PHONE_DISPLAY} (PL)
              </a>{' '}
              ·{' '}
              <a
                href={`mailto:${DCD_CONTACT_EMAIL}`}
                className="text-[#D6CAA8] hover:text-[#DFB85B] transition-colors break-all"
              >
                {DCD_CONTACT_EMAIL}
              </a>
              <span className="block mt-1">{CONTACT_TRANSLATOR_INFO}</span>
            </address>
          </div>
          <nav aria-label="Linki w stopce" className="flex flex-wrap items-center gap-6 font-medium">
            <button
              type="button"
              onClick={reopenStartGate}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Ekran startowy
            </button>
            <button
              type="button"
              onClick={() => {
                setView('about');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              O nas
            </button>
            <button
              type="button"
              onClick={() => {
                setView('map');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Mapa live
            </button>
            <button
              type="button"
              onClick={() => {
                setView('atlas');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Atlas ZOO &amp; Gatunki
            </button>
            <button
              type="button"
              onClick={() => {
                setView('gallery');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Galeria
            </button>
            <button
              type="button"
              onClick={() => {
                setView('marketplace');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => {
                setView('phygital');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Karty DCD
            </button>
            <button
              type="button"
              onClick={() => {
                setView('social');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Profil i Społeczność
            </button>
            <button
              type="button"
              onClick={() => {
                setView('legal');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Regulaminy i RODO
            </button>
            <button
              type="button"
              onClick={() => {
                setView('support');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Datek i Info
            </button>
            <button
              type="button"
              onClick={() => {
                setView('client');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-[#DFB85B] transition-colors cursor-pointer"
            >
              Panel klienta
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setView('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-[#DFB85B] hover:underline cursor-pointer"
              >
                Panel admina
              </button>
            )}
          </nav>
        </div>
      </footer>

      <CartCheckoutDrawer />
      <FriendsCallOverlay />
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <CallProvider>
        <AppShell />
      </CallProvider>
    </AppProvider>
  );
}

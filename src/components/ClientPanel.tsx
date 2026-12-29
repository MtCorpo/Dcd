import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Camera,
  Check,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Facebook,
  HeartHandshake,
  Lock,
  LogOut,
  MapPin,
  Nfc,
  Package,
  Shield,
  ShoppingBag,
  Smartphone,
  Ticket,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  isLikelyRealPersonName,
  resolveCommunityAvatar,
  resolveCommunityNickname,
  rollFreshRandomPseudonym,
} from '../lib/communityIdentity';
import { downloadDppCertificate, normalizeNfcUid } from '../lib/cryptoDpp';
import { CREATOR_FACEBOOK_URL, sanitizeExternalUrl } from '../lib/socialLinks';
import type { OrderStatus } from '../types';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../types';
import { BrandLogo } from './BrandLogo';
import { Web3GuardianAddon } from './Web3GuardianAddon';
import { SocialProfileView } from './SocialProfileView';

type ClientTab = 'orders' | 'collection' | 'zoo' | 'guardian' | 'web3' | 'notifications' | 'social' | 'profile';

const ORDER_STEPS: OrderStatus[] = ['pending', 'paid', 'packed', 'shipped', 'delivered'];

function formatDateValue(val: unknown): string {
  if (!val) return '—';
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleString('pl-PL');
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const sec = (val as { seconds: number }).seconds;
    return new Date(sec * 1000).toLocaleString('pl-PL');
  }
  return '—';
}

export const ClientPanel: React.FC = () => {
  const {
    user,
    profile,
    isAdmin,
    signInWithGoogle,
    signInWithFacebook,
    signInWithApple,
    logout,
    updateOwnProfile,
    orders,
    cancelOwnPendingOrder,
    myPhygitalCards,
    unclaimedPhygitalCards,
    claimPhygitalCard,
    myGuardianPassports,
    zooReservations,
    cancelZooReservation,
    web3Session,
    reptiles,
    notifications,
    unreadCount,
    pushPermission,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    setView,
    jumpToReptileOnMap,
    effectiveSandboxActive,
    mapSettings,
    myPublicProfile,
    updateSocialProfile,
    unreadMessagesCount,
    pendingFriendRequestsCount,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<ClientTab>('orders');
  const [nfcUidInput, setNfcUidInput] = useState('');
  const [pairItemType, setPairItemType] = useState<'hoodie' | 'tee' | 'card' | 'accessories'>('hoodie');
  const [pairingOrderCode, setPairingOrderCode] = useState<string | null>(null);
  const [nfcScanning, setNfcScanning] = useState(false);
  const [nfcMessage, setNfcMessage] = useState('');
  const [nfcError, setNfcError] = useState('');
  const [copiedVipCode, setCopiedVipCode] = useState(false);
  const [communityNick, setCommunityNick] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [facebookUrl, setFacebookUrl] = useState(CREATOR_FACEBOOK_URL);
  const [savingProfile, setSavingProfile] = useState(false);

  const myOrders = user ? orders.filter((o) => o.userId === user.uid) : [];
  const webNfcAvailable = typeof window !== 'undefined' && 'NDEFReader' in window;
  const vipDiscountCode = myPhygitalCards[0]
    ? `DCD-VIP-${myPhygitalCards[0].serialNumber.replace(/[^A-Z0-9]/gi, '').slice(-6).toUpperCase()}`
    : '';
  const activeZooResCount = zooReservations.filter((r) => r.status !== 'cancelled').length;

  const PAIRING_TYPE_LABELS: Record<'hoodie' | 'tee' | 'card' | 'accessories', string> = {
    hoodie: 'Bluza streetwearowa',
    tee: 'Koszulka oversize',
    card: 'Karta kolekcjonerska',
    accessories: 'Akcesoria / Czapka',
  };

  const activateCardInline = async (rawUid: string) => {
    const clean = normalizeNfcUid(rawUid);
    if (!clean) {
      setNfcError('Podaj kod UID chipu NFC (np. NFC-DC-2026-001).');
      return;
    }
    setNfcError('');
    setNfcScanning(true);
    setPairingOrderCode(clean);
    setNfcMessage(`Weryfikacja chipu ${clean} (${PAIRING_TYPE_LABELS[pairItemType]}) i podpisu DPP SHA-256...`);
    try {
      const claimed = await claimPhygitalCard(clean);
      setNfcUidInput('');
      setNfcMessage(
        `Sparowano ${PAIRING_TYPE_LABELS[pairItemType]} → ${claimed.serialNumber} · Treści ekskluzywne VIP są już odblokowane.`
      );
      pushToast(
        'Produkt Phygital sparowany',
        `${PAIRING_TYPE_LABELS[pairItemType]}: ${claimed.title} (${claimed.serialNumber})`,
        'success'
      );
    } catch (err) {
      setNfcMessage('');
      setNfcError(err instanceof Error ? err.message : 'Nie udało się aktywować karty NFC.');
    } finally {
      setNfcScanning(false);
      setPairingOrderCode(null);
    }
  };

  const scanWebNfcInline = async () => {
    setNfcError('');
    if (!webNfcAvailable) {
      setNfcError('Natywne Web NFC działa w Chrome na Androidzie. Użyj pola kodu UID lub przycisku testowego.');
      return;
    }
    try {
      setNfcScanning(true);
      setNfcMessage('Zbliż kartę Phygital NFC do tylnej części urządzenia...');
      const NdefCtor = (window as unknown as {
        NDEFReader: new () => {
          scan: () => Promise<void>;
          addEventListener: (
            t: 'reading' | 'readingerror',
            cb: (ev: { serialNumber?: string; message?: { records?: Array<{ recordType: string; data?: DataView }> } }) => void
          ) => void;
        };
      }).NDEFReader;
      const reader = new NdefCtor();
      await reader.scan();
      reader.addEventListener('reading', (ev) => {
        let extracted = ev.serialNumber || '';
        const textRec = ev.message?.records?.find((r) => r.recordType === 'text' && r.data);
        if (textRec?.data) {
          extracted = new TextDecoder().decode(textRec.data.buffer);
        }
        if (extracted) {
          void activateCardInline(extracted);
        } else {
          setNfcScanning(false);
          setNfcError('Nie udało się odczytać UID z chipu NFC.');
        }
      });
      reader.addEventListener('readingerror', () => {
        setNfcScanning(false);
        setNfcError('Błąd odczytu chipu NFC. Zbliż kartę ponownie.');
      });
    } catch (err) {
      setNfcScanning(false);
      setNfcError(err instanceof Error ? err.message : 'Odmówiono dostępu do czytnika NFC.');
    }
  };

  const copyVipDiscount = async () => {
    if (!vipDiscountCode) return;
    try {
      await navigator.clipboard.writeText(vipDiscountCode);
      setCopiedVipCode(true);
      window.setTimeout(() => setCopiedVipCode(false), 1800);
    } catch {
      pushToast('Kopiowanie niedostępne', vipDiscountCode, 'info');
    }
  };

  useEffect(() => {
    if (profile || user) {
      const fullName = profile?.displayName || user?.displayName || '';
      setDisplayName(fullName);
      if (profile?.firstName || profile?.lastName) {
        setFirstName(profile.firstName || '');
        setLastName(profile.lastName || '');
      } else {
        const parts = fullName.trim().split(/\s+/).filter(Boolean);
        setFirstName(parts[0] || '');
        setLastName(parts.slice(1).join(' ') || '');
      }
      setCommunityNick(
        resolveCommunityNickname(myPublicProfile?.displayName, user?.uid || 'dcd', fullName)
      );
      setPhone(profile?.phone || '');
      setShippingAddress(profile?.shippingAddress || '');
      const resolvedFb =
        profile?.facebookUrl !== undefined
          ? profile.facebookUrl
          : myPublicProfile?.facebookUrl !== undefined
          ? myPublicProfile.facebookUrl
          : CREATOR_FACEBOOK_URL;
      setFacebookUrl(resolvedFb);
    }
  }, [profile, myPublicProfile, user]);

  const effectiveProfileFb = sanitizeExternalUrl(
    profile?.facebookUrl !== undefined
      ? profile.facebookUrl
      : myPublicProfile?.facebookUrl !== undefined
      ? myPublicProfile.facebookUrl
      : CREATOR_FACEBOOK_URL
  );

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-5 py-20 text-center space-y-6">
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-10 space-y-5">
          <BrandLogo variant="full" className="w-48 mx-auto" />
          <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">Panel Klienta DCD · DilloCrocodillo</h1>
          <p className="text-sm text-[#B4AA8C] leading-relaxed">
            Zaloguj się jednym profilem MTC (Google, Facebook lub Apple), aby przeglądać historię zamówień, odbierać powiadomienia push
            o realizacji przesyłek oraz zarządzać swoją kolekcją paszportów Phygital NFC (DPP).
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors cursor-pointer"
          >
            Zaloguj się przez Google
          </button>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void signInWithFacebook()}
              className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#1877F2] text-white hover:opacity-90 transition-opacity cursor-pointer"
            >
              Zaloguj się przez Facebook
            </button>
            <button
              type="button"
              onClick={() => void signInWithApple()}
              className="px-6 py-3 text-sm font-semibold rounded-lg bg-black text-white border border-[#332C1D] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Zaloguj się przez Apple
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const combined = `${firstName} ${lastName}`.trim() || displayName.trim();
      await updateOwnProfile({
        displayName: combined || 'Klient',
        firstName,
        lastName,
        phone,
        shippingAddress,
        facebookUrl,
      });

      const knownPriv = combined || user.displayName || '';
      const safeNick = isLikelyRealPersonName(communityNick, knownPriv)
        ? rollFreshRandomPseudonym()
        : communityNick.trim();
      setCommunityNick(safeNick);

      await updateSocialProfile({
        displayName: safeNick,
        avatarUrl: resolveCommunityAvatar(myPublicProfile?.avatarUrl, user.uid),
        bio: myPublicProfile?.bio || 'Członek społeczności DCD · DilloCrocodillo.',
        commentPolicy: myPublicProfile?.commentPolicy || 'wszyscy',
        city: myPublicProfile?.city || '',
        favoriteSpecies: myPublicProfile?.favoriteSpecies || 'Crocodylus niloticus',
        facebookUrl,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 border-b border-[#332C1D] pb-6">
        <div className="flex items-center gap-4">
          {(myPublicProfile?.avatarUrl || profile?.photoURL || user.photoURL) && (
            <img
              src={myPublicProfile?.avatarUrl || profile?.photoURL || user.photoURL || ''}
              alt={myPublicProfile?.displayName || profile?.displayName || 'Avatar'}
              className="w-14 h-14 rounded-2xl object-cover border border-[#4D422B] shrink-0"
            />
          )}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#E4CA86]">
              Panel Klienta DCD · {profile?.email || user.email} · Rola:{' '}
              <strong className="text-[#F5EFE0] font-medium">
                {isAdmin ? 'Administrator (podgląd klienta)' : 'Klient'}
              </strong>
            </p>
            <h1 className="font-stencil text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">
              Witaj, {myPublicProfile?.displayName || profile?.displayName || user.displayName || 'Kolekcjonerze'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {effectiveProfileFb && (
            <a
              href={effectiveProfileFb}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] bg-[#1E1A11] text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B] whitespace-nowrap"
            >
              <Facebook className="w-3.5 h-3.5" />
              Profil FB
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setView('admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E1A11] border border-[#DFB85B]/60 text-[#DFB85B] hover:bg-[#332C1D] whitespace-nowrap cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              Przejdź do Panelu Admina
            </button>
          )}
          <button
            type="button"
            onClick={() => setView('marketplace')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#F5EFE0] hover:border-[#4D422B] whitespace-nowrap cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Sklep
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-[#B4AA8C] hover:text-[#F5EFE0] whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Wyloguj
          </button>
        </div>
      </div>

      {/* Push Notifications, Map Access, Phygital & $DCD Quick Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[#9A8F73]">Powiadomienia push</p>
            <p className="text-sm font-semibold text-[#F5EFE0]">
              {pushPermission === 'granted'
                ? 'Aktywne w przeglądarce'
                : pushPermission === 'denied'
                ? 'Zablokowane w przeglądarce'
                : 'Wyłączone'}
            </p>
          </div>
          {pushPermission !== 'granted' && (
            <button
              type="button"
              onClick={() => void enablePushNotifications()}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Włącz push
            </button>
          )}
        </div>

        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[#9A8F73]">Mapa ochrony Crocodilia</p>
            <p className="text-sm font-semibold text-[#F5EFE0]">
              {isAdmin
                ? effectiveSandboxActive
                  ? 'Tryb testowy Sandbox'
                  : 'Gotowa do podglądu'
                : 'Monitoring ex-situ & in-situ'}
            </p>
            <p className="text-[11px] text-[#9A8F73]">
              {isAdmin
                ? `Blur: ${mapSettings.blurEnabled ? `±${mapSettings.blurRadiusKm} km` : 'wył.'}`
                : 'Ochrona siedlisk aktywna'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('map')}
            className="text-xs text-[#DFB85B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Otwórz mapę
          </button>
        </div>

        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex items-center justify-between gap-4 tabular-nums">
          <div className="space-y-1">
            <p className="text-[#9A8F73]">Kolekcja Phygital DPP</p>
            <p className="text-sm font-semibold text-[#F5EFE0]">
              {myPhygitalCards.length} aktywowanych kart
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('phygital')}
            className="text-xs text-[#DFB85B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Skanuj NFC
          </button>
        </div>

        <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 flex items-center justify-between gap-4 tabular-nums">
          <div className="space-y-1">
            <p className="text-[#9A8F73] inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Saldo Memcoin $DCD</span>
            </p>
            <p className="font-mono text-sm font-semibold text-[#DFB85B]">
              {web3Session.dcdMemcoinBalance} $DCD
            </p>
            <p className="text-[11px] text-[#9A8F73]">
              Opiekun Cyfrowy: niedostępny · {web3Session.connected ? 'Web3 WŁ.' : 'AA Ready'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTab('web3')}
            className="text-xs text-[#D4AF37] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Web3 & DAO
          </button>
        </div>
      </div>

      {/* Main Sidebar + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 space-y-1 bg-[#15120C] border border-[#332C1D] rounded-xl p-2">
          {(
            [
              { id: 'orders', label: `Zamówienia (${myOrders.length})`, icon: Package },
              { id: 'collection', label: `Kolekcja DPP (${myPhygitalCards.length})`, icon: Nfc },
              { id: 'zoo', label: `Cyfrowy ZOO (${activeZooResCount})`, icon: Ticket },
              {
                id: 'guardian',
                label: 'Opiekun Cyfrowy — niedostępny',
                icon: HeartHandshake,
              },
              { id: 'web3', label: 'Web3, $DCD & DAO', icon: Wallet },
              {
                id: 'notifications',
                label: unreadCount > 0 ? `Powiadomienia (${unreadCount})` : 'Powiadomienia',
                icon: Bell,
              },
              {
                id: 'social',
                label:
                  unreadMessagesCount + pendingFriendRequestsCount > 0
                    ? `Społeczność, Zdjęcia (${unreadMessagesCount + pendingFriendRequestsCount})`
                    : 'Społeczność i Galeria',
                icon: Camera,
              },
              { id: 'profile', label: 'Profil i dostawa', icon: UserIcon },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#DFB85B] text-[#0B0A07] font-semibold'
                    : 'text-[#D6CAA8] hover:bg-[#1E1A11]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-5">
          {/* ORDERS TAB */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-[#F5EFE0]">Moje zamówienia i historia zakupów</h2>
              {myOrders.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-12 text-center space-y-4">
                  <p className="text-sm text-[#D6CAA8]">Nie masz jeszcze żadnych zamówień w Marketplace.</p>
                  <button
                    type="button"
                    onClick={() => setView('marketplace')}
                    className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    Przejdź do Marketplace
                  </button>
                </div>
              ) : (
                myOrders.map((order) => {
                  const stepIdx = ORDER_STEPS.indexOf(order.status);
                  const isCancelled = order.status === 'cancelled';

                  return (
                    <article
                      key={order.id}
                      className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 space-y-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#332C1D] pb-4">
                        <div className="space-y-1">
                          <div className="font-mono text-sm font-semibold text-[#F5EFE0]">
                            {order.orderNumber}
                          </div>
                          <div className="text-xs text-[#9A8F73]">
                            {formatDateValue(order.createdAt)} · {PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{' '}
                            <span className="font-mono">{order.paymentRef}</span>
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-mono text-lg font-semibold text-[#F5EFE0]">
                            {order.totalPln} PLN
                          </div>
                          <div
                            className={`text-xs font-medium ${
                              isCancelled
                                ? 'text-red-400'
                                : order.status === 'delivered'
                                ? 'text-[#DFB85B]'
                                : 'text-amber-300'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </div>
                        </div>
                      </div>

                      {/* Fulfillment Progress Stepper */}
                      {!isCancelled && (
                        <div className="grid grid-cols-5 gap-2 text-[11px]">
                          {ORDER_STEPS.map((st, idx) => {
                            const reached = idx <= stepIdx;
                            return (
                              <div key={st} className="space-y-1.5">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    reached ? 'bg-[#DFB85B]' : 'bg-[#332C1D]'
                                  }`}
                                />
                                <p className={reached ? 'text-[#F5EFE0] font-medium' : 'text-[#8C8266]'}>
                                  {ORDER_STATUS_LABELS[st].split(' ')[0]}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <ul className="space-y-1 text-xs text-[#D6CAA8]">
                        {order.itemsSummary.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#332C1D] text-xs text-[#9A8F73]">
                        <div className="space-y-0.5">
                          <p>Dostawa: {order.shippingAddress}</p>
                          {order.trackingCode && (
                            <p>
                              Numer przesyłki:{' '}
                              <span className="font-mono text-[#F5EFE0]">{order.trackingCode}</span>
                            </p>
                          )}
                          {order.issuedNfcCodes.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[#9A8F73]">Tagi NFC do sparowania:</span>
                              {order.issuedNfcCodes.map((code) => {
                                const normalizedCode = normalizeNfcUid(code);
                                const isPaired = myPhygitalCards.some(
                                  (c) =>
                                    normalizeNfcUid(c.nfcUid) === normalizedCode ||
                                    c.serialNumber.toUpperCase() === normalizedCode
                                );
                                return isPaired ? (
                                  <button
                                    key={code}
                                    type="button"
                                    onClick={() => setTab('collection')}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#102016] border border-[#10B981]/50 font-mono text-[11px] text-[#10B981] cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    Sparowano: {code}
                                  </button>
                                ) : (
                                  <button
                                    key={code}
                                    type="button"
                                    disabled={nfcScanning}
                                    onClick={() => void activateCardInline(code)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1E1A11] border border-[#DFB85B]/60 font-mono text-[11px] text-[#DFB85B] hover:bg-[#332C1D] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Nfc className="w-3 h-3" />
                                    {pairingOrderCode === normalizedCode ? 'Parowanie...' : `Sparuj ${code}`}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          {order.issuedNfcCodes.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setTab('collection')}
                              className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
                            >
                              Moje paszporty DPP
                            </button>
                          )}
                          {order.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void cancelOwnPendingOrder(order.id)}
                              className="text-xs text-red-400 hover:underline cursor-pointer"
                            >
                              Anuluj zamówienie
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* PHYGITAL COLLECTION TAB + INLINE NFC ACTIVATOR + EXCLUSIVE VIP CONTENT */}
          {tab === 'collection' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-[#F5EFE0]">
                    Moja kolekcja Phygital NFC (DPP) & Strefa VIP
                  </h2>
                  <p className="text-xs text-[#9A8F73] mt-0.5">
                    Skanuj chipy NFC z kart kolekcjonerskich, aby przypisać je do profilu i odblokować treści ekskluzywne.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('phygital')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                >
                  Pełny skaner i konfigurator
                </button>
              </div>

              {/* Inline NFC Quick Activator */}
              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-[#DFB85B] font-semibold">
                    <Smartphone className="w-4 h-4" />
                    <span>Sparuj zakup fizyczny / Szybka aktywacja chipu NFC</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#9A8F73]">
                    {webNfcAvailable ? 'Web NFC dostępne' : 'Tryb kodu UID'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#9A8F73]">Rodzaj zakupu:</span>
                  {(['hoodie', 'tee', 'card', 'accessories'] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPairItemType(id)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                        pairItemType === id
                          ? 'bg-[#DFB85B] text-[#0B0A07] border-[#DFB85B]'
                          : 'bg-[#0F0D09] text-[#D6CAA8] border-[#332C1D] hover:border-[#4D422B]'
                      }`}
                    >
                      {PAIRING_TYPE_LABELS[id]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={nfcScanning}
                    onClick={() => void scanWebNfcInline()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E1A11] border border-[#DFB85B]/60 text-[#DFB85B] font-semibold hover:bg-[#332C1D] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Nfc className="w-4 h-4" />
                    {nfcScanning ? 'Skanowanie...' : 'Skanuj NFC'}
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void activateCardInline(nfcUidInput);
                    }}
                    className="flex-1 flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={64}
                      value={nfcUidInput}
                      onChange={(e) => setNfcUidInput(e.target.value.toUpperCase())}
                      placeholder="np. NFC-DC-2026-001"
                      className="flex-1 px-3 py-2.5 font-mono bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] placeholder:text-[#8C8266] focus:border-[#DFB85B]"
                    />
                    <button
                      type="submit"
                      disabled={nfcScanning || !nfcUidInput.trim()}
                      className="px-4 py-2.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Aktywuj
                    </button>
                  </form>
                </div>

                {nfcMessage && (
                  <p className="text-[#10B981] bg-[#102016] border border-[#10B981]/40 rounded-lg px-3 py-2">
                    {nfcMessage}
                  </p>
                )}
                {nfcError && (
                  <p className="text-red-300 bg-red-950/30 border border-red-900/50 rounded-lg px-3 py-2">
                    {nfcError}
                  </p>
                )}

                {unclaimedPhygitalCards.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1E1A11]">
                    <span className="text-[11px] text-[#9A8F73]">Szybki test z wolnej puli:</span>
                    {unclaimedPhygitalCards.slice(0, 3).map((tag) => (
                      <button
                        key={tag.nfcUid}
                        type="button"
                        disabled={nfcScanning}
                        onClick={() => void activateCardInline(tag.nfcUid)}
                        className="px-2.5 py-1 rounded bg-[#0F0D09] border border-[#332C1D] font-mono text-[11px] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                      >
                        + {tag.nfcUid}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Exclusive Content Zone (Unlocked when >= 1 Phygital card registered) */}
              {myPhygitalCards.length > 0 ? (
                <div className="rounded-xl bg-[#101913] border border-[#10B981]/50 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2E23] pb-3">
                    <div className="inline-flex items-center gap-2">
                      <Crown className="w-5 h-5 text-[#DFB85B]" />
                      <div>
                        <h3 className="text-sm font-semibold text-[#F5EFE0]">
                          Strefa Ekskluzywna Posiadacza Karty Phygital (ODBLOKOWANA)
                        </h3>
                        <p className="text-[11px] text-[#10B981]">
                          Aktywne karty: {myPhygitalCards.length} · Rabat -15% w Cyfrowym Ogrodzie ZOO i Marketplace
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyVipDiscount()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F0D09] border border-[#DFB85B]/60 font-mono text-xs text-[#DFB85B] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedVipCode ? 'Skopiowano!' : vipDiscountCode}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {myPhygitalCards.slice(0, 3).map((card) => {
                      const linked = reptiles.find((r) => r.code === card.linkedReptileCode);
                      return (
                        <div
                          key={`vip-${card.nfcUid}`}
                          className="rounded-lg bg-[#0F0D09] border border-[#26382C] p-3.5 space-y-2"
                        >
                          <p className="font-mono text-[10px] text-[#DFB85B]">{card.serialNumber} · VIP FEED</p>
                          <p className="font-semibold text-[#F5EFE0]">
                            {linked ? linked.name : card.linkedReptileName || card.title}
                          </p>
                          <p className="text-[11px] text-[#B4AA8C] leading-relaxed">
                            {linked
                              ? `${linked.institutionName} · ${
                                  linked.sandboxLengthCm ? `${(linked.sandboxLengthCm / 100).toFixed(2)} m` : 'Dł. —'
                                } / ${linked.sandboxWeightKg ? `${linked.sandboxWeightKg} kg` : 'Waga —'} · ${
                                  linked.sandboxHealthStatus || linked.shortSummary
                                }`
                              : 'Dostęp do prywatnego kanału raportów karmienia i transmisji ZOO.'}
                          </p>
                          {linked && (
                            <button
                              type="button"
                              onClick={() => jumpToReptileOnMap(linked.code)}
                              className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline cursor-pointer"
                            >
                              <MapPin className="w-3 h-3" />
                              Telemetria na mapie live
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setView('atlas')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-semibold hover:bg-[#ECC972] cursor-pointer"
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      Rezerwuj bilety do ZOO (-15%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('map')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Otwórz Mapę Live
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#15120C] border border-dashed border-[#4D422B] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="flex items-start gap-3">
                    <Lock className="w-5 h-5 text-[#9A8F73] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-[#F5EFE0]">Strefa Ekskluzywna VIP — zablokowana</p>
                      <p className="text-[#9A8F73] leading-relaxed">
                        Zeskanuj lub aktywuj minimum 1 kartę Phygital NFC powyżej, aby odblokować prywatne raporty karmienia,
                        kod rabatowy -15% do Cyfrowego Ogrodu ZOO i certyfikat DPP.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Registered Cards Grid */}
              {myPhygitalCards.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-[#D6CAA8]">
                    Nie masz jeszcze aktywowanych cyfrowych paszportów DPP.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('phygital')}
                    className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1E1A11] text-[#F5EFE0] hover:bg-[#332C1D] cursor-pointer"
                  >
                    Otwórz pełny skaner NFC
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {myPhygitalCards.map((card) => (
                    <article
                      key={card.nfcUid}
                      className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-mono text-[#DFB85B]">
                            {card.serialNumber} · {card.nfcUid}
                          </p>
                          <h3 className="text-base font-semibold text-[#F5EFE0] mt-1">{card.title}</h3>
                          <p className="text-xs text-[#9A8F73]">
                            {card.dropName} · Edycja {card.edition}
                          </p>
                        </div>
                        <span className="text-[11px] text-[#10B981] font-medium shrink-0">Zweryfikowany</span>
                      </div>
                      <p className="text-[11px] font-mono text-[#9A8F73] truncate" title={card.dppHash}>
                        {card.dppHash}
                      </p>
                      <div className="pt-3 border-t border-[#332C1D] flex flex-wrap items-center justify-between gap-2 text-xs">
                        {card.linkedReptileCode ? (
                          <button
                            type="button"
                            onClick={() => jumpToReptileOnMap(card.linkedReptileCode)}
                            className="inline-flex items-center gap-1 text-sky-300 hover:underline cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            {card.linkedReptileCode}
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => downloadDppCertificate(card)}
                          className="inline-flex items-center gap-1 text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Certyfikat JSON
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DIGITAL ZOO RESERVATIONS & TOUR PLANS TAB */}
          {tab === 'zoo' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-[#F5EFE0]">
                    Cyfrowy Ogród ZOO — bilety i plany wycieczek
                  </h2>
                  <p className="text-xs text-[#9A8F73] mt-0.5">
                    Rezerwacje biletów do ogrodów partnerskich oraz zapisane harmonogramy wycieczek z Atlasu ZOO.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('atlas')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                >
                  Otwórz Atlas ZOO
                </button>
              </div>

              {zooReservations.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-12 text-center space-y-4">
                  <Ticket className="w-8 h-8 text-[#DFB85B] mx-auto" />
                  <p className="text-sm text-[#D6CAA8]">
                    Nie masz jeszcze żadnych rezerwacji biletów ani planów wycieczek ZOO.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('atlas')}
                    className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                  >
                    Przeglądaj ogrody partnerskie
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {zooReservations.map((res) => (
                    <article
                      key={res.id}
                      className="bg-[#15120C] border border-[#332C1D] rounded-xl p-5 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="font-mono text-[#DFB85B]">
                            {res.reservationCode} · {res.bookingType === 'ticket' ? 'Bilety wstępu' : 'Plan wycieczki'}
                            {res.phygitalDiscountApplied ? ' · Rabat VIP -15%' : ''}
                          </p>
                          <h3 className="text-sm font-semibold text-[#F5EFE0]">{res.zooName}</h3>
                          <p className="text-[#9A8F73] inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            {res.visitDate} · godz. {res.timeSlot} · {res.visitorsCount} os. · {res.city}, {res.country}
                          </p>
                        </div>
                        <div className="text-right space-y-1">
                          <span
                            className={`inline-block font-mono text-[11px] font-semibold ${
                              res.status === 'confirmed'
                                ? 'text-[#10B981]'
                                : res.status === 'planned'
                                ? 'text-sky-300'
                                : 'text-red-400'
                            }`}
                          >
                            {res.status === 'confirmed'
                              ? 'Potwierdzona'
                              : res.status === 'planned'
                              ? 'Zaplanowana'
                              : 'Anulowana'}
                          </span>
                          {res.totalPln > 0 && (
                            <p className="font-mono text-sm font-semibold text-[#F5EFE0] tabular-nums">
                              {res.totalPln} PLN
                            </p>
                          )}
                        </div>
                      </div>

                      {res.ticketSummary && <p className="text-[#D6CAA8]">{res.ticketSummary}</p>}
                      {res.tourStops && res.tourStops.length > 0 && (
                        <p className="text-[#B4AA8C]">
                          <strong className="text-[#E4CA86]">Przystanki trasy:</strong> {res.tourStops.join(' → ')}
                        </p>
                      )}
                      {res.notes && <p className="text-[#9A8F73] italic">{res.notes}</p>}

                      {res.status !== 'cancelled' && (
                        <div className="pt-2 border-t border-[#1E1A11] flex justify-end">
                          <button
                            type="button"
                            onClick={() => void cancelZooReservation(res.id)}
                            className="text-xs text-red-400 hover:underline cursor-pointer"
                          >
                            Anuluj rezerwację
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* GUARDIAN PASSPORTS TAB (PRIVATE TO GUARDIAN + ADMIN) */}
          {tab === 'guardian' && (
            <div className="space-y-5">
              <div className="bg-[#15120C] border border-[#4D422B] rounded-xl p-5 text-sm text-[#D6CAA8] space-y-1">
                <p className="font-semibold text-[#F5EFE0]">Opiekun Cyfrowy — niedostępny</p>
                <p className="text-xs">Funkcja cyfrowego opiekuna jest obecnie niedostępna. Nie przyjmujemy zapisów ani wpłat na ten program.</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#10B981]">
                    // GUARDIAN ACCESS · PRYWATNA KARTA CYFROWO-FIZYCZNA (TYLKO OPIEKUN & PLATFORMA)
                  </p>
                  <h2 className="text-xl font-semibold text-[#F5EFE0] mt-1">
                    Paszporty Opiekuna Cyfrowego DCD
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('atlas')}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E1A11] border border-[#10B981]/50 text-[#10B981] hover:bg-[#2A3124] cursor-pointer"
                >
                  Przeglądaj Atlas ZOO & Gadów
                </button>
              </div>

              {myGuardianPassports.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-10 text-center space-y-4">
                  <HeartHandshake className="w-8 h-8 text-[#10B981] mx-auto" />
                  <div className="space-y-1.5 max-w-lg mx-auto">
                    <p className="text-sm font-semibold text-[#F5EFE0]">
                      Nie masz jeszcze aktywnego paszportu Opiekuna Cyfrowego
                    </p>
                    <p className="text-xs text-[#B4AA8C] leading-relaxed">
                      Funkcja cyfrowego opiekuna jest obecnie niedostępna. Nie przyjmujemy zapisów
                      ani wpłat na ten program.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setView('atlas')}
                      className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                    >
                      Otwórz Atlas ZOO & Gatunki
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('map')}
                      className="px-5 py-2.5 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                    >
                      Wybierz osobnika na Mapie Live
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {myGuardianPassports.map((gp) => {
                    const matchedReptile = reptiles.find((r) => r.code === gp.reptileCode);
                    return (
                      <article
                        key={gp.id}
                        className="bg-[#15120C] border border-[#10B981]/40 rounded-xl p-6 space-y-4 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3 border-b border-[#332C1D] pb-3">
                          <div>
                            <p className="font-mono text-[11px] text-[#10B981]">{gp.passportCode}</p>
                            <h3 className="text-base font-semibold text-[#F5EFE0] mt-0.5">
                              {gp.reptileName}
                            </h3>
                            <p className="text-[#9A8F73]">{gp.speciesPl}</p>
                          </div>
                          <span className="px-2.5 py-1 font-mono text-[10px] uppercase rounded bg-[#162019] border border-[#10B981]/40 text-[#10B981]">
                            {gp.tier}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center bg-[#0F0D09] border border-[#332C1D] rounded-lg p-3 tabular-nums">
                          <div>
                            <div className="text-[10px] text-[#9A8F73]">Darowizna</div>
                            <div className="font-mono text-sm font-semibold text-[#DFB85B]">
                              {gp.donationPln} PLN
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#9A8F73]">Udział z dropów</div>
                            <div className="font-mono text-sm font-semibold text-[#D4AF37]">
                              {gp.dropSupportPct}%
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#9A8F73]">Wyprawa globalna</div>
                            <div className="font-mono text-[11px] font-semibold text-[#F5EFE0] uppercase">
                              {gp.expeditionStatus.replace('_', ' ')}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 leading-relaxed">
                          <div className="p-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
                            <span className="text-[#9A8F73] block text-[10px] uppercase font-mono">
                              Ostatnie żywienie
                            </span>
                            <span className="text-[#D6CAA8]">{gp.lastFeedingUpdate}</span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#0F0D09] border border-[#332C1D]">
                            <span className="text-[#9A8F73] block text-[10px] uppercase font-mono">
                              Raport weterynaryjny / witalność
                            </span>
                            <span className="text-[#D6CAA8]">{gp.lastHealthUpdate}</span>
                          </div>
                        </div>

                        {matchedReptile && (
                          <div className="grid grid-cols-4 gap-2 text-[10px] font-mono text-center">
                            <div className="bg-[#0F0D09] border border-[#332C1D] rounded py-1.5">
                              <span className="text-[#9A8F73] block">MOC</span>
                              <span className="text-[#F5EFE0]">{matchedReptile.powerScore ?? 88}</span>
                            </div>
                            <div className="bg-[#0F0D09] border border-[#332C1D] rounded py-1.5">
                              <span className="text-[#9A8F73] block">WITALNOŚĆ</span>
                              <span className="text-[#10B981]">{matchedReptile.vitalityScore ?? 92}</span>
                            </div>
                            <div className="bg-[#0F0D09] border border-[#332C1D] rounded py-1.5">
                              <span className="text-[#9A8F73] block">SPRYT</span>
                              <span className="text-[#D4AF37]">{matchedReptile.agilityScore ?? 85}</span>
                            </div>
                            <div className="bg-[#0F0D09] border border-[#332C1D] rounded py-1.5">
                              <span className="text-[#9A8F73] block">SZYBKOŚĆ</span>
                              <span className="text-[#DFB85B]">{matchedReptile.speedScore ?? 82}</span>
                            </div>
                          </div>
                        )}

                        <div className="pt-2 border-t border-[#332C1D] flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-[#8C8266] truncate" title={gp.dppHash}>
                            DPP: {gp.dppHash}
                          </span>
                          <button
                            type="button"
                            onClick={() => jumpToReptileOnMap(gp.reptileCode)}
                            className="inline-flex items-center gap-1 text-[#DFB85B] hover:underline shrink-0 cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Pokaż na mapie
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* WEB3, $DCD MEMCOIN & CONSERVATION DAO TAB */}
          {tab === 'web3' && <Web3GuardianAddon />}

          {/* NOTIFICATIONS TAB */}
          {tab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-[#F5EFE0]">Centrum powiadomień push</h2>
                <div className="flex items-center gap-3">
                  {pushPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={() => void enablePushNotifications()}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                    >
                      Aktywuj push w przeglądarce
                    </button>
                  )}
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
                    >
                      Oznacz wszystkie jako przeczytane
                    </button>
                  )}
                </div>
              </div>

              {notifications.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-12 text-center text-sm text-[#9A8F73]">
                  Brak powiadomień. Gdy złożysz zamówienie lub administrator zmieni jego status, alert pojawi się tutaj w czasie rzeczywistym.
                </div>
              ) : (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl divide-y divide-[#332C1D]">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-5 flex items-start justify-between gap-4 ${
                        n.read ? 'opacity-70' : 'bg-[#1E1A11]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#F5EFE0]">{n.title}</span>
                          {!n.read && <span className="text-[#DFB85B] font-mono text-[10px]">NOWE</span>}
                        </div>
                        <p className="text-xs text-[#B4AA8C] leading-relaxed">{n.body}</p>
                        <p className="text-[11px] text-[#8C8266]">{formatDateValue(n.createdAt)}</p>
                      </div>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-md border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Przeczytane
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SOCIAL PROFILE, GALLERY, FRIENDS & MESSAGES TAB */}
          {tab === 'social' && <SocialProfileView compact />}

          {/* PROFILE TAB */}
          {tab === 'profile' && (
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 sm:p-8 space-y-5 max-w-xl"
            >
              <h2 className="text-xl font-semibold text-[#F5EFE0]">Nick w społeczności, dane osobowe i adres dostawy</h2>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-[#B4AA8C]">Nick w społeczności (publiczny pseudonim)</label>
                  <button
                    type="button"
                    onClick={() => setCommunityNick(rollFreshRandomPseudonym())}
                    className="text-[11px] font-semibold text-[#DFB85B] hover:underline cursor-pointer"
                  >
                    Losuj nick
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={communityNick}
                  onChange={(e) => setCommunityNick(e.target.value)}
                  placeholder="Twój pseudonim widoczny dla innych użytkowników..."
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-[#B4AA8C]">Imię (prywatne do zamówień)</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={firstName}
                    onChange={(e) => {
                      const v = e.target.value;
                      setFirstName(v);
                      setDisplayName(`${v} ${lastName}`.trim());
                    }}
                    className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-[#B4AA8C]">Nazwisko (prywatne do zamówień)</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={lastName}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLastName(v);
                      setDisplayName(`${firstName} ${v}`.trim());
                    }}
                    className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Adres e-mail (Google)</label>
                <input
                  type="email"
                  disabled
                  value={profile?.email || user.email || ''}
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09]/60 border border-[#332C1D] rounded-lg text-[#9A8F73]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Numer telefonu</label>
                <input
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+48 500 600 700"
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Domyślny adres dostawy</label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="ul. Marszałkowska 10/4, 00-001 Warszawa"
                  className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] resize-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C] inline-flex items-center gap-1.5">
                  <Facebook className="w-3.5 h-3.5 text-[#DFB85B]" />
                  Profil Facebook (URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    maxLength={300}
                    value={facebookUrl}
                    onChange={(e) => setFacebookUrl(e.target.value)}
                    placeholder={CREATOR_FACEBOOK_URL}
                    className="flex-1 px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                  {sanitizeExternalUrl(facebookUrl) && (
                    <a
                      href={sanitizeExternalUrl(facebookUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Otwórz profil Facebook"
                      className="px-3 py-2.5 rounded-lg border border-[#4D422B] bg-[#1E1A11] text-[#DFB85B] hover:border-[#DFB85B] inline-flex items-center gap-1 text-xs shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Otwórz
                    </a>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
              >
                {savingProfile ? 'Zapisywanie...' : 'Zapisz zmiany'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

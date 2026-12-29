import React, { useState } from 'react';
import { LogIn, LogOut, Menu, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import type { AppView } from '../types';
import { BrandLogo } from './BrandLogo';
import { FriendsCallDrawer } from './FriendsCallDrawer';
import { T, useMarketPrefs, type MarketCurrency, type MarketLang } from '../lib/marketPrefs';

export const Header: React.FC = () => {
  const {
    view,
    setView,
    user,
    isAdmin,
    signInWithGoogle,
    logout,
    setStartGateOpen,
    cartCount,
    setCartOpen,
    unreadCount,
    unreadMessagesCount,
    pendingFriendRequestsCount,
  } = useApp();
  const { onlineFriends, friendsDrawerOpen, setFriendsDrawerOpen } = useCall();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, currency, setLang, setCurrency } = useMarketPrefs();

  const socialBadgeCount = unreadMessagesCount + pendingFriendRequestsCount;
  const activeFriendsCount = onlineFriends.length;

  const navItems: { id: AppView; label: string }[] = [
    { id: 'home', label: 'Strona główna' },
    { id: 'about', label: 'O nas' },
    { id: 'map', label: 'Mapa live' },
    { id: 'atlas', label: 'Atlas ZOO' },
    { id: 'gallery', label: 'Galeria' },
    { id: 'marketplace', label: 'Marketplace' },
    { id: 'phygital', label: 'Karty DCD' },
    { id: 'social', label: 'Społeczność' },
    { id: 'videomem', label: 'Video Mem' },
    { id: 'legal', label: 'Regulaminy' },
    { id: 'support', label: 'Datek i Info' },
    { id: isAdmin ? 'admin' : 'client', label: isAdmin ? 'Admin' : 'Panel' },
  ];

  const handleNav = (id: AppView) => {
    setView(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLoginScreen = () => {
    setMobileOpen(false);
    setStartGateOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMenuLogout = () => {
    setMobileOpen(false);
    void logout();
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B0A07]/95 backdrop-blur-md border-b border-[#332C1D] no-print">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 xl:gap-5">
        {/* Zone 1: Graphic Logo replacing DCD text lockup */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          aria-label="DCD DilloCrocodillo — strona główna"
          className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <BrandLogo
            variant="full"
            className="h-11 w-[132px] sm:h-12 sm:w-[144px]"
          />
        </button>

        {/* Zone 2: Concise single-line menu links including Strona główna, Karty DCD & Wyloguj */}
        <nav
          aria-label="Nawigacja główna"
          className="hidden lg:flex items-center gap-2.5 xl:gap-4 text-[11px] xl:text-[13px] font-medium tracking-[0.015em]"
        >
          {navItems.map((item) => {
            const active = view === item.id;
            const badge =
              item.id === 'client'
                ? unreadCount
                : item.id === 'social'
                ? socialBadgeCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-[#F5EFE0]' : 'text-[#B4AA8C] hover:text-[#DFB85B]'
                }`}
              >
                {item.label}
                {badge > 0 ? ` (${badge})` : ''}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#DFB85B]"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleMenuLogout}
            className="inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 text-[#E4CA86] hover:text-red-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Wyloguj</span>
          </button>
        </nav>

        {/* Zone 3: Primary actions (Znajomi aktywni + Logowanie + Zaloguj się / Koszyk) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-friends-trigger="true"
            onClick={() => setFriendsDrawerOpen((open) => !open)}
            aria-label={`Znajomi i połączenia wideo (aktywnych: ${activeFriendsCount})`}
            title={
              user
                ? `Znajomi (${activeFriendsCount} online)`
                : 'Znajomi i połączenia wideo'
            }
            className={`relative inline-flex items-center justify-center h-9 w-9 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              friendsDrawerOpen
                ? 'border-[#22C55E] bg-[#11241B] text-[#86EFAC]'
                : 'border-[#332C1D] bg-[#12100B] text-[#D6CAA8] hover:border-[#22C55E]/70 hover:text-[#F5EFE0]'
            }`}
          >
            <Users className="w-4 h-4" />
            {user && activeFriendsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#16A34A] text-[10px] font-bold text-white flex items-center justify-center border border-[#0B0A07] tabular-nums">
                {activeFriendsCount > 9 ? '9+' : activeFriendsCount}
              </span>
            )}
            {user && activeFriendsCount === 0 && pendingFriendRequestsCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#DFB85B] border border-[#0B0A07]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={openLoginScreen}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#DFB85B]/60 hover:text-[#F5EFE0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5 text-[#DFB85B]" />
            <span>Logowanie</span>
          </button>

          <select
            aria-label="Język / Language"
            value={lang}
            onChange={(e) => setLang(e.target.value as MarketLang)}
            className="px-1.5 py-2 text-xs font-semibold rounded-lg border border-[#332C1D] bg-[#12100B] text-[#E4CA86] cursor-pointer"
          >
            <option value="pl">PL</option>
            <option value="en">EN</option>
            <option value="de">DE</option>
            <option value="ua">UA</option>
          </select>
          <select
            aria-label="Waluta / Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as MarketCurrency)}
            className="px-1.5 py-2 text-xs font-semibold rounded-lg border border-[#332C1D] bg-[#12100B] text-[#E4CA86] cursor-pointer"
          >
            <option value="PLN">PLN zł</option>
            <option value="EUR">EUR €</option>
            <option value="USD">USD $</option>
          </select>
          {user ? (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-3.5 py-2 text-xs font-bold tracking-[0.03em] rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              {cartCount > 0 ? `${T[lang].cart} (${cartCount})` : T[lang].cart}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-3.5 xl:px-4 py-2 text-xs font-bold tracking-[0.03em] rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {T[lang].login}
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Zamknij menu' : 'Otwórz menu'}
            onClick={() => setMobileOpen((o) => !o)}
            className="lg:hidden p-2 text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#332C1D] bg-[#0F0D09] px-5 py-4 space-y-1">
          {navItems.map((item) => {
            const badge =
              item.id === 'client'
                ? unreadCount
                : item.id === 'social'
                ? socialBadgeCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  view === item.id
                    ? 'bg-[#1E1A11] text-[#DFB85B]'
                    : 'text-[#D6CAA8] hover:bg-[#15120C]'
                }`}
              >
                {item.label}
                {badge > 0 ? ` (${badge})` : ''}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNav('client')}
              className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                view === 'client'
                  ? 'bg-[#1E1A11] text-[#DFB85B]'
                  : 'text-[#D6CAA8] hover:bg-[#15120C]'
              }`}
            >
              Panel klienta
            </button>
          )}
          <div className="pt-2 border-t border-[#332C1D] space-y-1">
            <button
              type="button"
              onClick={openLoginScreen}
              className="flex items-center gap-2 w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg text-[#E4CA86] hover:bg-[#15120C]"
            >
              <LogIn className="w-4 h-4" />
              <span>Strona logowania</span>
            </button>
            <button
              type="button"
              onClick={handleMenuLogout}
              className="flex items-center gap-2 w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg text-red-300 hover:bg-[#15120C]"
            >
              <LogOut className="w-4 h-4" />
              <span>Wyloguj</span>
            </button>
          </div>
        </div>
      )}
      <FriendsCallDrawer />
    </header>
  );
};

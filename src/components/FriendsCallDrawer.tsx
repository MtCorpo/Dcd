import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LogIn,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import { resolveCommunityAvatar } from '../lib/communityIdentity';

export const FriendsCallDrawer: React.FC = () => {
  const {
    user,
    setView,
    signInWithGoogle,
    pendingFriendRequestsCount,
  } = useApp();
  const {
    friendsDrawerOpen,
    setFriendsDrawerOpen,
    onlineFriends,
    offlineFriends,
    startDirectCall,
    openChatWithFriend,
    openFriendProfile,
  } = useCall();

  const [query, setQuery] = useState('');
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!friendsDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFriendsDrawerOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        panelRef.current &&
        target &&
        !panelRef.current.contains(target) &&
        !target.closest('[data-friends-trigger="true"]')
      ) {
        setFriendsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [friendsDrawerOpen, setFriendsDrawerOpen]);

  const filteredOnline = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return onlineFriends;
    return onlineFriends.filter((f) => f.displayName.toLowerCase().includes(q));
  }, [onlineFriends, query]);

  const filteredOffline = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return offlineFriends;
    return offlineFriends.filter((f) => f.displayName.toLowerCase().includes(q));
  }, [offlineFriends, query]);

  if (!friendsDrawerOpen) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Aktywni znajomi i połączenia wideo"
      className="fixed right-3 top-[68px] sm:right-6 z-50 w-[min(370px,calc(100vw-1.5rem))] rounded-2xl border border-[#332C1D] bg-[#0F0D09] shadow-[0_24px_70px_rgba(0,0,0,0.8)] overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#2B2518] bg-[#15120C] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#DFB85B] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#F5EFE0] leading-tight truncate">
              Znajomi i połączenia
            </h3>
            <p className="text-[11px] text-emerald-400">
              {user ? `Aktywnych teraz: ${onlineFriends.length}` : 'Wymagane logowanie'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFriendsDrawerOpen(false)}
          aria-label="Zamknij listę znajomych"
          className="rounded-lg p-1.5 text-[#9A8F73] hover:bg-[#1E1A11] hover:text-[#F5EFE0] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!user ? (
        <div className="p-6 text-center space-y-4">
          <p className="text-xs text-[#B4AA8C] leading-relaxed">
            Zaloguj się, aby zobaczyć aktywnych znajomych i uruchamiać bezpośrednie rozmowy wideo oraz głosowe.
          </p>
          <button
            type="button"
            onClick={() => {
              setFriendsDrawerOpen(false);
              void signInWithGoogle();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#DFB85B] px-5 py-2.5 text-xs font-bold text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            Zaloguj się przez Google
          </button>
        </div>
      ) : (
        <>
          {/* Search */}
          <div className="p-3 border-b border-[#241F14] bg-[#0B0A07]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8C8266] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Szukaj znajomego..."
                className="w-full rounded-lg border border-[#332C1D] bg-[#15120C] pl-8 pr-3 py-2 text-xs text-[#F5EFE0] placeholder-[#7B725A] focus:border-[#22C55E] focus:outline-none"
              />
            </div>
          </div>

          {/* Friends List */}
          <div className="max-h-[380px] overflow-y-auto p-2.5 space-y-3">
            {/* Online friends */}
            <div className="space-y-1.5">
              <div className="px-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#9A8F73]">
                <span>Aktywni teraz</span>
                <span className="text-emerald-400 tabular-nums">{filteredOnline.length}</span>
              </div>

              {filteredOnline.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2C2518] bg-[#12100B] px-3 py-3 text-[11px] text-[#8C8266] text-center">
                  Brak znajomych online w tej chwili.
                </div>
              ) : (
                filteredOnline.map((friend) => (
                  <div
                    key={friend.uid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-[#101C16] px-2.5 py-2 hover:border-emerald-400/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openFriendProfile(friend.uid)}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <div className="relative shrink-0">
                        <img
                          src={resolveCommunityAvatar(friend.avatarUrl, friend.uid)}
                          alt={friend.displayName}
                          className="h-9 w-9 rounded-full object-cover border border-emerald-500/60"
                        />
                        <span
                          aria-label="Aktywny"
                          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#22C55E] ring-2 ring-[#101C16]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5EFE0] truncate">
                          {friend.displayName}
                        </p>
                        <p className="text-[10px] text-emerald-400">Aktywny teraz</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void startDirectCall(friend, 'video')}
                        title="Połączenie wideo"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#16A34A] text-white hover:bg-[#22C55E] transition cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void startDirectCall(friend, 'audio')}
                        title="Połączenie głosowe"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/40 bg-[#14291E] text-emerald-300 hover:bg-[#1B3A2A] transition cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openChatWithFriend(friend.uid)}
                        title="Napisz wiadomość"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#332C1D] bg-[#15120C] text-[#D6CAA8] hover:border-[#DFB85B] transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Offline friends */}
            {filteredOffline.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#241F14]">
                <div className="px-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8C8266]">
                  <span>Pozostali znajomi</span>
                  <span className="tabular-nums">{filteredOffline.length}</span>
                </div>

                {filteredOffline.map((friend) => (
                  <div
                    key={friend.uid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#241F14] bg-[#14110B] px-2.5 py-2 hover:border-[#3D3422] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openFriendProfile(friend.uid)}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <div className="relative shrink-0">
                        <img
                          src={resolveCommunityAvatar(friend.avatarUrl, friend.uid)}
                          alt={friend.displayName}
                          className="h-9 w-9 rounded-full object-cover border border-[#3A3222] opacity-80"
                        />
                        <span
                          aria-label="Offline"
                          className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#64748B] ring-2 ring-[#14110B]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#D6CAA8] truncate">
                          {friend.displayName}
                        </p>
                        <p className="text-[10px] text-[#7D755E]">Offline</p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openChatWithFriend(friend.uid)}
                        title="Napisz wiadomość"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#332C1D] bg-[#1C1810] text-[#D6CAA8] hover:border-[#DFB85B] transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {onlineFriends.length === 0 && offlineFriends.length === 0 && (
              <div className="rounded-xl border border-[#2C2518] bg-[#14110B] p-4 text-center space-y-2">
                <p className="text-xs text-[#B4AA8C]">
                  Nie masz jeszcze zaakceptowanych znajomych.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFriendsDrawerOpen(false);
                    setView('social');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#DFB85B] px-3 py-1.5 text-xs font-bold text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                >
                  Znajdź znajomych
                </button>
              </div>
            )}
          </div>

          {/* Footer Quick Actions */}
          <div className="border-t border-[#2B2518] bg-[#15120C] px-3 py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setFriendsDrawerOpen(false);
                setView('videomem');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#22C55E] transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Pokój Video Mem
            </button>
            <button
              type="button"
              onClick={() => {
                setFriendsDrawerOpen(false);
                setView('social');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#332C1D] bg-[#0F0D09] px-3 py-2 text-[11px] font-semibold text-[#E4CA86] hover:border-[#DFB85B] transition cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              {pendingFriendRequestsCount > 0
                ? `Zaproszenia (${pendingFriendRequestsCount})`
                : 'Wszyscy znajomi'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

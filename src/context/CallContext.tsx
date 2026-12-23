import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useApp } from './AppContext';
import type { PublicUserProfile } from '../types';
import { resolveCommunityAvatar, resolveCommunityNickname } from '../lib/communityIdentity';

export type DirectCallType = 'video' | 'audio';
export type CallConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface IncomingCallInfo {
  callId: string;
  roomId: string;
  callerUid: string;
  callerNick: string;
  callerAvatar: string;
  callType: DirectCallType;
  createdAt: number;
}

export interface OutgoingCallInfo {
  callId: string;
  roomId: string;
  calleeUid: string;
  calleeNick: string;
  calleeAvatar: string;
  callType: DirectCallType;
  startedAt: number;
}

export interface ActiveCallSession {
  callId: string;
  roomId: string;
  peerUid: string;
  peerNick: string;
  peerAvatar: string;
  callType: DirectCallType;
  role: 'caller' | 'callee';
  startedAt: number;
}

interface CallContextValue {
  onlineUids: Set<string>;
  acceptedFriends: PublicUserProfile[];
  onlineFriends: PublicUserProfile[];
  offlineFriends: PublicUserProfile[];
  friendsDrawerOpen: boolean;
  setFriendsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  incomingCall: IncomingCallInfo | null;
  outgoingCall: OutgoingCallInfo | null;
  activeCall: ActiveCallSession | null;
  callConnectionState: CallConnectionState;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  cameraOn: boolean;
  micOn: boolean;
  pendingAutoJoinRoom: string | null;
  clearPendingAutoJoinRoom: () => void;
  startDirectCall: (friend: PublicUserProfile, callType: DirectCallType) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: () => Promise<void>;
  cancelOutgoingCall: () => Promise<void>;
  endActiveCall: () => Promise<void>;
  toggleCamera: () => Promise<void>;
  toggleMic: () => void;
  openActiveCallInVideoMem: () => void;
  openChatWithFriend: (friendUid: string) => void;
  openFriendProfile: (friendUid: string) => void;
  isFriendOnline: (uid: string) => boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function makeDirectRoomCode(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const num = Math.floor(1000 + Math.random() * 8999);
  return `CALL-${rand}${num}`;
}

export const PENDING_CHAT_KEY = 'dcd_pending_chat_partner_uid';
export const PENDING_PROFILE_KEY = 'dcd_pending_profile_uid';

const CallContext = createContext<CallContextValue | null>(null);

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    myPublicProfile,
    publicProfiles,
    friendships,
    pushToast,
    setView,
  } = useApp();

  const [onlineUids, setOnlineUids] = useState<Set<string>>(() => new Set());
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState(false);
  const [incomingCall, setIncomingCall] = useState<IncomingCallInfo | null>(null);
  const [outgoingCall, setOutgoingCall] = useState<OutgoingCallInfo | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [callConnectionState, setCallConnectionState] = useState<CallConnectionState>('connecting');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [pendingAutoJoinRoom, setPendingAutoJoinRoom] = useState<string | null>(null);

  const presenceEsRef = useRef<EventSource | null>(null);
  const presenceReconnectTimerRef = useRef<number | null>(null);
  const callEsRef = useRef<EventSource | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerIdRef = useRef<string>(`c_${Math.random().toString(36).slice(2, 10)}`);
  const remotePeerIdRef = useRef<string | undefined>(undefined);
  const activeCallRef = useRef<ActiveCallSession | null>(null);
  const outgoingCallRef = useRef<OutgoingCallInfo | null>(null);
  const incomingCallRef = useRef<IncomingCallInfo | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const ringIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  activeCallRef.current = activeCall;
  outgoingCallRef.current = outgoingCall;
  incomingCallRef.current = incomingCall;

  const myNick = useMemo(() => {
    if (!user?.uid) return 'Znajomy DCD';
    return resolveCommunityNickname(myPublicProfile?.displayName, user.uid);
  }, [myPublicProfile?.displayName, user?.uid]);

  const myAvatar = useMemo(() => {
    return resolveCommunityAvatar(myPublicProfile?.avatarUrl, user?.uid || 'guest');
  }, [myPublicProfile?.avatarUrl, user?.uid]);

  const acceptedFriends = useMemo(() => {
    if (!user?.uid) return [];
    const friendUidSet = new Set<string>();
    for (const f of friendships) {
      if (f.status !== 'accepted') continue;
      if (f.userA === user.uid && f.userB) friendUidSet.add(f.userB);
      else if (f.userB === user.uid && f.userA) friendUidSet.add(f.userA);
    }
    return publicProfiles
      .filter((p) => friendUidSet.has(p.uid))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'pl'));
  }, [friendships, publicProfiles, user?.uid]);

  const onlineFriends = useMemo(
    () => acceptedFriends.filter((f) => onlineUids.has(f.uid)),
    [acceptedFriends, onlineUids]
  );

  const offlineFriends = useMemo(
    () => acceptedFriends.filter((f) => !onlineUids.has(f.uid)),
    [acceptedFriends, onlineUids]
  );

  const isFriendOnline = useCallback((uid: string) => onlineUids.has(uid), [onlineUids]);

  // Subtle synthesized ringtone for incoming/outgoing calls
  const stopRingtone = useCallback(() => {
    if (ringIntervalRef.current !== null) {
      window.clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const playRingPulse = useCallback((incoming: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(incoming ? 660 : 440, now);
      if (incoming) {
        osc.frequency.setValueAtTime(880, now + 0.16);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.04);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } catch {
      // Autoplay policies may block audio until user gesture
    }
  }, []);

  useEffect(() => {
    if (incomingCall || outgoingCall) {
      const isInc = Boolean(incomingCall);
      stopRingtone();
      playRingPulse(isInc);
      ringIntervalRef.current = window.setInterval(() => {
        playRingPulse(isInc);
      }, isInc ? 1800 : 2600);
      return stopRingtone;
    }
    stopRingtone();
    return undefined;
  }, [incomingCall, outgoingCall, playRingPulse, stopRingtone]);

  const sendRoomSignal = useCallback(
    async (
      roomId: string,
      signalType: 'offer' | 'answer' | 'ice',
      payload: unknown,
      toPeerId?: string
    ) => {
      try {
        await fetch(`/api/videomem/room/${encodeURIComponent(roomId)}/signal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fromPeerId: peerIdRef.current,
            toPeerId,
            signalType,
            payload,
          }),
        });
      } catch {
        // Ignore transient network errors
      }
    },
    []
  );

  const cleanupMediaAndRtc = useCallback(() => {
    callEsRef.current?.close();
    callEsRef.current = null;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remotePeerIdRef.current = undefined;
    pendingIceRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setCameraOn(false);
    setMicOn(true);
  }, []);

  const acquireLocalMedia = useCallback(
    async (wantVideo: boolean): Promise<MediaStream | null> => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: wantVideo,
          audio: true,
        });
        localStreamRef.current = stream;
        setLocalStream(stream);
        setCameraOn(stream.getVideoTracks().length > 0 && stream.getVideoTracks().some((t) => t.enabled));
        setMicOn(stream.getAudioTracks().length === 0 || stream.getAudioTracks().some((t) => t.enabled));
        return stream;
      } catch {
        if (wantVideo) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({
              video: false,
              audio: true,
            });
            localStreamRef.current = audioOnly;
            setLocalStream(audioOnly);
            setCameraOn(false);
            setMicOn(true);
            pushToast(
              'Tryb głosowy',
              'Nie wykryto kamery lub brak zgody — połączono z samym mikrofonem.',
              'warning'
            );
            return audioOnly;
          } catch {
            pushToast(
              'Brak dostępu do kamery i mikrofonu',
              'Zezwól przeglądarce na dostęp do multimediów, aby rozmawiać.',
              'warning'
            );
            return null;
          }
        }
        pushToast(
          'Brak dostępu do mikrofonu',
          'Zezwól przeglądarce na użycie mikrofonu.',
          'warning'
        );
        return null;
      }
    },
    [pushToast]
  );

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    const queue = pendingIceRef.current;
    pendingIceRef.current = [];
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidate
      }
    }
  }, []);

  const createRtcPeer = useCallback(
    (roomId: string, targetPeerId?: string) => {
      if (pcRef.current) {
        pcRef.current.close();
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          void sendRoomSignal(roomId, 'ice', ev.candidate.toJSON(), targetPeerId || remotePeerIdRef.current);
        }
      };

      pc.ontrack = (ev) => {
        const [stream] = ev.streams;
        if (stream) {
          setRemoteStream(stream);
        } else {
          setRemoteStream((prev) => {
            const next = prev ? new MediaStream(prev.getTracks()) : new MediaStream();
            next.addTrack(ev.track);
            return next;
          });
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') {
          setCallConnectionState('connected');
        } else if (state === 'connecting' || state === 'new') {
          setCallConnectionState('connecting');
        } else if (state === 'disconnected') {
          setCallConnectionState('reconnecting');
        } else if (state === 'failed') {
          setCallConnectionState('failed');
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [sendRoomSignal]
  );

  const joinCallRoomRtc = useCallback(
    async (session: ActiveCallSession) => {
      cleanupMediaAndRtc();
      setCallConnectionState('connecting');
      await acquireLocalMedia(session.callType === 'video');

      const esUrl = `/api/videomem/room/${encodeURIComponent(session.roomId)}/events?peerId=${encodeURIComponent(
        peerIdRef.current
      )}&nick=${encodeURIComponent(myNick)}`;
      const es = new EventSource(esUrl);
      callEsRef.current = es;

      es.onmessage = async (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            peers?: Array<{ peerId: string; nick: string }>;
            peerId?: string;
            fromPeerId?: string;
            signalType?: string;
            payload?: Record<string, unknown>;
          };

          if (msg.type === 'welcome' && Array.isArray(msg.peers) && msg.peers.length > 0) {
            const other = msg.peers[0];
            remotePeerIdRef.current = other.peerId;
            const pc = createRtcPeer(session.roomId, other.peerId);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await sendRoomSignal(session.roomId, 'offer', offer, other.peerId);
          } else if (msg.type === 'peer_joined' && msg.peerId) {
            remotePeerIdRef.current = msg.peerId;
            if (!pcRef.current) {
              createRtcPeer(session.roomId, msg.peerId);
            }
          } else if (msg.type === 'peer_left') {
            setRemoteStream(null);
            if (activeCallRef.current?.callId === session.callId) {
              setCallConnectionState('reconnecting');
            }
          } else if (msg.type === 'signal' && msg.signalType === 'offer' && msg.payload) {
            remotePeerIdRef.current = msg.fromPeerId;
            let pc = pcRef.current;
            if (!pc) {
              pc = createRtcPeer(session.roomId, msg.fromPeerId);
            }
            // Handle simultaneous offer glare cleanly (callee yields)
            if (pc.signalingState !== 'stable') {
              await Promise.all([
                pc.setLocalDescription({ type: 'rollback' }),
                pc.setRemoteDescription(new RTCSessionDescription(msg.payload as unknown as RTCSessionDescriptionInit)),
              ]);
            } else {
              await pc.setRemoteDescription(
                new RTCSessionDescription(msg.payload as unknown as RTCSessionDescriptionInit)
              );
            }
            await flushPendingIce(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendRoomSignal(session.roomId, 'answer', answer, msg.fromPeerId);
          } else if (msg.type === 'signal' && msg.signalType === 'answer' && msg.payload && pcRef.current) {
            if (pcRef.current.signalingState === 'have-local-offer') {
              await pcRef.current.setRemoteDescription(
                new RTCSessionDescription(msg.payload as unknown as RTCSessionDescriptionInit)
              );
              await flushPendingIce(pcRef.current);
            }
          } else if (msg.type === 'signal' && msg.signalType === 'ice' && msg.payload) {
            const candidate = msg.payload as unknown as RTCIceCandidateInit;
            if (pcRef.current && pcRef.current.remoteDescription) {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
            } else {
              pendingIceRef.current.push(candidate);
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };

      es.onerror = () => {
        if (activeCallRef.current?.callId === session.callId) {
          setCallConnectionState('reconnecting');
        }
      };
    },
    [acquireLocalMedia, cleanupMediaAndRtc, createRtcPeer, flushPendingIce, myNick, sendRoomSignal]
  );

  // Maintain authenticated real-time presence SSE connection
  useEffect(() => {
    if (!user) {
      presenceEsRef.current?.close();
      presenceEsRef.current = null;
      if (presenceReconnectTimerRef.current !== null) {
        window.clearTimeout(presenceReconnectTimerRef.current);
        presenceReconnectTimerRef.current = null;
      }
      setOnlineUids(new Set());
      setIncomingCall(null);
      setOutgoingCall(null);
      if (activeCallRef.current) {
        cleanupMediaAndRtc();
        setActiveCall(null);
      }
      return;
    }

    let cancelled = false;
    let retryMs = 2000;

    const connectPresence = async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/calls/session', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) throw new Error('session failed');
        const data = (await res.json()) as { ok?: boolean; ticket?: string; onlineUids?: string[] };
        if (cancelled || !data.ticket) return;

        if (Array.isArray(data.onlineUids)) {
          setOnlineUids(new Set(data.onlineUids));
        }

        presenceEsRef.current?.close();
        const es = new EventSource(`/api/calls/events?ticket=${encodeURIComponent(data.ticket)}`);
        presenceEsRef.current = es;

        es.onopen = () => {
          retryMs = 2000;
        };

        es.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data) as {
              type?: string;
              uid?: string;
              onlineUids?: string[];
              callId?: string;
              roomId?: string;
              callerUid?: string;
              callerNick?: string;
              callerAvatar?: string;
              callType?: DirectCallType;
              createdAt?: number;
            };

            if (msg.type === 'init' && Array.isArray(msg.onlineUids)) {
              setOnlineUids(new Set(msg.onlineUids));
            } else if (msg.type === 'presence:online' && msg.uid) {
              setOnlineUids((prev) => {
                const next = new Set(prev);
                next.add(msg.uid!);
                return next;
              });
            } else if (msg.type === 'presence:offline' && msg.uid) {
              setOnlineUids((prev) => {
                const next = new Set(prev);
                next.delete(msg.uid!);
                return next;
              });
            } else if (msg.type === 'call:incoming' && msg.callId && msg.roomId && msg.callerUid) {
              // Ignore if already in an active call
              if (activeCallRef.current) return;
              setIncomingCall({
                callId: msg.callId,
                roomId: msg.roomId,
                callerUid: msg.callerUid,
                callerNick: msg.callerNick || 'Znajomy DCD',
                callerAvatar: msg.callerAvatar || './assets/avatars/croc_meme_1.jpg',
                callType: msg.callType === 'audio' ? 'audio' : 'video',
                createdAt: msg.createdAt || Date.now(),
              });
            } else if (msg.type === 'call:accepted' && msg.callId) {
              const out = outgoingCallRef.current;
              if (out && out.callId === msg.callId) {
                const session: ActiveCallSession = {
                  callId: out.callId,
                  roomId: out.roomId,
                  peerUid: out.calleeUid,
                  peerNick: out.calleeNick,
                  peerAvatar: out.calleeAvatar,
                  callType: out.callType,
                  role: 'caller',
                  startedAt: Date.now(),
                };
                setOutgoingCall(null);
                setActiveCall(session);
                void joinCallRoomRtc(session);
              }
            } else if (msg.type === 'call:rejected' && msg.callId) {
              if (outgoingCallRef.current?.callId === msg.callId) {
                setOutgoingCall(null);
                pushToast('Połączenie odrzucone', 'Znajomy nie może teraz odebrać.', 'info');
              }
            } else if (msg.type === 'call:timeout' && msg.callId) {
              if (outgoingCallRef.current?.callId === msg.callId) {
                setOutgoingCall(null);
                pushToast('Brak odpowiedzi', 'Znajomy nie odebrał połączenia.', 'warning');
              }
            } else if (msg.type === 'call:cancelled' && msg.callId) {
              if (incomingCallRef.current?.callId === msg.callId) {
                setIncomingCall(null);
                pushToast('Połączenie anulowane', 'Rozmówca zakończył dzwonienie.', 'info');
              }
            } else if (msg.type === 'call:dismissed' && msg.callId) {
              if (incomingCallRef.current?.callId === msg.callId) {
                setIncomingCall(null);
              }
            } else if (msg.type === 'call:ended' && msg.callId) {
              if (activeCallRef.current?.callId === msg.callId) {
                cleanupMediaAndRtc();
                setActiveCall(null);
                pushToast('Zakończono połączenie', 'Rozmówca się rozłączył.', 'info');
              }
            }
          } catch {
            // Ignore malformed SSE event
          }
        };

        es.onerror = () => {
          es.close();
          if (presenceEsRef.current === es) {
            presenceEsRef.current = null;
          }
          if (!cancelled) {
            presenceReconnectTimerRef.current = window.setTimeout(() => {
              void connectPresence();
            }, retryMs);
            retryMs = Math.min(retryMs * 1.6, 15000);
          }
        };
      } catch {
        if (!cancelled) {
          presenceReconnectTimerRef.current = window.setTimeout(() => {
            void connectPresence();
          }, retryMs);
          retryMs = Math.min(retryMs * 1.6, 15000);
        }
      }
    };

    void connectPresence();

    return () => {
      cancelled = true;
      presenceEsRef.current?.close();
      presenceEsRef.current = null;
      if (presenceReconnectTimerRef.current !== null) {
        window.clearTimeout(presenceReconnectTimerRef.current);
        presenceReconnectTimerRef.current = null;
      }
    };
  }, [cleanupMediaAndRtc, joinCallRoomRtc, pushToast, user]);

  useEffect(() => {
    return () => {
      stopRingtone();
      cleanupMediaAndRtc();
    };
  }, [cleanupMediaAndRtc, stopRingtone]);

  const respondToServerCall = useCallback(
    async (callId: string, action: 'accept' | 'reject' | 'cancel' | 'end') => {
      if (!user) return;
      try {
        const idToken = await user.getIdToken();
        await fetch('/api/calls/respond', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ callId, action }),
        });
      } catch {
        // Ignore network error on teardown
      }
    },
    [user]
  );

  const startDirectCall = useCallback(
    async (friend: PublicUserProfile, callType: DirectCallType) => {
      if (!user) {
        pushToast('Zaloguj się', 'Aby dzwonić do znajomych, zaloguj się na swoje konto.', 'warning');
        return;
      }
      if (activeCallRef.current || outgoingCallRef.current) {
        pushToast('Trwa inne połączenie', 'Najpierw zakończ bieżącą rozmowę.', 'warning');
        return;
      }
      const roomId = makeDirectRoomCode();
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/calls/invite', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            calleeUid: friend.uid,
            callType,
            roomId,
            callerNick: myNick,
            callerAvatar: myAvatar,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          delivered?: boolean;
          callId?: string;
          roomId?: string;
          reason?: string;
          message?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.message || 'Nie udało się zainicjować połączenia.');
        }
        if (!data.delivered || !data.callId) {
          pushToast(
            `${friend.displayName} jest offline`,
            'Wyślij wiadomość lub umówcie się na wspólną rozmowę w pokoju Video Mem.',
            'info'
          );
          return;
        }
        setFriendsDrawerOpen(false);
        setOutgoingCall({
          callId: data.callId,
          roomId: data.roomId || roomId,
          calleeUid: friend.uid,
          calleeNick: friend.displayName,
          calleeAvatar: resolveCommunityAvatar(friend.avatarUrl, friend.uid),
          callType,
          startedAt: Date.now(),
        });
      } catch (err) {
        pushToast(
          'Błąd połączenia',
          err instanceof Error ? err.message : 'Spróbuj ponownie.',
          'error'
        );
      }
    },
    [myAvatar, myNick, pushToast, user]
  );

  const acceptIncomingCall = useCallback(async () => {
    const inc = incomingCallRef.current;
    if (!inc) return;
    setIncomingCall(null);
    setFriendsDrawerOpen(false);
    const session: ActiveCallSession = {
      callId: inc.callId,
      roomId: inc.roomId,
      peerUid: inc.callerUid,
      peerNick: inc.callerNick,
      peerAvatar: inc.callerAvatar,
      callType: inc.callType,
      role: 'callee',
      startedAt: Date.now(),
    };
    setActiveCall(session);
    await joinCallRoomRtc(session);
    await respondToServerCall(inc.callId, 'accept');
  }, [joinCallRoomRtc, respondToServerCall]);

  const rejectIncomingCall = useCallback(async () => {
    const inc = incomingCallRef.current;
    if (!inc) return;
    setIncomingCall(null);
    await respondToServerCall(inc.callId, 'reject');
  }, [respondToServerCall]);

  const cancelOutgoingCall = useCallback(async () => {
    const out = outgoingCallRef.current;
    if (!out) return;
    setOutgoingCall(null);
    await respondToServerCall(out.callId, 'cancel');
  }, [respondToServerCall]);

  const endActiveCall = useCallback(async () => {
    const current = activeCallRef.current;
    cleanupMediaAndRtc();
    setActiveCall(null);
    if (current) {
      await respondToServerCall(current.callId, 'end');
    }
  }, [cleanupMediaAndRtc, respondToServerCall]);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    const videoTracks = stream ? stream.getVideoTracks() : [];
    if (videoTracks.length > 0) {
      const nextEnabled = !videoTracks[0].enabled;
      videoTracks.forEach((t) => {
        t.enabled = nextEnabled;
      });
      setCameraOn(nextEnabled);
      return;
    }

    // Upgrade audio-only call to video with real renegotiation
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      const newTrack = camStream.getVideoTracks()[0];
      if (!newTrack) return;

      if (localStreamRef.current) {
        localStreamRef.current.addTrack(newTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      } else {
        localStreamRef.current = camStream;
        setLocalStream(camStream);
      }
      setCameraOn(true);

      const pc = pcRef.current;
      const call = activeCallRef.current;
      if (pc && call && localStreamRef.current) {
        pc.addTrack(newTrack, localStreamRef.current);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendRoomSignal(call.roomId, 'offer', offer, remotePeerIdRef.current);
      }
    } catch {
      pushToast('Brak dostępu do kamery', 'Nie udało się uruchomić obrazu wideo.', 'warning');
    }
  }, [pushToast, sendRoomSignal]);

  const toggleMic = useCallback(() => {
    const next = !micOn;
    setMicOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
  }, [micOn]);

  const openActiveCallInVideoMem = useCallback(() => {
    const current = activeCallRef.current;
    if (!current) return;
    const room = current.roomId;
    cleanupMediaAndRtc();
    setActiveCall(null);
    setPendingAutoJoinRoom(room);
    setView('videomem');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [cleanupMediaAndRtc, setView]);

  const clearPendingAutoJoinRoom = useCallback(() => {
    setPendingAutoJoinRoom(null);
  }, []);

  const openChatWithFriend = useCallback(
    (friendUid: string) => {
      try {
        sessionStorage.setItem(PENDING_CHAT_KEY, friendUid);
      } catch {
        // Ignore storage error
      }
      setFriendsDrawerOpen(false);
      setView('social');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setView]
  );

  const openFriendProfile = useCallback(
    (friendUid: string) => {
      try {
        sessionStorage.setItem(PENDING_PROFILE_KEY, friendUid);
      } catch {
        // Ignore storage error
      }
      setFriendsDrawerOpen(false);
      setView('social');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setView]
  );

  const value = useMemo<CallContextValue>(
    () => ({
      onlineUids,
      acceptedFriends,
      onlineFriends,
      offlineFriends,
      friendsDrawerOpen,
      setFriendsDrawerOpen,
      incomingCall,
      outgoingCall,
      activeCall,
      callConnectionState,
      localStream,
      remoteStream,
      cameraOn,
      micOn,
      pendingAutoJoinRoom,
      clearPendingAutoJoinRoom,
      startDirectCall,
      acceptIncomingCall,
      rejectIncomingCall,
      cancelOutgoingCall,
      endActiveCall,
      toggleCamera,
      toggleMic,
      openActiveCallInVideoMem,
      openChatWithFriend,
      openFriendProfile,
      isFriendOnline,
    }),
    [
      acceptIncomingCall,
      acceptedFriends,
      activeCall,
      callConnectionState,
      cameraOn,
      cancelOutgoingCall,
      clearPendingAutoJoinRoom,
      endActiveCall,
      friendsDrawerOpen,
      incomingCall,
      isFriendOnline,
      localStream,
      micOn,
      offlineFriends,
      onlineFriends,
      onlineUids,
      openActiveCallInVideoMem,
      openChatWithFriend,
      openFriendProfile,
      outgoingCall,
      pendingAutoJoinRoom,
      remoteStream,
      startDirectCall,
      toggleCamera,
      toggleMic,
    ]
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
};

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside CallProvider');
  }
  return ctx;
}

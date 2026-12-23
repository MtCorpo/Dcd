import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Layers,
  Leaf,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Share2,
  Shield,
  ShieldAlert,
  Shirt,
  Shuffle,
  Smile,
  Sparkles,
  Tag,
  Trophy,
  Video,
  VideoOff,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCall } from '../context/CallContext';
import { BrandLogo } from './BrandLogo';
import { resolveCommunityAvatar, resolveCommunityNickname } from '../lib/communityIdentity';

type VideoMemTab = 'call' | 'generator' | 'rules';
type CrocEffectId = 'cyberpunk' | 'love' | 'techno';
type MemeCategoryId = 'milosc' | 'cyberpunk' | 'techno' | 'losowy' | 'natura' | 'zabawne';
type MaskMode = 'off' | 'mask' | 'meme' | 'both';

interface OverlayTransform {
  x: number;
  y: number;
}

interface RemoteMemeState {
  catId?: MemeCategoryId;
  effect: CrocEffectId;
  topText?: string;
  bottomText?: string;
  imageUrl?: string;
  maskMode: MaskMode;
  scale?: number;
  opacity?: number;
}

interface VideoMemViewProps {
  compact?: boolean;
  onNavigateGallery?: () => void;
}

const CROC_EFFECTS: Array<{
  id: CrocEffectId;
  label: string;
  thumb: string;
  accent: string;
  glow: string;
  emoji: string;
}> = [
  {
    id: 'cyberpunk',
    label: 'Kroko-Cyberpunk',
    thumb: './assets/avatars/croc_meme_6.jpg',
    accent: '#A855F7',
    glow: 'rgba(168,85,247,0.45)',
    emoji: '🕶️',
  },
  {
    id: 'love',
    label: 'Kroko-Love',
    thumb: './assets/avatars/croc_meme_1.jpg',
    accent: '#F43F5E',
    glow: 'rgba(244,63,94,0.45)',
    emoji: '💚',
  },
  {
    id: 'techno',
    label: 'Kroko-Techno',
    thumb: './assets/avatars/croc_meme_4.jpg',
    accent: '#22C55E',
    glow: 'rgba(34,197,94,0.45)',
    emoji: '⚡',
  },
];

const MEME_CATEGORIES: Array<{
  id: MemeCategoryId;
  label: string;
  baseImage: string;
  effect: CrocEffectId;
  captions: Array<{ top: string; bottom: string }>;
  prompt: string;
}> = [
  {
    id: 'milosc',
    label: 'Miłość',
    baseImage: './assets/avatars/croc_meme_1.jpg',
    effect: 'love',
    captions: [
      { top: 'KIEDY ONA LUBI KROKODYLE', bottom: 'TO JUŻ MIŁOŚĆ NA 100%' },
      { top: 'MOJE SERCE BIJE JAK', bottom: 'KROKO-LOVE NA ŻYWO' },
      { top: 'RANDKA W STYLU DILLO', bottom: 'ZERO DRAMY, SAME MEMY' },
    ],
    prompt: 'Two adorable smiling cartoon crocodiles in love with glowing emerald hearts on dark neon background',
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    baseImage: './assets/avatars/croc_meme_6.jpg',
    effect: 'cyberpunk',
    captions: [
      { top: 'KROKODYL 2077: KIEDY SYSTEM MTC OS', bottom: 'DZIAŁA NA 100% ANONIMOWOŚCI' },
      { top: 'CYBER-GAD W SIECI', bottom: 'BLOKADA SCREENÓW AKTYWNA' },
      { top: 'NEONOWE BAGNO 2099', bottom: 'DILLO TRZYMA POZIOM' },
    ],
    prompt: 'Cyberpunk crocodile wearing glowing neon VR visor holding smartphone in futuristic emerald-purple city',
  },
  {
    id: 'techno',
    label: 'Techno',
    baseImage: './assets/avatars/croc_meme_4.jpg',
    effect: 'techno',
    captions: [
      { top: 'KIEDY DROP WCHODZI O 3:00', bottom: 'KROKO-TECHNO NIE ŚPI' },
      { top: '140 BPM W STREFIE DILLO', bottom: 'ŁUSKI DRŻĄ OD BASU' },
      { top: 'GŁOŚNIKI NA MAXA', bottom: 'ANOMIMOWA IMPREZA LIVE' },
    ],
    prompt: 'DJ crocodile wearing studio headphones spinning neon emerald vinyl decks in dark techno club',
  },
  {
    id: 'losowy',
    label: 'Losowy Mem',
    baseImage: './assets/avatars/croc_meme_3.jpg',
    effect: 'cyberpunk',
    captions: [
      { top: 'JA KIEDY WIDZĘ NOWY MEM', bottom: 'I MUSZĘ GO WYSŁAĆ ZNAJOMYM' },
      { top: 'TEN MOMENT KIEDY KROKODYL', bottom: 'MA LEPSZY STYL OD CIEBIE' },
      { top: 'OFICJALNA REAKCJA DILLO', bottom: 'TAK, TO JEST AUTORSKI MEM' },
    ],
    prompt: 'Funny expressive crocodile making witty meme reaction face wearing streetwear hoodie',
  },
  {
    id: 'natura',
    label: 'Natura',
    baseImage: './assets/avatars/croc_meme_2.jpg',
    effect: 'techno',
    captions: [
      { top: 'ZERO STRESU, PEŁEN CHILL', bottom: 'JAK KROKODYL W LAGUNIE' },
      { top: 'CHRONIMY PRZYRODĘ I PRYWATNOŚĆ', bottom: 'STREFY 10-20 KM AKTYWNE' },
      { top: 'PORANNA KAWA NAD RZEKĄ', bottom: 'DZIEŃ DOBRY SPOŁECZNOŚCI' },
    ],
    prompt: 'Peaceful majestic emerald crocodile relaxing in sunlit tropical lagoon surrounded by ferns',
  },
  {
    id: 'zabawne',
    label: 'Zabawne',
    baseImage: './assets/avatars/croc_meme_5.jpg',
    effect: 'love',
    captions: [
      { top: 'KIEDY KTOŚ PYTA O IMIĘ', bottom: 'A TY: @DILLO_CROCO_USER' },
      { top: 'MINA ZNAJOMEGO PO WEJŚCIU', bottom: 'NA LIVE VIDEO MEM' },
      { top: 'CHCIAŁ ZROBIĆ SCREENSHOT', bottom: 'ALE BLOKADA GO ZATRZYMAŁA' },
    ],
    prompt: 'Hilarious shocked laughing cartoon crocodile wearing oversized sunglasses on clean dark emerald background',
  },
];

function drawWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  fromBottom: boolean
) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const ordered = fromBottom ? [...lines].reverse() : lines;
  ordered.forEach((l, i) => {
    const y = fromBottom ? startY - i * lineHeight : startY + i * lineHeight;
    ctx.strokeText(l, centerX, y);
    ctx.fillText(l, centerX, y);
  });
}

function makeRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 8999);
  return `DILLO-${num}`;
}

const CrocHeadMask: React.FC<{
  effect: CrocEffectId;
  scale?: number;
  opacity?: number;
}> = ({ effect, scale = 1, opacity = 0.92 }) => {
  return (
    <svg
      width={Math.round(118 * scale)}
      height={Math.round(68 * scale)}
      viewBox="0 0 120 70"
      className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.75)] select-none"
      style={{ opacity }}
      aria-hidden="true"
    >
      <ellipse cx="60" cy="40" rx="44" ry="22" fill="#2E8B57" stroke="#0F2D1D" strokeWidth="3" />
      <ellipse cx="36" cy="24" rx="11" ry="12" fill="#34A853" stroke="#0F2D1D" strokeWidth="2.5" />
      <ellipse cx="84" cy="24" rx="11" ry="12" fill="#34A853" stroke="#0F2D1D" strokeWidth="2.5" />
      <circle cx="36" cy="23" r="6" fill="#FFFFFF" />
      <circle cx="84" cy="23" r="6" fill="#FFFFFF" />
      <circle cx="37" cy="23" r="3" fill="#0B0A07" />
      <circle cx="83" cy="23" r="3" fill="#0B0A07" />
      <path
        d="M 32 48 L 38 56 L 44 48 L 52 57 L 60 48 L 68 57 L 76 48 L 82 56 L 88 48"
        fill="#FFFFFF"
        stroke="#0F2D1D"
        strokeWidth="1.5"
      />
      {effect === 'cyberpunk' && (
        <rect
          x="20"
          y="16"
          width="80"
          height="14"
          rx="6"
          fill="#A855F7"
          fillOpacity="0.86"
          stroke="#E9D5FF"
          strokeWidth="2"
        />
      )}
      {effect === 'love' && (
        <>
          <circle cx="36" cy="23" r="7" fill="#F43F5E" fillOpacity="0.38" />
          <circle cx="84" cy="23" r="7" fill="#F43F5E" fillOpacity="0.38" />
          <path d="M 60 12 C 56 6, 48 10, 60 20 C 72 10, 64 6, 60 12 Z" fill="#F43F5E" />
        </>
      )}
      {effect === 'techno' && (
        <>
          <rect
            x="18"
            y="18"
            width="84"
            height="10"
            rx="4"
            fill="#0B0A07"
            stroke="#22C55E"
            strokeWidth="2"
          />
          <line
            x1="26"
            y1="23"
            x2="94"
            y2="23"
            stroke="#22C55E"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        </>
      )}
    </svg>
  );
};

export const VideoMemView: React.FC<VideoMemViewProps> = ({
  compact = false,
  onNavigateGallery,
}) => {
  const {
    user,
    isAdmin,
    myPublicProfile,
    userPhotos,
    mySubscription,
    uploadUserPhoto,
    requestPremiumPlanUpgrade,
    setView,
    signInWithGoogle,
    pushToast,
  } = useApp();
  const {
    onlineFriends,
    startDirectCall,
    pendingAutoJoinRoom,
    clearPendingAutoJoinRoom,
  } = useCall();

  const [tab, setTab] = useState<VideoMemTab>('call');
  const [expanded, setExpanded] = useState(false);

  // Screenshot protection state (enforced ONLY when !isAdmin)
  const [privacyVeilActive, setPrivacyVeilActive] = useState(false);

  // Video call & WebRTC state
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localPaneRef = useRef<HTMLDivElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const activeRoomRef = useRef<string>('');
  const remotePeerIdRef = useRef<string | undefined>(undefined);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const peerIdRef = useRef<string>(`p_${Math.random().toString(36).slice(2, 10)}`);
  const draggingOverlayRef = useRef<'mask' | 'meme' | null>(null);
  const didDragRef = useRef(false);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [activeEffect, setActiveEffect] = useState<CrocEffectId>('cyberpunk');
  const [remoteEffect, setRemoteEffect] = useState<CrocEffectId>('cyberpunk');
  const [remoteMemeState, setRemoteMemeState] = useState<RemoteMemeState | null>(null);

  // Interactive mask / meme overlay state coupled directly to the meme generated underneath
  const [maskMode, setMaskMode] = useState<MaskMode>('mask');
  const [overlayScale, setOverlayScale] = useState(1);
  const [overlayOpacity, setOverlayOpacity] = useState(0.92);
  const [maskPos, setMaskPos] = useState<OverlayTransform>({ x: 50, y: 24 });
  const [memePos, setMemePos] = useState<OverlayTransform>({ x: 82, y: 66 });
  const [memeOverlayPreviewUrl, setMemeOverlayPreviewUrl] = useState<string>('');
  const [draggingTarget, setDraggingTarget] = useState<'mask' | 'meme' | null>(null);

  // WebRTC room signaling
  const [roomPanelOpen, setRoomPanelOpen] = useState(false);
  const [roomId, setRoomId] = useState(() => makeRoomCode());
  const [roomConnected, setRoomConnected] = useState(false);
  const [remotePeerNick, setRemotePeerNick] = useState<string | null>(null);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [copiedRoom, setCopiedRoom] = useState(false);

  // Meme Generator state
  const memeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<MemeCategoryId>('cyberpunk');
  const [categorySlider, setCategorySlider] = useState(50);
  const [captionIndex, setCaptionIndex] = useState(0);
  const [customTopText, setCustomTopText] = useState('');
  const [customBottomText, setCustomBottomText] = useState('');
  const [customAiImageUrl, setCustomAiImageUrl] = useState<string>('');
  const [generatingAiMeme, setGeneratingAiMeme] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [requestingPack, setRequestingPack] = useState<'plus' | 'pro' | null>(null);

  const safeAnonNick = useMemo(() => {
    if (user?.uid) {
      return resolveCommunityNickname(myPublicProfile?.displayName, user.uid);
    }
    return '@Dillo_Croco_User';
  }, [myPublicProfile?.displayName, user?.uid]);

  const safeAvatar = useMemo(() => {
    return resolveCommunityAvatar(myPublicProfile?.avatarUrl, user?.uid || 'guest');
  }, [myPublicProfile?.avatarUrl, user?.uid]);

  const currentCat = useMemo(
    () => MEME_CATEGORIES.find((c) => c.id === selectedCategory) || MEME_CATEGORIES[1],
    [selectedCategory]
  );

  const presetCaption = currentCat.captions[captionIndex % currentCat.captions.length];
  const currentCaption = useMemo(
    () => ({
      top: customTopText.trim() || presetCaption.top,
      bottom: customBottomText.trim() || presetCaption.bottom,
    }),
    [customBottomText, customTopText, presetCaption.bottom, presetCaption.top]
  );
  const memeImageSource = customAiImageUrl || currentCat.baseImage;

  // Daily publication limit (5/day free, +10 -> 15 for Plus, +50 -> 55 for Pro, unlimited for Admin)
  const publishedTodayCount = useMemo(() => {
    if (!user?.uid) return 0;
    const today = new Date();
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth();
    const d = today.getUTCDate();
    return userPhotos.filter((ph) => {
      if (ph.ownerUid !== user.uid) return false;
      const tag = (ph.speciesTag || '').toLowerCase();
      if (!tag.startsWith('videomem') && !tag.startsWith('dillomem')) return false;
      const rawDate = ph.createdAt;
      let dt: Date | null = null;
      if (typeof rawDate === 'string') {
        dt = new Date(rawDate);
      } else if (rawDate && typeof rawDate === 'object' && 'seconds' in rawDate) {
        dt = new Date(rawDate.seconds * 1000);
      }
      if (!dt || Number.isNaN(dt.getTime())) return false;
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m && dt.getUTCDate() === d;
    }).length;
  }, [user?.uid, userPhotos]);

  const dailyPublishLimit = useMemo(() => {
    if (isAdmin) return Infinity;
    if (mySubscription?.status === 'active') {
      if (mySubscription.planTier === 'pro') return 55;
      if (mySubscription.planTier === 'plus') return 15;
    }
    return 5;
  }, [isAdmin, mySubscription]);

  // Screenshot block protections (strictly active when !isAdmin)
  useEffect(() => {
    if (isAdmin) {
      setPrivacyVeilActive(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key))) {
        setPrivacyVeilActive(true);
        try {
          void navigator.clipboard?.writeText('Zrzut ekranu zablokowany — DilloCrocodillo Video Mem');
        } catch {
          // Ignore clipboard permissions
        }
        pushToast(
          'Blokada zrzutów ekranu aktywna',
          'Nagrywanie i zrzuty ekranu są chronione (wyłączone tylko dla Admina).',
          'warning'
        );
        window.setTimeout(() => setPrivacyVeilActive(false), 2600);
      }
    };
    const onBlur = () => setPrivacyVeilActive(true);
    const onFocus = () => setPrivacyVeilActive(false);
    const onVisibility = () => {
      setPrivacyVeilActive(document.hidden);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isAdmin, pushToast]);

  // Keep active mask accent synced with generated meme category effect
  const activeEffectMeta = useMemo(
    () => CROC_EFFECTS.find((fx) => fx.id === activeEffect) || CROC_EFFECTS[0],
    [activeEffect]
  );

  // Render live 1:1 meme preview canvas
  useEffect(() => {
    const canvas = memeCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || !memeCanvasRef.current) return;
      const size = 560;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Cover crop to 1:1 square
      const scale = Math.max(size / img.width, size / img.height);
      const sw = size / scale;
      const sh = size / scale;
      const sx = (img.width - sw) / 2;
      const sy = (img.height - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

      // Subtle atmospheric gradient top/bottom matching mockup
      const topGrad = ctx.createLinearGradient(0, 0, 0, 150);
      topGrad.addColorStop(0, 'rgba(9,17,14,0.88)');
      topGrad.addColorStop(1, 'rgba(9,17,14,0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, size, 150);

      const botGrad = ctx.createLinearGradient(0, size - 150, 0, size);
      botGrad.addColorStop(0, 'rgba(9,17,14,0)');
      botGrad.addColorStop(1, 'rgba(9,17,14,0.92)');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, size - 150, size, 150);

      // Neon border accent based on category slider intensity
      const borderAlpha = 0.3 + (categorySlider / 100) * 0.55;
      ctx.strokeStyle =
        currentCat.effect === 'love'
          ? `rgba(244,63,94,${borderAlpha})`
          : currentCat.effect === 'cyberpunk'
          ? `rgba(168,85,247,${borderAlpha})`
          : `rgba(34,197,94,${borderAlpha})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, size - 6, size - 6);

      // Impact meme typography
      const fontSize = Math.round(30 + (categorySlider / 100) * 8);
      ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#070E0B';
      ctx.lineWidth = 6;

      ctx.textBaseline = 'top';
      drawWrappedLines(ctx, currentCaption.top, size / 2, 22, size - 44, fontSize * 1.12, false);

      ctx.textBaseline = 'bottom';
      drawWrappedLines(
        ctx,
        currentCaption.bottom,
        size / 2,
        size - 34,
        size - 44,
        fontSize * 1.12,
        true
      );

      // Copyright-free stamp
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(229,231,235,0.85)';
      ctx.lineWidth = 3;
      ctx.textBaseline = 'bottom';
      ctx.fillText('© DilloCrocodillo · 100% Autorskie / Zero Copyright', size / 2, size - 10);

      // Update live interactive overlay snapshot used on the video chat above
      try {
        setMemeOverlayPreviewUrl(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        setMemeOverlayPreviewUrl(memeImageSource);
      }
    };
    img.src = memeImageSource;
    return () => {
      cancelled = true;
    };
  }, [categorySlider, currentCaption.bottom, currentCaption.top, currentCat.effect, memeImageSource]);

  const sendSignal = useCallback(
    async (signalType: 'offer' | 'answer' | 'ice' | 'effect' | 'meme', payload: unknown, toPeerId?: string) => {
      const targetRoom = activeRoomRef.current || roomId.trim().toUpperCase();
      if (!targetRoom) return;
      try {
        await fetch(`/api/videomem/room/${encodeURIComponent(targetRoom)}/signal`, {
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
        // Ignore transient signal errors
      }
    },
    [roomId]
  );

  const stopCamera = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const disconnectRoom = useCallback(() => {
    sseRef.current?.close();
    sseRef.current = null;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    activeRoomRef.current = '';
    remotePeerIdRef.current = undefined;
    pendingIceRef.current = [];
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setRoomConnected(false);
    setHasRemoteStream(false);
    setRemotePeerNick(null);
    setRemoteMemeState(null);
  }, []);

  const endCall = useCallback(() => {
    disconnectRoom();
    stopCamera();
    pushToast('Zakończono połączenie Video Mem', 'Kamera i pokój zostały zamknięte.', 'info');
  }, [disconnectRoom, pushToast, stopCamera]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectRoom();
      stopCamera();
    };
  }, [disconnectRoom, stopCamera]);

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

  const toggleCamera = async () => {
    if (cameraOn) {
      stopCamera();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: micOn });
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      if (pcRef.current) {
        const pc = pcRef.current;
        const existingSenders = pc.getSenders();
        for (const track of stream.getTracks()) {
          const existing = existingSenders.find((s) => s.track?.kind === track.kind);
          if (existing) {
            await existing.replaceTrack(track);
          } else {
            pc.addTrack(track, stream);
          }
        }
        // Renegotiate so the remote peer receives the new camera/mic tracks immediately
        if (pc.signalingState === 'stable') {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          void sendSignal('offer', offer, remotePeerIdRef.current);
        }
      }
      setCameraOn(true);
      pushToast('Kamera włączona', 'Efekty krokodylków AR są aktywne na podglądzie live.', 'success');
    } catch {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
        localStreamRef.current = audioOnly;
        if (pcRef.current) {
          audioOnly.getTracks().forEach((track) => pcRef.current?.addTrack(track, audioOnly));
          if (pcRef.current.signalingState === 'stable') {
            const offer = await pcRef.current.createOffer();
            await pcRef.current.setLocalDescription(offer);
            void sendSignal('offer', offer, remotePeerIdRef.current);
          }
        }
        pushToast(
          'Tryb głosowy',
          'Brak kamery lub zgody na wideo — połączono z mikrofonem.',
          'warning'
        );
      } catch {
        pushToast(
          'Brak dostępu do kamery',
          'Zezwól przeglądarce na dostęp do kamery, aby uruchomić obraz wideo.',
          'warning'
        );
      }
    }
  };

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
  };

  const createPeerConnection = useCallback(
    (targetPeerId?: string) => {
      pcRef.current?.close();
      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      });
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }
      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          void sendSignal('ice', ev.candidate.toJSON(), targetPeerId || remotePeerIdRef.current);
        }
      };
      pc.ontrack = (ev) => {
        const [stream] = ev.streams;
        if (remoteVideoRef.current) {
          if (stream) {
            remoteVideoRef.current.srcObject = stream;
          } else {
            const existing = (remoteVideoRef.current.srcObject as MediaStream | null) || new MediaStream();
            existing.addTrack(ev.track);
            remoteVideoRef.current.srcObject = existing;
          }
          setHasRemoteStream(true);
        }
      };
      pcRef.current = pc;
      return pc;
    },
    [sendSignal]
  );

  const connectRoom = useCallback(
    (roomOverride?: string) => {
      const sourceRoom = typeof roomOverride === 'string' ? roomOverride : roomId;
      const cleanRoom = sourceRoom.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (cleanRoom.length < 4) {
        pushToast('Podaj kod pokoju (min. 4 znaki)', undefined, 'warning');
        return;
      }
      disconnectRoom();
      activeRoomRef.current = cleanRoom;
      setRoomId(cleanRoom);
      const url = `/api/videomem/room/${encodeURIComponent(cleanRoom)}/events?peerId=${encodeURIComponent(
        peerIdRef.current
      )}&nick=${encodeURIComponent(safeAnonNick)}`;
      const es = new EventSource(url);
      sseRef.current = es;

      es.onopen = () => {
        setRoomConnected(true);
        pushToast('Połączono z pokojem Video Mem', `Kod pokoju: ${cleanRoom}`, 'success');
      };

      es.onmessage = async (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            peerId?: string;
            nick?: string;
            peers?: Array<{ peerId: string; nick: string }>;
            fromPeerId?: string;
            signalType?: string;
            payload?: Record<string, unknown>;
          };
          if (msg.type === 'welcome' && Array.isArray(msg.peers) && msg.peers.length > 0) {
            const other = msg.peers[0];
            remotePeerIdRef.current = other.peerId;
            setRemotePeerNick(other.nick);
            const pc = createPeerConnection(other.peerId);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            void sendSignal('offer', offer, other.peerId);
          } else if (msg.type === 'peer_joined' && msg.nick) {
            remotePeerIdRef.current = msg.peerId;
            setRemotePeerNick(msg.nick);
            pushToast('Znajomy dołączył', `${msg.nick} jest w pokoju Video Mem.`, 'info');
          } else if (msg.type === 'peer_left') {
            remotePeerIdRef.current = undefined;
            setRemotePeerNick(null);
            setHasRemoteStream(false);
            setRemoteMemeState(null);
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
          } else if (msg.type === 'signal' && msg.signalType === 'effect' && msg.payload) {
            const ef = msg.payload.effect as CrocEffectId;
            if (ef === 'cyberpunk' || ef === 'love' || ef === 'techno') {
              setRemoteEffect(ef);
            }
          } else if (msg.type === 'signal' && msg.signalType === 'meme' && msg.payload) {
            const p = msg.payload;
            const ef = (p.effect as CrocEffectId) || 'cyberpunk';
            const safeEffect: CrocEffectId =
              ef === 'cyberpunk' || ef === 'love' || ef === 'techno' ? ef : 'cyberpunk';
            const rawMode = p.maskMode as MaskMode;
            const safeMode: MaskMode =
              rawMode === 'off' || rawMode === 'mask' || rawMode === 'meme' || rawMode === 'both'
                ? rawMode
                : 'mask';
            const rawImg = typeof p.imageUrl === 'string' ? p.imageUrl : undefined;
            const safeImg =
              rawImg && (rawImg.startsWith('./assets/') || rawImg.startsWith('https://'))
                ? rawImg
                : undefined;
            setRemoteEffect(safeEffect);
            setRemoteMemeState({
              catId: typeof p.catId === 'string' ? (p.catId as MemeCategoryId) : undefined,
              effect: safeEffect,
              topText: typeof p.topText === 'string' ? p.topText.slice(0, 80) : undefined,
              bottomText: typeof p.bottomText === 'string' ? p.bottomText.slice(0, 80) : undefined,
              imageUrl: safeImg,
              maskMode: safeMode,
              scale: typeof p.scale === 'number' ? Math.max(0.6, Math.min(1.6, p.scale)) : 1,
              opacity: typeof p.opacity === 'number' ? Math.max(0.3, Math.min(1, p.opacity)) : 0.92,
            });
          } else if (msg.type === 'signal' && msg.signalType === 'offer' && msg.payload) {
            remotePeerIdRef.current = msg.fromPeerId;
            let pc = pcRef.current;
            if (!pc) {
              pc = createPeerConnection(msg.fromPeerId);
            }
            if (pc.signalingState !== 'stable') {
              await Promise.all([
                pc.setLocalDescription({ type: 'rollback' }),
                pc.setRemoteDescription(
                  new RTCSessionDescription(msg.payload as unknown as RTCSessionDescriptionInit)
                ),
              ]);
            } else {
              await pc.setRemoteDescription(
                new RTCSessionDescription(msg.payload as unknown as RTCSessionDescriptionInit)
              );
            }
            await flushPendingIce(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            void sendSignal('answer', answer, msg.fromPeerId);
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
          // Ignore malformed signal frames
        }
      };

      es.onerror = () => {
        setRoomConnected(false);
      };
    },
    [createPeerConnection, disconnectRoom, flushPendingIce, pushToast, roomId, safeAnonNick, sendSignal]
  );

  // Auto-join room when switching over from a direct friend call into Video Mem AR
  useEffect(() => {
    if (!pendingAutoJoinRoom || !user) return;
    const room = pendingAutoJoinRoom;
    clearPendingAutoJoinRoom();
    setRoomPanelOpen(true);
    setTab('call');
    connectRoom(room);
  }, [clearPendingAutoJoinRoom, connectRoom, pendingAutoJoinRoom, user]);

  const broadcastMemeOverlay = useCallback(
    (overrides?: {
      catId?: MemeCategoryId;
      effect?: CrocEffectId;
      topText?: string;
      bottomText?: string;
      imageUrl?: string;
      maskMode?: MaskMode;
      scale?: number;
      opacity?: number;
    }) => {
      if (!roomConnected) return;
      const img = overrides?.imageUrl ?? memeImageSource;
      const safeImageUrl =
        img && (img.startsWith('./assets/') || img.startsWith('https://')) ? img : currentCat.baseImage;
      void sendSignal('meme', {
        catId: overrides?.catId ?? selectedCategory,
        effect: overrides?.effect ?? activeEffect,
        topText: overrides?.topText ?? currentCaption.top,
        bottomText: overrides?.bottomText ?? currentCaption.bottom,
        imageUrl: safeImageUrl,
        maskMode: overrides?.maskMode ?? maskMode,
        scale: overrides?.scale ?? overlayScale,
        opacity: overrides?.opacity ?? overlayOpacity,
      });
    },
    [
      activeEffect,
      currentCaption.bottom,
      currentCaption.top,
      currentCat.baseImage,
      maskMode,
      memeImageSource,
      overlayOpacity,
      overlayScale,
      roomConnected,
      selectedCategory,
      sendSignal,
    ]
  );

  const handleSelectMaskMode = (nextMode: MaskMode) => {
    setMaskMode(nextMode);
    broadcastMemeOverlay({ maskMode: nextMode });
  };

  const handleSelectCategory = (catId: MemeCategoryId) => {
    const found = MEME_CATEGORIES.find((c) => c.id === catId);
    const nextIdx = captionIndex + 1;
    setSelectedCategory(catId);
    setCustomAiImageUrl('');
    setCustomTopText('');
    setCustomBottomText('');
    setCaptionIndex(nextIdx);
    if (found) {
      setActiveEffect(found.effect);
      const nextCaption = found.captions[nextIdx % found.captions.length];
      broadcastMemeOverlay({
        catId,
        effect: found.effect,
        topText: nextCaption.top,
        bottomText: nextCaption.bottom,
        imageUrl: found.baseImage,
      });
    }
  };

  const handleApplyMemeToVideo = () => {
    setActiveEffect(currentCat.effect);
    setMaskMode('both');
    setTab('call');
    broadcastMemeOverlay({
      effect: currentCat.effect,
      maskMode: 'both',
    });
    pushToast(
      'Nałożono mem na wideo czat',
      'Przeciągnij maskę lub nakładkę mema bezpośrednio na ekranie wideo.',
      'success'
    );
  };

  const handleResetOverlays = () => {
    setMaskPos({ x: 50, y: 24 });
    setMemePos({ x: 82, y: 66 });
    setOverlayScale(1);
    setOverlayOpacity(0.92);
  };

  const startOverlayDrag = (target: 'mask' | 'meme', e: React.PointerEvent<HTMLDivElement>) => {
    const pane = localPaneRef.current;
    if (!pane) return;
    e.stopPropagation();
    const rect = pane.getBoundingClientRect();
    const current = target === 'mask' ? maskPos : memePos;
    const pointerX = ((e.clientX - rect.left) / rect.width) * 100;
    const pointerY = ((e.clientY - rect.top) / rect.height) * 100;
    draggingOverlayRef.current = target;
    didDragRef.current = false;
    dragOffsetRef.current = { dx: pointerX - current.x, dy: pointerY - current.y };
    setDraggingTarget(target);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveOverlayDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = draggingOverlayRef.current;
    const pane = localPaneRef.current;
    if (!target || !pane) return;
    const rect = pane.getBoundingClientRect();
    const nextX = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100 - dragOffsetRef.current.dx));
    const nextY = Math.max(12, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100 - dragOffsetRef.current.dy));
    const current = target === 'mask' ? maskPos : memePos;
    if (Math.hypot(nextX - current.x, nextY - current.y) > 0.6) {
      didDragRef.current = true;
    }
    if (target === 'mask') {
      setMaskPos({ x: nextX, y: nextY });
    } else {
      setMemePos({ x: nextX, y: nextY });
    }
  };

  const endOverlayDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingOverlayRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
    }
    draggingOverlayRef.current = null;
    setDraggingTarget(null);
  };

  const handleGenerateUniqueAiMeme = async () => {
    if (!user) {
      pushToast('Zaloguj się', 'Aby wygenerować unikatową grafikę AI, zaloguj się przez Google.', 'warning');
      return;
    }
    setGeneratingAiMeme(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/dillomem/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mode: 'community',
          stylePreset: 'meme',
          aspectRatio: '1:1',
          prompt: `${currentCat.prompt}. Clean composition suitable for meme captions: "${currentCaption.top}" / "${currentCaption.bottom}".`,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; imageUrl?: string; message?: string };
      if (!res.ok || !data.ok || !data.imageUrl) {
        throw new Error(data.message || 'Nie udało się wygenerować unikatowego mema AI.');
      }
      setCustomAiImageUrl(data.imageUrl);
      setActiveEffect(currentCat.effect);
      if (maskMode === 'off') {
        setMaskMode('both');
      }
      broadcastMemeOverlay({
        effect: currentCat.effect,
        imageUrl: data.imageUrl,
        maskMode: maskMode === 'off' ? 'both' : maskMode,
      });
      pushToast(
        'Nowy autorski mem gotowy',
        'Nakładka na wideo czacie została automatycznie zaktualizowana.',
        'success'
      );
    } catch (err) {
      pushToast(
        'Błąd generowania AI',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setGeneratingAiMeme(false);
    }
  };

  const getMemeJpgDataUrl = (maxBytes = 410_000): string => {
    const canvas = memeCanvasRef.current;
    if (!canvas) throw new Error('Podgląd mema nie jest gotowy.');
    let q = 0.88;
    let data = canvas.toDataURL('image/jpeg', q);
    while (data.length > maxBytes && q > 0.45) {
      q -= 0.08;
      data = canvas.toDataURL('image/jpeg', q);
    }
    return data;
  };

  const handlePublish = async (goToGalleryAfter: boolean) => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    if (!isAdmin && publishedTodayCount >= dailyPublishLimit) {
      pushToast(
        'Osiągnięto dzienny limit publikacji',
        `Wykorzystałeś ${publishedTodayCount}/${dailyPublishLimit}. Dokup pakiet +10 lub +50 publikacji poniżej.`,
        'warning'
      );
      return;
    }
    setPublishing(true);
    try {
      const jpgDataUrl = getMemeJpgDataUrl(410_000);
      await uploadUserPhoto({
        imageDataUrl: jpgDataUrl,
        caption: `${currentCaption.top} — ${currentCaption.bottom}`.slice(0, 280),
        allowComments: true,
        speciesTag: `VideoMem · ${currentCat.label}`,
      });
      if (goToGalleryAfter) {
        if (onNavigateGallery) {
          onNavigateGallery();
        } else {
          setView('social');
        }
      }
    } catch (err) {
      pushToast(
        'Nie udało się opublikować mema',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleShareExternal = async () => {
    try {
      const jpgDataUrl = getMemeJpgDataUrl(900_000);
      const caption = `${currentCaption.top} — ${currentCaption.bottom} #DilloCrocodillo`;
      if (typeof navigator.share === 'function') {
        const blob = await (await fetch(jpgDataUrl)).blob();
        const file = new File([blob], `dillo_videomem_${Date.now()}.jpg`, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'DilloCrocodillo Video Mem', text: caption, files: [file] });
          return;
        }
      }
      // Download JPG fallback
      const a = document.createElement('a');
      a.href = jpgDataUrl;
      a.download = `dillo_videomem_${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      pushToast('Pobrano mem JPG', 'Gotowy do udostępnienia na Facebooku, X lub WhatsApp.', 'success');
    } catch {
      // User dismissed share sheet
    }
  };

  const handleBuyPublishPack = async (tier: 'plus' | 'pro') => {
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setRequestingPack(tier);
    try {
      await requestPremiumPlanUpgrade(tier);
    } catch (err) {
      pushToast(
        'Błąd wniosku o pakiet',
        err instanceof Error ? err.message : 'Spróbuj ponownie.',
        'error'
      );
    } finally {
      setRequestingPack(null);
    }
  };

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedRoom(true);
      setTimeout(() => setCopiedRoom(false), 1800);
      pushToast('Skopiowano kod pokoju', `Wyślij kod ${roomId} znajomemu.`, 'success');
    } catch {
      pushToast('Skopiuj kod ręcznie', roomId, 'info');
    }
  };

  const containerClass = expanded
    ? 'fixed inset-0 z-50 overflow-y-auto bg-[#07100D] p-3 sm:p-5'
    : compact
    ? 'w-full'
    : 'max-w-[1380px] mx-auto px-4 sm:px-6 py-6';

  if (!user) {
    return (
      <section className={containerClass}>
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-8 sm:p-12 text-center space-y-6">
          <div className="flex flex-col items-center gap-3">
            <img
              src="./assets/avatars/croc_meme_6.jpg"
              alt="Podgląd zablokowany · Video Mem DCD"
              className="w-28 h-28 rounded-2xl object-cover border-2 border-[#16A34A]/70 bg-[#0B0A07] shadow-lg"
            />
          </div>

          <div className="space-y-2 max-w-xl mx-auto">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#22C55E]">
              DilloCrocodillo · Video Mem &amp; Generator
            </p>
            <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">
              Video Mem dostępny po zalogowaniu
            </h1>
            <p className="text-sm text-[#B4AA8C] leading-relaxed">
              Ze względów bezpieczeństwa i ochrony prywatności podgląd połączeń wideo,
              filtrów krokodylków oraz generatora memów jest zablokowany dla gości.
              Zaloguj się na swoje konto, aby odblokować funkcję Video Mem.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors cursor-pointer"
            >
              Zaloguj się przez Google
            </button>
            <button
              type="button"
              onClick={() => setView('social')}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold rounded-xl border border-[#4D422B] bg-[#1E1A11] text-[#E4CA86] hover:border-[#DFB85B] transition-colors cursor-pointer"
            >
              Przejdź do Społeczności
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      className={containerClass}
      onContextMenu={(e) => {
        if (!isAdmin) e.preventDefault();
      }}
    >
      <div
        className={`relative rounded-2xl border border-[#1E3A30] bg-[#0A1411] overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.65)] ${
          !isAdmin ? 'select-none' : ''
        }`}
      >
        {/* Screenshot Block Privacy Veil (non-admin only) */}
        {privacyVeilActive && !isAdmin && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#060C0A]/95 backdrop-blur-lg p-6 text-center">
            <ShieldAlert className="h-12 w-12 text-amber-400 mb-3" />
            <h3 className="text-lg font-bold text-amber-200">
              Blokada zrzutów ekranu aktywna
            </h3>
            <p className="text-xs text-[#A7BDB4] max-w-sm mt-1">
              Obraz wideo i memy są chronione przed przechwytywaniem ekranu. Wróć do okna aplikacji, aby kontynuować.
            </p>
          </div>
        )}

        {/* TOP HEADER BAR (1:1 with attached graphic) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E3A30] bg-[#0E1B16] px-4 sm:px-5 py-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="emblem" className="h-9 w-9 shrink-0" />
            <div className="leading-tight">
              <div className="text-sm sm:text-base font-bold text-[#ECFDF5] tracking-tight">
                DilloCrocodillo
              </div>
              <div className="text-[11px] text-[#7FA697]">Video Chat &amp; Memes</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setTab('call')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === 'call'
                  ? 'bg-[#16A34A] text-white shadow-[0_0_16px_rgba(34,197,94,0.35)]'
                  : 'text-[#B4CCC2] hover:bg-[#152922]'
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              Wideo Rozmowa
            </button>
            <button
              type="button"
              onClick={() => setTab('generator')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === 'generator'
                  ? 'bg-[#16A34A] text-white shadow-[0_0_16px_rgba(34,197,94,0.35)]'
                  : 'text-[#B4CCC2] hover:bg-[#152922]'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Generator Memów
            </button>
            <button
              type="button"
              onClick={() => setView('marketplace')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold text-[#B4CCC2] hover:bg-[#152922] transition cursor-pointer"
            >
              <Shirt className="h-3.5 w-3.5" />
              Kolekcja Odzieży
            </button>
            <button
              type="button"
              onClick={() => setTab('rules')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                tab === 'rules'
                  ? 'bg-[#16A34A] text-white shadow-[0_0_16px_rgba(34,197,94,0.35)]'
                  : 'text-[#B4CCC2] hover:bg-[#152922]'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Zasady &amp; Limity
            </button>
          </div>
        </div>

        {/* MAIN CONTENT AREA */}
        {tab === 'rules' ? (
          <div className="p-5 sm:p-7 grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-[#1E3A30] bg-[#0E1B16] p-5 space-y-3">
              <h3 className="text-base font-semibold text-[#ECFDF5] flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#22C55E]" />
                Bezpieczeństwo i Anonimowość Video Mem
              </h3>
              <ul className="space-y-2 text-xs text-[#A7BDB4] leading-relaxed">
                <li>• Podczas rozmów i publikacji wyświetlane są wyłącznie losowe pseudonimy (np. {safeAnonNick}).</li>
                <li>• Blokada zrzutów ekranu pozostaje stale aktywna dla użytkowników i wyłączona wyłącznie dla administratora.</li>
                <li>• W pokoju Video Mem może przebywać maksymalnie 4 uczestników z bezpośrednim połączeniem WebRTC.</li>
                <li>• Każda grafika memowa jest generowana autorsko bez naruszania praw autorskich (Zero Copyright).</li>
              </ul>
            </div>
            <div className="rounded-xl border border-[#1E3A30] bg-[#0E1B16] p-5 space-y-3">
              <h3 className="text-base font-semibold text-[#ECFDF5] flex items-center gap-2">
                <Tag className="h-4 w-4 text-[#22C55E]" />
                Limity publikacji i Konkurs odzieżowy
              </h3>
              <ul className="space-y-2 text-xs text-[#A7BDB4] leading-relaxed">
                <li>• Generowanie podglądów memów dziś: <strong className="text-[#22C55E]">BEZ LIMITU</strong>.</li>
                <li>• Darmowy limit dzienny publikacji w profilu: <strong className="text-[#ECFDF5]">5 / dzień</strong>.</li>
                <li>• Pakiety rozszerzające: <strong className="text-[#ECFDF5]">+10 publikacji (4,99 zł/dzień)</strong> oraz <strong className="text-[#ECFDF5]">+50 publikacji (19,99 zł/dzień)</strong>.</li>
                <li>• Administrator posiada nielimitowane publikacje oraz wyłączoną blokadę zrzutów ekranu.</li>
                <li>• Najlepsze memy społeczności biorą udział w konkursie na limitowaną kolekcję odzieży DilloCrocodillo!</li>
              </ul>
            </div>
          </div>
        ) : (
          <div className="p-3 sm:p-5 flex flex-col gap-5">
            {/* TOP PANEL: CLEAN VIDEO CALL WITH INTERACTIVE MEME-LINKED OVERLAYS */}
            {tab === 'call' && (
              <section className="flex flex-col rounded-xl border border-[#22C55E]/40 bg-[#0D1A15] overflow-hidden shadow-[0_0_24px_rgba(34,197,94,0.08)]">
                {/* Clean Minimal Video Header */}
                <div className="flex items-center justify-between gap-2 border-b border-[#1E3A30] px-4 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                        cameraOn ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                      }`}
                    />
                    <h2 className="text-sm font-semibold text-[#ECFDF5] truncate">
                      Wideo Czat Mem
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpanded((e) => !e)}
                      className="rounded p-1.5 text-[#A7BDB4] hover:bg-[#152922] hover:text-white cursor-pointer"
                      title={expanded ? 'Zamknij pełny ekran' : 'Powiększ'}
                    >
                      {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={endCall}
                      className="rounded p-1.5 text-[#A7BDB4] hover:bg-red-950/50 hover:text-red-300 cursor-pointer"
                      title="Zakończ rozmowę"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Room code bar + online friends direct call strip (collapsible) */}
                {roomPanelOpen && (
                  <div className="border-b border-[#1E3A30] bg-[#08120F] px-3 py-2.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[#8FB0A2]">Pokój:</span>
                      <input
                        type="text"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                        className="w-28 rounded border border-[#1E3A30] bg-[#0E1B16] px-2 py-1 font-mono text-xs text-[#ECFDF5]"
                      />
                      <button
                        type="button"
                        onClick={() => void copyRoomCode()}
                        className="inline-flex items-center gap-1 rounded border border-[#1E3A30] px-2 py-1 text-[11px] text-[#B4CCC2] hover:border-[#22C55E] cursor-pointer"
                      >
                        {copiedRoom ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
                        Kopiuj
                      </button>
                      <button
                        type="button"
                        onClick={() => (roomConnected ? disconnectRoom() : connectRoom())}
                        className={`ml-auto rounded px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                          roomConnected
                            ? 'bg-red-600/80 text-white hover:bg-red-500'
                            : 'bg-[#16A34A] text-white hover:bg-[#22C55E]'
                        }`}
                      >
                        {roomConnected ? 'Rozłącz' : 'Połącz pokój'}
                      </button>
                    </div>

                    {onlineFriends.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1A3128]">
                        <span className="text-[11px] text-emerald-400 font-semibold">
                          Aktywni znajomi:
                        </span>
                        {onlineFriends.map((friend) => (
                          <div
                            key={friend.uid}
                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-[#0F2119] pl-1 pr-1.5 py-0.5"
                          >
                            <img
                              src={resolveCommunityAvatar(friend.avatarUrl, friend.uid)}
                              alt={friend.displayName}
                              className="h-5 w-5 rounded-full object-cover"
                            />
                            <span className="text-[11px] text-[#ECFDF5] max-w-[110px] truncate">
                              {friend.displayName}
                            </span>
                            <button
                              type="button"
                              onClick={() => void startDirectCall(friend, 'video')}
                              title={`Połączenie wideo: ${friend.displayName}`}
                              className="rounded-full bg-[#16A34A] p-1 text-white hover:bg-[#22C55E] cursor-pointer"
                            >
                              <Video className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void startDirectCall(friend, 'audio')}
                              title={`Połączenie głosowe: ${friend.displayName}`}
                              className="rounded-full border border-emerald-500/50 bg-[#142B20] p-1 text-emerald-300 hover:bg-[#1C3B2C] cursor-pointer"
                            >
                              <Phone className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Clean Dual Video Stage (no floating text banners or bouncing meme strips) */}
                <div className="grid grid-cols-1 md:grid-cols-2 min-h-[320px] sm:min-h-[390px] bg-[#060E0B]">
                  {/* LOCAL PARTICIPANT PANE WITH INTERACTIVE DRAGGABLE OVERLAYS */}
                  <div
                    ref={localPaneRef}
                    className="relative min-h-[260px] md:min-h-[390px] border-b md:border-b-0 md:border-r border-[#1E3A30] overflow-hidden flex items-center justify-center touch-none"
                  >
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`h-full w-full object-cover ${cameraOn ? 'block' : 'hidden'}`}
                    />
                    {!cameraOn && (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-b from-[#10231C] to-[#08120F]">
                        <img
                          src={safeAvatar}
                          alt={safeAnonNick}
                          className="h-28 w-28 rounded-full border-2 border-[#22C55E]/70 object-cover"
                        />
                      </div>
                    )}

                    {/* Interactive Croc AR Mask (styled from meme generated below, draggable) */}
                    {(maskMode === 'mask' || maskMode === 'both') && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="Przeciągnij maskę AR"
                        onPointerDown={(e) => startOverlayDrag('mask', e)}
                        onPointerMove={moveOverlayDrag}
                        onPointerUp={endOverlayDrag}
                        onPointerCancel={endOverlayDrag}
                        onClick={() => {
                          if (!didDragRef.current) {
                            handleSelectMaskMode(maskMode === 'both' ? 'meme' : 'both');
                          }
                        }}
                        className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 touch-none transition-shadow ${
                          draggingTarget === 'mask' ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
                        }`}
                        style={{
                          left: `${maskPos.x}%`,
                          top: `${maskPos.y}%`,
                        }}
                      >
                        <CrocHeadMask
                          effect={activeEffect}
                          scale={overlayScale}
                          opacity={overlayOpacity}
                        />
                      </div>
                    )}

                    {/* Interactive Generated Meme Card Overlay (synced live from generator below, draggable) */}
                    {(maskMode === 'meme' || maskMode === 'both') && (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label="Przeciągnij nakładkę wygenerowanego mema"
                        onPointerDown={(e) => startOverlayDrag('meme', e)}
                        onPointerMove={moveOverlayDrag}
                        onPointerUp={endOverlayDrag}
                        onPointerCancel={endOverlayDrag}
                        className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 touch-none rounded-xl overflow-hidden border-2 bg-[#09110E]/90 shadow-[0_10px_28px_rgba(0,0,0,0.75)] ${
                          draggingTarget === 'meme' ? 'cursor-grabbing' : 'cursor-grab'
                        }`}
                        style={{
                          left: `${memePos.x}%`,
                          top: `${memePos.y}%`,
                          width: `${Math.round(126 * overlayScale)}px`,
                          opacity: overlayOpacity,
                          borderColor: activeEffectMeta.accent,
                          boxShadow: `0 8px 26px ${activeEffectMeta.glow}`,
                        }}
                      >
                        <img
                          src={memeOverlayPreviewUrl || memeImageSource}
                          alt={currentCat.label}
                          draggable={false}
                          className="block w-full aspect-square object-cover pointer-events-none select-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* REMOTE PEER PANE (clean, shows peer overlay only when received over WebRTC) */}
                  <div className="relative min-h-[240px] md:min-h-[390px] overflow-hidden flex items-center justify-center">
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className={`h-full w-full object-cover ${hasRemoteStream ? 'block' : 'hidden'}`}
                    />
                    {!hasRemoteStream && (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-b from-[#0E1E18] to-[#060E0B]">
                        <img
                          src="./assets/avatars/croc_meme_2.jpg"
                          alt={remotePeerNick || 'Uczestnik'}
                          className="h-28 w-28 rounded-full border-2 border-[#22C55E]/45 object-cover opacity-90"
                        />
                      </div>
                    )}

                    {remoteMemeState &&
                      (remoteMemeState.maskMode === 'mask' || remoteMemeState.maskMode === 'both') && (
                        <div className="pointer-events-none absolute left-1/2 top-[22%] -translate-x-1/2 -translate-y-1/2 z-20">
                          <CrocHeadMask
                            effect={remoteEffect}
                            scale={remoteMemeState.scale ?? 0.95}
                            opacity={remoteMemeState.opacity ?? 0.9}
                          />
                        </div>
                      )}

                    {remoteMemeState &&
                      (remoteMemeState.maskMode === 'meme' || remoteMemeState.maskMode === 'both') &&
                      remoteMemeState.imageUrl && (
                        <div className="pointer-events-none absolute right-3 bottom-3 z-20 w-24 rounded-lg overflow-hidden border border-[#22C55E]/70 shadow-lg bg-[#09110E]">
                          <img
                            src={remoteMemeState.imageUrl}
                            alt=""
                            className="block w-full aspect-square object-cover"
                          />
                        </div>
                      )}
                  </div>
                </div>

                {/* Interactive Mask / Meme Controls Bar (outside the video screen) */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E3A30] bg-[#0B1512] px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[#8FB0A2] mr-1">
                      <Layers className="h-3.5 w-3.5 text-[#22C55E]" />
                      Nakładka:
                    </span>
                    {(
                      [
                        { id: 'mask', label: 'Maska AR' },
                        { id: 'meme', label: 'Nakładka Mem' },
                        { id: 'both', label: 'Obie' },
                        { id: 'off', label: 'Wyłącz' },
                      ] as Array<{ id: MaskMode; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectMaskMode(opt.id)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          maskMode === opt.id
                            ? 'border-[#22C55E] bg-[#163428] text-white'
                            : 'border-[#1E3A30] bg-[#0E1B16] text-[#B4CCC2] hover:border-[#2E5747]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#A7BDB4]">
                      <span>Rozmiar</span>
                      <input
                        type="range"
                        min={0.65}
                        max={1.45}
                        step={0.05}
                        value={overlayScale}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setOverlayScale(val);
                          broadcastMemeOverlay({ scale: val });
                        }}
                        className="w-20 accent-[#22C55E] cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-[#A7BDB4]">
                      <span>Krycie</span>
                      <input
                        type="range"
                        min={0.35}
                        max={1}
                        step={0.05}
                        value={overlayOpacity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setOverlayOpacity(val);
                          broadcastMemeOverlay({ opacity: val });
                        }}
                        className="w-20 accent-[#22C55E] cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleResetOverlays}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A30] bg-[#0E1B16] px-2 py-1 text-[11px] text-[#B4CCC2] hover:border-[#22C55E] cursor-pointer"
                      title="Resetuj pozycję maski i nakładki"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Bottom Call Controls Bar */}
                <div className="flex items-center justify-center gap-3 border-t border-[#1E3A30] bg-[#0A1411] py-3 px-4">
                  <button
                    type="button"
                    onClick={() => void toggleCamera()}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                      cameraOn
                        ? 'border-[#22C55E]/60 bg-[#152922] text-[#ECFDF5]'
                        : 'border-[#334E44] bg-[#0E1B16] text-[#8FB0A2]'
                    }`}
                    title={cameraOn ? 'Wyłącz kamerę' : 'Włącz kamerę'}
                  >
                    {cameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMic}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                      micOn
                        ? 'border-[#22C55E]/60 bg-[#152922] text-[#ECFDF5]'
                        : 'border-red-500/60 bg-red-950/60 text-red-200'
                    }`}
                    title={micOn ? 'Wycisz mikrofon' : 'Włącz mikrofon'}
                  >
                    {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomPanelOpen((v) => !v)}
                    className={`flex h-10 w-12 items-center justify-center rounded-full text-white shadow-[0_0_16px_rgba(34,197,94,0.35)] transition cursor-pointer ${
                      roomConnected ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-[#16A34A] hover:bg-[#22C55E]'
                    }`}
                    title="Połącz pokój WebRTC / kod zaproszenia"
                  >
                    <PhoneCall className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={endCall}
                    className="flex h-10 w-12 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-500 transition cursor-pointer"
                    title="Zakończ rozmowę"
                  >
                    <PhoneOff className="h-4 w-4" />
                  </button>
                </div>
              </section>
            )}

            {/* BOTTOM PANEL: GENERATOR MEMÓW (DIRECTLY UNDERNEATH VIDEO CHAT) */}
            <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#1E3A30] bg-[#0D1A15] p-4 sm:p-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#4ADE80] uppercase">
                      Generator Memów DilloCrocodillo
                    </h2>
                    <p className="text-xs text-[#9AB8AB]">
                      Wybierz kategorię, edytuj tekst lub wygeneruj mem AI — maska i nakładka na wideo powyżej aktualizują się na żywo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyMemeToVideo}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-bold text-white hover:bg-[#22C55E] transition cursor-pointer shadow-[0_0_16px_rgba(34,197,94,0.28)]"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Nałóż na wideo czat
                  </button>
                </div>

                <div className="grid gap-5 lg:grid-cols-12 items-start">
                  {/* 6 Categories Grid + Custom Captions + Intensity Slider */}
                  <div className="lg:col-span-6 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {MEME_CATEGORIES.map((cat) => {
                        const active = selectedCategory === cat.id;
                        const Icon =
                          cat.id === 'milosc'
                            ? Heart
                            : cat.id === 'cyberpunk'
                            ? Sparkles
                            : cat.id === 'techno'
                            ? Zap
                            : cat.id === 'losowy'
                            ? Shuffle
                            : cat.id === 'natura'
                            ? Leaf
                            : Smile;
                        const iconColor =
                          cat.id === 'milosc'
                            ? 'text-rose-400'
                            : cat.id === 'cyberpunk'
                            ? 'text-purple-300'
                            : cat.id === 'techno'
                            ? 'text-amber-300'
                            : cat.id === 'losowy'
                            ? 'text-emerald-300'
                            : cat.id === 'natura'
                            ? 'text-green-400'
                            : 'text-yellow-300';

                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleSelectCategory(cat.id)}
                            className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-semibold transition cursor-pointer ${
                              active
                                ? 'border-[#22C55E] bg-[#163428] text-white shadow-[0_0_16px_rgba(34,197,94,0.28)]'
                                : 'border-[#1E3A30] bg-[#0B1512] text-[#C5D8D0] hover:border-[#2E5747]'
                            }`}
                          >
                            <Icon className={`h-5 w-5 ${iconColor}`} />
                            <span className="truncate">{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={customTopText}
                        onChange={(e) => setCustomTopText(e.target.value)}
                        placeholder={presetCaption.top}
                        className="w-full rounded-lg border border-[#1E3A30] bg-[#0B1512] px-3 py-2 text-xs text-[#ECFDF5] placeholder-[#6F8F81] focus:border-[#22C55E] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={customBottomText}
                        onChange={(e) => setCustomBottomText(e.target.value)}
                        placeholder={presetCaption.bottom}
                        className="w-full rounded-lg border border-[#1E3A30] bg-[#0B1512] px-3 py-2 text-xs text-[#ECFDF5] placeholder-[#6F8F81] focus:border-[#22C55E] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-xs text-[#C5D8D0]">
                        <span>Intensywność ramki i napisu:</span>
                        <span className="font-mono text-[#4ADE80]">{categorySlider}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={categorySlider}
                        onChange={(e) => setCategorySlider(Number(e.target.value))}
                        className="w-full accent-[#22C55E] cursor-pointer"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleGenerateUniqueAiMeme()}
                      disabled={generatingAiMeme}
                      className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#22C55E]/50 bg-[#0B1512] px-3 py-2.5 text-xs font-semibold text-[#86EFAC] hover:bg-[#163428] disabled:opacity-50 cursor-pointer"
                    >
                      {generatingAiMeme ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {generatingAiMeme ? 'Generuję mem AI...' : 'Nowy unikatowy mem AI'}
                    </button>
                  </div>

                  {/* Live Meme Preview Card + Action Buttons */}
                  <div className="lg:col-span-6 grid gap-3 sm:grid-cols-12 items-start">
                    <div className="sm:col-span-7 overflow-hidden rounded-xl border border-[#22C55E]/40 bg-[#060E0B]">
                      <canvas
                        ref={memeCanvasRef}
                        className="block w-full aspect-square object-cover"
                      />
                    </div>

                    <div className="sm:col-span-5 flex flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={handleApplyMemeToVideo}
                        className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#22C55E]/70 bg-[#132E22] px-3 py-2.5 text-xs font-bold text-[#86EFAC] hover:bg-[#19402F] cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Aktywuj jako maskę
                      </button>

                      <button
                        type="button"
                        onClick={() => void handlePublish(false)}
                        disabled={publishing}
                        className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#16A34A] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#22C55E] shadow-[0_0_18px_rgba(34,197,94,0.28)] disabled:opacity-50 cursor-pointer"
                      >
                        {publishing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Share2 className="h-3.5 w-3.5" />
                        )}
                        Publikuj w profilu
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareExternal()}
                        className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#264639] bg-[#0B1512] px-3 py-2 text-xs font-semibold text-[#D6E5DE] hover:border-[#22C55E]/60 cursor-pointer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Udostępnij na zewnętrz
                      </button>

                      <button
                        type="button"
                        onClick={() => void handlePublish(true)}
                        disabled={publishing}
                        className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#264639] bg-[#0B1512] px-3 py-2 text-xs font-semibold text-[#D6E5DE] hover:border-[#22C55E]/60 disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Dodaj do galerii
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Limits & Upgrade Packs Row */}
              <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-[#1E3A30]">
                <div className="rounded-xl border border-[#1E3A30] bg-[#0B1512] p-3.5 space-y-1">
                  <div className="text-xs font-bold text-[#ECFDF5]">Limity Publikacji:</div>
                  <div className="text-xs text-[#A7BDB4]">
                    Wygenerowane dziś: <span className="font-bold text-[#4ADE80]">BEZ LIMITU</span>
                  </div>
                  <div className="text-xs text-[#A7BDB4]">
                    Opublikowane:{' '}
                    <span className="font-bold text-[#ECFDF5]">
                      {isAdmin
                        ? 'ADMIN (Nielimitowane)'
                        : `${publishedTodayCount}/${dailyPublishLimit} (Darmowy limit dzienny)`}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#1E3A30] bg-[#0E1E17] p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-[#86EFAC] flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" />
                    Dokup limity publikacji:
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleBuyPublishPack('plus')}
                    disabled={requestingPack !== null}
                    className="block w-full text-left text-[11px] font-medium text-[#D6E5DE] hover:text-[#4ADE80] cursor-pointer disabled:opacity-50"
                  >
                    + +10 publikacji (4,99 zł/dzień)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBuyPublishPack('pro')}
                    disabled={requestingPack !== null}
                    className="block w-full text-left text-[11px] font-medium text-[#D6E5DE] hover:text-[#4ADE80] cursor-pointer disabled:opacity-50"
                  >
                    + +50 publikacji (19,99 zł/dzień)
                  </button>
                  <div className="text-[11px] font-semibold text-[#4ADE80]">
                    ★ ADMIN: Nielimitowane
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* BOTTOM STATUS STRIPS (1:1 with attached graphic) */}
        <div className="space-y-2 px-3 sm:px-5 pb-4">
          <div
            className={`flex flex-wrap items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold ${
              isAdmin
                ? 'border-[#22C55E]/45 bg-[#0F241B] text-[#86EFAC]'
                : 'border-amber-500/45 bg-[#23180A] text-amber-200'
            }`}
          >
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              {isAdmin
                ? 'BLOKADA ZRZUTÓW EKRANU: Wyłączona (Tryb Administratora)'
                : 'BLOKADA ZRZUTÓW EKRANU (Screenshot Block Active) - Wyłączona tylko dla Admina'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 px-1 text-xs text-[#E5E7EB]">
            <Trophy className="h-4 w-4 text-[#FBBF24] shrink-0" />
            <span>
              <strong className="text-[#FDE68A]">Konkurs:</strong> Najlepsze memy trafią do limitowanej kolekcji odzieży DilloCrocodillo!
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

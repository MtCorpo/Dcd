import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  Check,
  Compass,
  ExternalLink,
  Facebook,
  Flag,
  ImagePlus,
  Lock,
  LogIn,
  MapPin,
  MessageCircle,
  Phone,
  RotateCw,
  ScrollText,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PENDING_CHAT_KEY, PENDING_PROFILE_KEY, useCall } from '../context/CallContext';
import { CommunityMiniMap } from './CommunityMiniMap';
import { DilloMemStudio } from './DilloMemStudio';
import { VideoMemView } from './VideoMemView';
import {
  CROCODILE_MEME_AVATARS,
  getOrCreateGuestCommunityIdentity,
  isLikelyRealPersonName,
  resolveCommunityAvatar,
  resolveCommunityNickname,
  rollFreshRandomPseudonym,
  rollRandomCrocMemeAvatar,
} from '../lib/communityIdentity';
import {
  COMMUNITY_COUNTRIES,
  POLISH_REGIONS,
  applyCommunityLocationPrivacy,
  computeAgeFromBirthDate,
  haversineKm,
  resolveCityFallbackCoords,
} from '../lib/communityGeo';
import { DILLO_REGULATIONS_PARTS } from '../data/regulationsContent';
import { compressImageFileToDataUrl } from '../lib/imageUpload';
import { sanitizeExternalUrl } from '../lib/socialLinks';
import type {
  CommentPolicy,
  CommunityGender,
  CommunityReportReason,
  CommunityVisibilityStatus,
  FriendshipRecord,
  PublicUserProfile,
  UserPhoto,
} from '../types';

export type SocialSubTab = 'gallery' | 'dillomem' | 'videomem' | 'friends' | 'messages' | 'edit_profile' | 'rules_report';

const COMMENT_POLICY_LABELS: Record<CommentPolicy, { label: string; desc: string }> = {
  wszyscy: {
    label: 'Wszyscy zalogowani',
    desc: 'Każdy zalogowany członek DCD może komentować Twoje zdjęcia.',
  },
  tylko_znajomi: {
    label: 'Tylko znajomi',
    desc: 'Komentarze pod zdjęciami mogą dodawać wyłącznie zaakceptowani znajomi.',
  },
  wylaczone: {
    label: 'Komentarze wyłączone',
    desc: 'Nikt poza Tobą nie może dodawać nowych komentarzy pod Twoimi zdjęciami.',
  },
};

function formatShortDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' });
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return new Date((val as { seconds: number }).seconds * 1000).toLocaleString('pl-PL', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  }
  return '';
}

function AvatarBadge({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const dims =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'md'
      ? 'w-11 h-11 text-sm'
      : size === 'lg'
      ? 'w-16 h-16 text-lg'
      : 'w-24 h-24 text-2xl';
  const letter = (name || 'D').trim().slice(0, 1).toUpperCase();

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${dims} rounded-2xl object-cover border border-[#4D422B] bg-[#15120C] shrink-0`}
      />
    );
  }
  return (
    <div
      aria-label={name}
      className={`${dims} rounded-2xl border border-[#4D422B] bg-[#1A2016] text-[#DFB85B] font-bold flex items-center justify-center shrink-0`}
    >
      {letter}
    </div>
  );
}

interface SocialProfileViewProps {
  initialTab?: SocialSubTab;
  compact?: boolean;
}

export const SocialProfileView: React.FC<SocialProfileViewProps> = ({
  initialTab = 'gallery',
  compact = false,
}) => {
  const {
    user,
    profile,
    isAdmin,
    myPublicProfile,
    publicProfiles,
    userPhotos,
    photoCommentsByPhoto,
    friendships,
    directMessages,
    notifications,
    unreadMessagesCount,
    pendingFriendRequestsCount,
    signInWithGoogle,
    setStartGateOpen,
    loadCommentsForPhoto,
    updateSocialProfile,
    updateOwnProfile,
    uploadUserPhoto,
    togglePhotoComments,
    deleteUserPhoto,
    addPhotoComment,
    deletePhotoComment,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriendship,
    deletePublicProfileAdmin,
    acceptCommunityRules,
    submitCommunityReport,
    sendDirectMessage,
    markDirectMessagesReadWith,
    deleteDirectMessage,
    clearDirectConversation,
    markNotificationRead,
    markAllNotificationsRead,
    setView,
    pushToast,
  } = useApp();

  const { isFriendOnline, startDirectCall } = useCall();
  const [activeTab, setActiveTab] = useState<SocialSubTab>(initialTab);
  const [selectedUserUid, setSelectedUserUid] = useState<string | null>(null);
  const [galleryScope, setGalleryScope] = useState<'all' | 'mine'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [miniMapExpanded, setMiniMapExpanded] = useState(true);

  // Community Directory Advanced Filters (Kraj / Region / Miasto / Wiek / Płeć)
  const [filterCountry, setFilterCountry] = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterAgeMin, setFilterAgeMin] = useState('');
  const [filterAgeMax, setFilterAgeMax] = useState('');
  const [filterGender, setFilterGender] = useState<'all' | CommunityGender>('all');

  // Community Rules Acceptance & Violation Report (§ 1–§ 5)
  const [rulesAgreeChecked, setRulesAgreeChecked] = useState(false);
  const [acceptingRules, setAcceptingRules] = useState(false);
  const [reportProfileId, setReportProfileId] = useState('');
  const [reportTargetUid, setReportTargetUid] = useState<string | undefined>(undefined);
  const [reportReason, setReportReason] = useState<CommunityReportReason | ''>('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportStatusMsg, setReportStatusMsg] = useState('');

  // Profile editor state (public Nick/Pseudonym + private Imię & Nazwisko + DOB/Gender/Geo/Visibility)
  const [editName, setEditName] = useState('');
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editCountry, setEditCountry] = useState('Polska');
  const [editRegion, setEditRegion] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editBirthDateVerified, setEditBirthDateVerified] = useState(false);
  const [editBirthAge, setEditBirthAge] = useState<number | undefined>(undefined);
  const [editDobError, setEditDobError] = useState('');
  const [editGender, setEditGender] = useState<CommunityGender | ''>('');
  const [editVisibilityStatus, setEditVisibilityStatus] =
    useState<CommunityVisibilityStatus>('online');
  const [editMapPinEnabled, setEditMapPinEnabled] = useState(false);
  const [togglingGeoPin, setTogglingGeoPin] = useState(false);
  const [editFavoriteSpecies, setEditFavoriteSpecies] = useState('');
  const [editFacebookUrl, setEditFacebookUrl] = useState('');
  const [editCommentPolicy, setEditCommentPolicy] = useState<CommentPolicy>('wszyscy');
  const [savingProfile, setSavingProfile] = useState(false);
  const [clearingChat, setClearingChat] = useState(false);
  const [confirmClearChatPartnerUid, setConfirmClearChatPartnerUid] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive Avatar Photo Editor state
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);
  const [avatarZoom, setAvatarZoom] = useState(1);
  const [avatarRotate, setAvatarRotate] = useState(0);
  const [avatarBrightness, setAvatarBrightness] = useState(100);
  const [avatarContrast, setAvatarContrast] = useState(100);
  const [avatarFrame, setAvatarFrame] = useState<'none' | 'gold' | 'emerald' | 'circle'>('gold');
  const avatarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Admin 2-click confirmation state for profile removal
  const [confirmDeleteProfileUid, setConfirmDeleteProfileUid] = useState<string | null>(null);

  // Guest identity state (only crocodile meme avatar shown to guests, zero names/surnames)
  const [guestIdentity, setGuestIdentity] = useState(() => getOrCreateGuestCommunityIdentity());

  const rerollGuestAvatarOnly = () => {
    const next = {
      ...guestIdentity,
      avatarUrl: rollRandomCrocMemeAvatar(guestIdentity.avatarUrl),
    };
    setGuestIdentity(next);
    try {
      sessionStorage.setItem('dcd_guest_croc_identity_v1', JSON.stringify(next));
    } catch {
      // Ignore storage issues
    }
  };

  const hasAcceptedCommunityRules = useMemo(() => {
    if (!user?.uid) return false;
    if (profile?.communityRulesAccepted) return true;
    try {
      return Boolean(localStorage.getItem(`dcd_community_rules_v1_${user.uid}`));
    } catch {
      return false;
    }
  }, [user?.uid, profile?.communityRulesAccepted]);

  const openReportForProfile = (nickOrLabel: string, targetUid?: string) => {
    setReportProfileId(nickOrLabel.startsWith('@') ? nickOrLabel : `@${nickOrLabel}`);
    setReportTargetUid(targetUid);
    setReportStatusMsg('');
    setActiveTab('rules_report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAcceptRulesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rulesAgreeChecked) {
      pushToast('Wymagana akceptacja', 'Zaznacz zgodę z Regulaminem Społeczności Dillo.', 'warning');
      return;
    }
    setAcceptingRules(true);
    try {
      await acceptCommunityRules();
    } finally {
      setAcceptingRules(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason) {
      pushToast('Wybierz kategorię naruszenia', 'Wskaż powód zgłoszenia przed wysłaniem.', 'warning');
      return;
    }
    setSubmittingReport(true);
    setReportStatusMsg('');
    try {
      await submitCommunityReport({
        profileIdOrLink: reportProfileId,
        targetUid: reportTargetUid,
        reason: reportReason,
        details: reportDetails,
      });
      setReportStatusMsg('Dziękujemy. Zgłoszenie zostało przyjęte do weryfikacji przez moderatora.');
      setReportProfileId('');
      setReportTargetUid(undefined);
      setReportReason('');
      setReportDetails('');
    } finally {
      setSubmittingReport(false);
    }
  };

  // Photo upload form state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [photoPreviewDataUrl, setPhotoPreviewDataUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoSpeciesTag, setPhotoSpeciesTag] = useState('');
  const [photoAllowComments, setPhotoAllowComments] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox + comments state
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Messaging state
  const [activeChatPartnerUid, setActiveChatPartnerUid] = useState<string | null>(null);

  // Honor deep-links from the top Header Friends drawer
  useEffect(() => {
    try {
      const pendingChat = sessionStorage.getItem(PENDING_CHAT_KEY);
      if (pendingChat) {
        sessionStorage.removeItem(PENDING_CHAT_KEY);
        setActiveChatPartnerUid(pendingChat);
        setSelectedUserUid(null);
        setActiveTab('messages');
        return;
      }
      const pendingProfile = sessionStorage.getItem(PENDING_PROFILE_KEY);
      if (pendingProfile) {
        sessionStorage.removeItem(PENDING_PROFILE_KEY);
        setSelectedUserUid(pendingProfile);
        setActiveTab('gallery');
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);
  const [messageDraft, setMessageDraft] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const publicProfileByUid = useMemo(() => {
    const map = new Map<string, PublicUserProfile>();
    for (const p of publicProfiles) {
      map.set(p.uid, p);
    }
    return map;
  }, [publicProfiles]);

  const getSafeMemberView = (uid: string, rawName?: string, rawAvatar?: string) => {
    const prof = publicProfileByUid.get(uid);
    const knownPriv =
      uid && user?.uid === uid ? profile?.displayName || user?.displayName || null : null;
    const displayName = resolveCommunityNickname(
      prof?.displayName || rawName,
      uid || rawName || 'dcd-croc',
      knownPriv
    );
    const avatarUrl = resolveCommunityAvatar(prof?.avatarUrl || rawAvatar, uid || displayName);
    return { displayName, avatarUrl, profile: prof };
  };

  // Hydrate profile form when myPublicProfile / user / profile loads (Nick stays pseudonym, Imię & Nazwisko stay private)
  useEffect(() => {
    if (!user?.uid) return;
    const src = myPublicProfile;
    const knownPriv = profile?.displayName || user?.displayName || null;
    if (src) {
      setEditName(resolveCommunityNickname(src.displayName, user.uid, knownPriv));
      setEditAvatar(resolveCommunityAvatar(src.avatarUrl, user.uid));
      setEditBio(src.bio);
      setEditCountry(src.country || profile?.country || 'Polska');
      setEditRegion(src.region || profile?.region || '');
      setEditCity(src.city || profile?.city || '');
      setEditBirthAge(src.age);
      setEditBirthDateVerified(Boolean(profile?.birthDateVerified || src.birthDateVerified));
      setEditGender(src.gender || profile?.gender || '');
      setEditVisibilityStatus(src.visibilityStatus || 'online');
      setEditMapPinEnabled(Boolean(src.mapPinEnabled));
      setEditFavoriteSpecies(src.favoriteSpecies || '');
      setEditFacebookUrl(src.facebookUrl || '');
      setEditCommentPolicy(src.commentPolicy);
    } else {
      setEditName(resolveCommunityNickname(undefined, user.uid, knownPriv));
      setEditAvatar(resolveCommunityAvatar(undefined, user.uid));
      setEditCountry(profile?.country || 'Polska');
      setEditRegion(profile?.region || '');
      setEditCity(profile?.city || '');
      setEditGender(profile?.gender || '');
      setEditBirthDateVerified(Boolean(profile?.birthDateVerified));
      setEditFacebookUrl('');
    }

    setEditBirthDate(profile?.birthDate || '');
    setEditPhone(profile?.phone || '');

    if (profile?.firstName || profile?.lastName) {
      setEditFirstName(profile.firstName || '');
      setEditLastName(profile.lastName || '');
    } else {
      const rawFull = (profile?.displayName || user?.displayName || '').trim();
      const parts = rawFull.split(/\s+/).filter(Boolean);
      setEditFirstName(parts[0] || '');
      setEditLastName(parts.slice(1).join(' ') || '');
    }
  }, [
    myPublicProfile,
    profile?.displayName,
    profile?.firstName,
    profile?.lastName,
    profile?.phone,
    profile?.country,
    profile?.region,
    profile?.city,
    profile?.birthDate,
    profile?.birthDateVerified,
    profile?.gender,
    user?.uid,
    user?.displayName,
  ]);

  // Friend photo notifications
  const friendPhotoNotifications = useMemo(
    () => (user ? notifications.filter((n) => n.type === 'friend_photo') : []),
    [notifications, user]
  );
  const unreadFriendPhotoCount = useMemo(
    () => friendPhotoNotifications.filter((n) => !n.read).length,
    [friendPhotoNotifications]
  );

  // Live canvas preview for Profile Photo Editor
  useEffect(() => {
    if (!avatarEditorOpen || !avatarCanvasRef.current || !editAvatar) return;
    const canvas = avatarCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const size = canvas.width;
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#0F0D09';
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      if (avatarFrame === 'circle') {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.translate(size / 2, size / 2);
      ctx.rotate((avatarRotate * Math.PI) / 180);
      const baseScale = Math.max(size / img.width, size / img.height) * avatarZoom;
      const drawW = img.width * baseScale;
      const drawH = img.height * baseScale;
      ctx.filter = `brightness(${avatarBrightness}%) contrast(${avatarContrast}%)`;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      if (avatarFrame !== 'none') {
        ctx.save();
        ctx.lineWidth = 8;
        ctx.strokeStyle = avatarFrame === 'emerald' ? '#3E8E5A' : '#DFB85B';
        if (avatarFrame === 'circle') {
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeRect(4, 4, size - 8, size - 8);
        }
        ctx.restore();
      }
    };
    img.src = editAvatar;
    return () => {
      cancelled = true;
    };
  }, [avatarEditorOpen, editAvatar, avatarZoom, avatarRotate, avatarBrightness, avatarContrast, avatarFrame]);

  const applyAvatarCanvasEdit = () => {
    const canvas = avatarCanvasRef.current;
    if (!canvas) return;
    try {
      let dataUrl = canvas.toDataURL('image/jpeg', 0.86);
      if (dataUrl.length > 150000) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      }
      setEditAvatar(dataUrl);
      setAvatarEditorOpen(false);
      pushToast('Zastosowano edycję zdjęcia', 'Kliknij „Zapisz profil”, aby zapisać nowe foto profilowe.', 'success');
    } catch {
      pushToast('Błąd edytora', 'Nie udało się zapisać edytowanego zdjęcia.', 'error');
    }
  };

  // Helper to get relationship with another UID
  const getFriendshipWith = (otherUid: string): FriendshipRecord | undefined => {
    if (!user?.uid) return undefined;
    return friendships.find(
      (f) =>
        (f.userA === user.uid && f.userB === otherUid) ||
        (f.userB === user.uid && f.userA === otherUid)
    );
  };

  // Strictly unlocks real full name ONLY for mutually accepted friends
  const getFriendRealName = (otherUid: string): string | null => {
    const rel = getFriendshipWith(otherUid);
    if (!rel || rel.status !== 'accepted') return null;
    const raw = rel.requesterId === otherUid ? rel.requesterRealName : rel.recipientRealName;
    const clean = (raw || '').trim();
    return clean || null;
  };

  const acceptedFriends = useMemo(() => {
    if (!user?.uid) return [] as PublicUserProfile[];
    const accepted = friendships.filter((f) => f.status === 'accepted');
    return accepted.map((f) => {
      const friendUid = f.userA === user.uid ? f.userB : f.userA;
      const fallbackRawName = f.requesterId === friendUid ? f.requesterName : f.recipientName;
      const safe = getSafeMemberView(friendUid, fallbackRawName);
      if (safe.profile) {
        return {
          ...safe.profile,
          displayName: safe.displayName,
          avatarUrl: safe.avatarUrl,
        };
      }
      return {
        uid: friendUid,
        displayName: safe.displayName,
        avatarUrl: safe.avatarUrl,
        bio: '',
        commentPolicy: 'wszyscy' as CommentPolicy,
      };
    });
  }, [friendships, publicProfileByUid, user?.uid]);

  const incomingRequests = useMemo(
    () =>
      user?.uid
        ? friendships.filter((f) => f.recipientId === user.uid && f.status === 'pending')
        : [],
    [friendships, user?.uid]
  );

  const outgoingRequests = useMemo(
    () =>
      user?.uid
        ? friendships.filter((f) => f.requesterId === user.uid && f.status === 'pending')
        : [],
    [friendships, user?.uid]
  );

  const selectedProfile: PublicUserProfile | null = useMemo(() => {
    if (selectedUserUid) {
      const safe = getSafeMemberView(selectedUserUid);
      if (safe.profile) {
        return {
          ...safe.profile,
          displayName: safe.displayName,
          avatarUrl: safe.avatarUrl,
        };
      }
      return {
        uid: selectedUserUid,
        displayName: safe.displayName,
        avatarUrl: safe.avatarUrl,
        bio: '',
        commentPolicy: 'wszyscy',
      };
    }
    if (!user?.uid) return null;
    const knownPriv = profile?.displayName || user?.displayName || null;
    return {
      uid: user.uid,
      displayName: resolveCommunityNickname(myPublicProfile?.displayName, user.uid, knownPriv),
      avatarUrl: resolveCommunityAvatar(myPublicProfile?.avatarUrl, user.uid),
      bio: myPublicProfile?.bio || '',
      commentPolicy: myPublicProfile?.commentPolicy || 'wszyscy',
      country: myPublicProfile?.country,
      region: myPublicProfile?.region,
      city: myPublicProfile?.city,
      age: myPublicProfile?.age,
      birthDateVerified: myPublicProfile?.birthDateVerified,
      gender: myPublicProfile?.gender,
      visibilityStatus: myPublicProfile?.visibilityStatus || 'online',
      mapPinEnabled: Boolean(myPublicProfile?.mapPinEnabled),
      approxLat: myPublicProfile?.approxLat,
      approxLng: myPublicProfile?.approxLng,
      locationBlurKm: myPublicProfile?.locationBlurKm,
      locationDelayedAt: myPublicProfile?.locationDelayedAt,
      favoriteSpecies: myPublicProfile?.favoriteSpecies,
      facebookUrl: myPublicProfile?.facebookUrl,
    };
  }, [selectedUserUid, publicProfileByUid, myPublicProfile, user?.uid, profile?.displayName, user?.displayName]);

  const displayedPhotos = useMemo(() => {
    let list = userPhotos;
    if (selectedUserUid) {
      list = list.filter((p) => p.ownerUid === selectedUserUid);
    } else if (galleryScope === 'mine' && user?.uid) {
      list = list.filter((p) => p.ownerUid === user.uid);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const safeOwner = getSafeMemberView(p.ownerUid, p.ownerName, p.ownerAvatarUrl);
        return (
          p.caption.toLowerCase().includes(q) ||
          safeOwner.displayName.toLowerCase().includes(q) ||
          (p.speciesTag || '').toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [userPhotos, selectedUserUid, galleryScope, user?.uid, searchQuery, publicProfileByUid]);

  const lightboxPhoto: UserPhoto | null = useMemo(
    () => (lightboxPhotoId ? userPhotos.find((p) => p.id === lightboxPhotoId) || null : null),
    [lightboxPhotoId, userPhotos]
  );

  useEffect(() => {
    if (lightboxPhotoId) {
      void loadCommentsForPhoto(lightboxPhotoId);
    }
  }, [lightboxPhotoId, loadCommentsForPhoto]);

  useEffect(() => {
    if (!lightboxPhotoId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhotoId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxPhotoId]);

  // Chat partner list & current thread
  const chatPartners = useMemo(() => {
    if (!user?.uid) return [] as PublicUserProfile[];
    const map = new Map<string, PublicUserProfile>();
    for (const p of acceptedFriends) map.set(p.uid, p);
    for (const m of directMessages) {
      const otherUid = m.senderId === user.uid ? m.recipientId : m.senderId;
      const otherName = m.senderId === user.uid ? m.recipientName : m.senderName;
      if (!map.has(otherUid)) {
        const safe = getSafeMemberView(otherUid, otherName);
        map.set(
          otherUid,
          safe.profile
            ? { ...safe.profile, displayName: safe.displayName, avatarUrl: safe.avatarUrl }
            : {
                uid: otherUid,
                displayName: safe.displayName,
                avatarUrl: safe.avatarUrl,
                bio: '',
                commentPolicy: 'wszyscy',
              }
        );
      }
    }
    for (const p of publicProfiles) {
      if (p.uid !== user.uid && !map.has(p.uid)) {
        const safe = getSafeMemberView(p.uid, p.displayName, p.avatarUrl);
        map.set(p.uid, {
          ...p,
          displayName: safe.displayName,
          avatarUrl: safe.avatarUrl,
        });
      }
    }
    return Array.from(map.values());
  }, [acceptedFriends, directMessages, publicProfiles, publicProfileByUid, user?.uid]);

  const selectedChatPartner = useMemo(
    () => chatPartners.find((p) => p.uid === activeChatPartnerUid) || chatPartners[0] || null,
    [chatPartners, activeChatPartnerUid]
  );

  const chatThread = useMemo(() => {
    if (!user?.uid || !selectedChatPartner) return [];
    return directMessages.filter(
      (m) =>
        (m.senderId === user.uid && m.recipientId === selectedChatPartner.uid) ||
        (m.senderId === selectedChatPartner.uid && m.recipientId === user.uid)
    );
  }, [directMessages, user?.uid, selectedChatPartner]);

  useEffect(() => {
    if (activeTab === 'messages' && selectedChatPartner && user?.uid) {
      void markDirectMessagesReadWith(selectedChatPartner.uid);
    }
  }, [activeTab, selectedChatPartner, user?.uid, markDirectMessagesReadWith]);

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 360,
        quality: 0.78,
        maxChars: 150000,
      });
      setEditAvatar(dataUrl);
      setAvatarZoom(1);
      setAvatarRotate(0);
      setAvatarBrightness(100);
      setAvatarContrast(100);
      setAvatarEditorOpen(true);
      pushToast('Wczytano zdjęcie profilowe', 'Możesz je teraz przyciąć/edytować lub zapisać profil.', 'info');
    } catch (err) {
      pushToast('Błąd obrazu', err instanceof Error ? err.message : 'Nie udało się wczytać zdjęcia.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleGalleryFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 960,
        quality: 0.8,
        maxChars: 420000,
      });
      setPhotoPreviewDataUrl(dataUrl);
    } catch (err) {
      pushToast('Błąd obrazu', err instanceof Error ? err.message : 'Nie udało się wczytać zdjęcia.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const computePrivacyLocation = async () => {
    const fallback = resolveCityFallbackCoords(editCountry, editRegion, editCity);
    let baseLat = fallback.lat;
    let baseLng = fallback.lng;

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      const geoCoords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
        let settled = false;
        const timer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(null);
          }
        }, 3800);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            }
          },
          () => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              resolve(null);
            }
          },
          { enableHighAccuracy: false, timeout: 3500, maximumAge: 600000 }
        );
      });
      if (geoCoords) {
        baseLat = geoCoords.lat;
        baseLng = geoCoords.lng;
      }
    }

    return applyCommunityLocationPrivacy(baseLat, baseLng);
  };

  const buildCurrentPublicSaveBase = () => {
    const knownPriv =
      `${editFirstName} ${editLastName}`.trim() || profile?.displayName || user?.displayName || null;
    const rawName = editName || myPublicProfile?.displayName || '';
    const nextPseudonym = isLikelyRealPersonName(rawName, knownPriv)
      ? rollFreshRandomPseudonym()
      : rawName.trim();
    const rawAvatar = editAvatar || myPublicProfile?.avatarUrl || '';
    const nextAvatar = rawAvatar.trim()
      ? resolveCommunityAvatar(rawAvatar, user?.uid || nextPseudonym)
      : rollRandomCrocMemeAvatar();

    return {
      displayName: nextPseudonym,
      avatarUrl: nextAvatar,
      bio: editBio || myPublicProfile?.bio || '',
      commentPolicy: editCommentPolicy,
      country: editCountry || myPublicProfile?.country || 'Polska',
      region: editRegion || myPublicProfile?.region || '',
      city: editCity || myPublicProfile?.city || '',
      age: editBirthAge ?? myPublicProfile?.age,
      birthDateVerified: editBirthDateVerified,
      gender: (editGender || myPublicProfile?.gender) as CommunityGender | undefined,
      favoriteSpecies: editFavoriteSpecies || myPublicProfile?.favoriteSpecies || '',
      facebookUrl: editFacebookUrl || myPublicProfile?.facebookUrl || '',
    };
  };

  const handleToggleMyPin = async (nextEnabled: boolean) => {
    if (!user?.uid) return;
    setTogglingGeoPin(true);
    try {
      const base = buildCurrentPublicSaveBase();
      const blurred = nextEnabled ? await computePrivacyLocation() : undefined;
      const nextStatus: CommunityVisibilityStatus =
        nextEnabled && editVisibilityStatus === 'hidden' ? 'online' : editVisibilityStatus;

      setEditMapPinEnabled(nextEnabled);
      setEditVisibilityStatus(nextStatus);

      await updateSocialProfile({
        ...base,
        visibilityStatus: nextStatus,
        mapPinEnabled: nextEnabled,
        ...(blurred || {}),
      });
    } finally {
      setTogglingGeoPin(false);
    }
  };

  const handleRequestBrowserGeo = async () => {
    if (!user?.uid) return;
    setTogglingGeoPin(true);
    try {
      const base = buildCurrentPublicSaveBase();
      const blurred = await computePrivacyLocation();
      const nextStatus: CommunityVisibilityStatus =
        editVisibilityStatus === 'hidden' ? 'online' : editVisibilityStatus;
      setEditMapPinEnabled(true);
      setEditVisibilityStatus(nextStatus);

      await updateSocialProfile({
        ...base,
        visibilityStatus: nextStatus,
        mapPinEnabled: true,
        ...blurred,
      });
    } finally {
      setTogglingGeoPin(false);
    }
  };

  const handleQuickVisibilityChange = async (nextStatus: CommunityVisibilityStatus) => {
    if (!user?.uid) return;
    setTogglingGeoPin(true);
    try {
      const base = buildCurrentPublicSaveBase();
      const shouldKeepPin = nextStatus === 'hidden' ? false : editMapPinEnabled;
      const needCoords =
        shouldKeepPin &&
        nextStatus === 'online' &&
        (typeof myPublicProfile?.approxLat !== 'number' ||
          typeof myPublicProfile?.approxLng !== 'number');
      const blurred = needCoords ? await computePrivacyLocation() : undefined;

      setEditVisibilityStatus(nextStatus);
      setEditMapPinEnabled(shouldKeepPin);

      await updateSocialProfile({
        ...base,
        visibilityStatus: nextStatus,
        mapPinEnabled: shouldKeepPin,
        ...(blurred || {}),
      });
    } finally {
      setTogglingGeoPin(false);
    }
  };

  const handleVerifyDob = () => {
    const check = computeAgeFromBirthDate(editBirthDate);
    if (!check.valid || !check.age) {
      setEditBirthDateVerified(false);
      setEditBirthAge(undefined);
      setEditDobError(check.error || 'Nieprawidłowa data urodzenia.');
      return;
    }
    setEditDobError('');
    setEditBirthDateVerified(true);
    setEditBirthAge(check.age);
    pushToast(
      'Zweryfikowano datę urodzenia',
      `Potwierdzono pełnoletność (${check.age} lat). Kliknij „Zapisz profil”, aby zapisać zmiany.`,
      'success'
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    let resolvedAge = editBirthAge;
    let resolvedVerified = editBirthDateVerified;

    if (editBirthDate.trim()) {
      const check = computeAgeFromBirthDate(editBirthDate);
      if (!check.valid || !check.age) {
        setEditDobError(check.error || 'Nieprawidłowa data urodzenia.');
        pushToast('Błąd weryfikacji wieku', check.error || 'Sprawdź datę urodzenia.', 'error');
        return;
      }
      setEditDobError('');
      resolvedAge = check.age;
      resolvedVerified = true;
      setEditBirthAge(check.age);
      setEditBirthDateVerified(true);
    }

    setSavingProfile(true);
    try {
      const knownPriv =
        `${editFirstName} ${editLastName}`.trim() || profile?.displayName || user?.displayName || null;
      const nextPseudonym = isLikelyRealPersonName(editName, knownPriv)
        ? rollFreshRandomPseudonym()
        : editName.trim();
      const nextAvatar = editAvatar.trim()
        ? resolveCommunityAvatar(editAvatar, user?.uid || nextPseudonym)
        : rollRandomCrocMemeAvatar();

      setEditName(nextPseudonym);
      setEditAvatar(nextAvatar);

      const finalPinEnabled = editVisibilityStatus === 'hidden' ? false : editMapPinEnabled;
      const needsBlurGeo =
        finalPinEnabled &&
        (typeof myPublicProfile?.approxLat !== 'number' ||
          typeof myPublicProfile?.approxLng !== 'number');
      const blurredCoords = needsBlurGeo ? await computePrivacyLocation() : undefined;

      await updateSocialProfile({
        displayName: nextPseudonym,
        avatarUrl: nextAvatar,
        bio: editBio,
        commentPolicy: editCommentPolicy,
        country: editCountry,
        region: editRegion,
        city: editCity,
        ...(typeof resolvedAge === 'number' ? { age: resolvedAge } : {}),
        birthDateVerified: resolvedVerified,
        ...(editGender ? { gender: editGender } : {}),
        visibilityStatus: editVisibilityStatus,
        mapPinEnabled: finalPinEnabled,
        ...(blurredCoords || {}),
        favoriteSpecies: editFavoriteSpecies,
        facebookUrl: editFacebookUrl,
      });

      await updateOwnProfile({
        firstName: editFirstName,
        lastName: editLastName,
        phone: editPhone,
        country: editCountry,
        region: editRegion,
        city: editCity,
        ...(editBirthDate.trim() ? { birthDate: editBirthDate.trim() } : {}),
        birthDateVerified: resolvedVerified,
        ...(editGender ? { gender: editGender } : {}),
        facebookUrl: editFacebookUrl,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePublishPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoPreviewDataUrl) {
      pushToast('Brak zdjęcia', 'Wybierz zdjęcie z urządzenia przed publikacją.', 'warning');
      return;
    }
    setUploadingPhoto(true);
    try {
      await uploadUserPhoto({
        imageDataUrl: photoPreviewDataUrl,
        caption: photoCaption,
        allowComments: photoAllowComments,
        speciesTag: photoSpeciesTag,
      });
      setPhotoPreviewDataUrl('');
      setPhotoCaption('');
      setPhotoSpeciesTag('');
      setPhotoAllowComments(true);
      setUploadOpen(false);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const canCurrentUserCommentOn = (photo: UserPhoto): { allowed: boolean; reason?: string } => {
    if (!user?.uid) {
      return { allowed: false, reason: 'Zaloguj się, aby komentować zdjęcia użytkowników.' };
    }
    if (!photo.allowComments) {
      return { allowed: false, reason: 'Komentarze zostały wyłączone pod tym zdjęciem.' };
    }
    if (photo.ownerUid === user.uid) {
      return { allowed: true };
    }
    const ownerProfile = publicProfiles.find((p) => p.uid === photo.ownerUid);
    const policy = ownerProfile?.commentPolicy || 'wszyscy';
    if (policy === 'wylaczone') {
      return { allowed: false, reason: 'Użytkownik wyłączył możliwość komentowania swoich zdjęć.' };
    }
    if (policy === 'tylko_znajomi') {
      const fr = getFriendshipWith(photo.ownerUid);
      if (!fr || fr.status !== 'accepted') {
        return { allowed: false, reason: 'Ten użytkownik zezwala na komentarze wyłącznie swoim znajomym.' };
      }
    }
    return { allowed: true };
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lightboxPhoto || !commentInput.trim()) return;
    setSubmittingComment(true);
    try {
      await addPhotoComment(lightboxPhoto, commentInput);
      setCommentInput('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChatPartner || !messageDraft.trim()) return;
    setSendingMsg(true);
    try {
      await sendDirectMessage(selectedChatPartner, messageDraft);
      setMessageDraft('');
    } finally {
      setSendingMsg(false);
    }
  };

  const viewerCoords = useMemo(() => {
    if (
      typeof myPublicProfile?.approxLat === 'number' &&
      typeof myPublicProfile?.approxLng === 'number'
    ) {
      return { lat: myPublicProfile.approxLat, lng: myPublicProfile.approxLng };
    }
    return resolveCityFallbackCoords(
      myPublicProfile?.country || profile?.country,
      myPublicProfile?.region || profile?.region,
      myPublicProfile?.city || profile?.city
    );
  }, [myPublicProfile, profile]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qCountry = filterCountry.trim().toLowerCase();
    const qRegion = filterRegion.trim().toLowerCase();
    const qCity = filterCity.trim().toLowerCase();
    const minAge = filterAgeMin ? Number(filterAgeMin) : null;
    const maxAge = filterAgeMax ? Number(filterAgeMax) : null;

    return publicProfiles
      .filter((p) => !(user?.uid && p.uid === user.uid))
      .filter((p) => p.visibilityStatus !== 'hidden')
      .map((p) => {
        const safe = getSafeMemberView(p.uid, p.displayName, p.avatarUrl);
        return {
          ...p,
          displayName: safe.displayName,
          avatarUrl: safe.avatarUrl,
        };
      })
      .filter((p) => {
        if (q) {
          const matchText =
            p.displayName.toLowerCase().includes(q) ||
            (p.city || '').toLowerCase().includes(q) ||
            (p.region || '').toLowerCase().includes(q) ||
            (p.country || '').toLowerCase().includes(q) ||
            (p.favoriteSpecies || '').toLowerCase().includes(q);
          if (!matchText) return false;
        }
        if (qCountry && !(p.country || 'polska').toLowerCase().includes(qCountry)) return false;
        if (qRegion && !(p.region || '').toLowerCase().includes(qRegion)) return false;
        if (qCity && !(p.city || '').toLowerCase().includes(qCity)) return false;
        if (filterGender !== 'all' && p.gender !== filterGender) return false;
        if (minAge !== null && !Number.isNaN(minAge)) {
          if (typeof p.age !== 'number' || p.age < minAge) return false;
        }
        if (maxAge !== null && !Number.isNaN(maxAge)) {
          if (typeof p.age !== 'number' || p.age > maxAge) return false;
        }
        return true;
      });
  }, [
    publicProfiles,
    publicProfileByUid,
    user?.uid,
    searchQuery,
    filterCountry,
    filterRegion,
    filterCity,
    filterAgeMin,
    filterAgeMax,
    filterGender,
  ]);

  const suggestedNearbyProfiles = useMemo(() => {
    return publicProfiles
      .filter((p) => !(user?.uid && p.uid === user.uid))
      .filter((p) => p.visibilityStatus !== 'hidden')
      .map((p) => {
        const safe = getSafeMemberView(p.uid, p.displayName, p.avatarUrl);
        const coords =
          typeof p.approxLat === 'number' && typeof p.approxLng === 'number'
            ? { lat: p.approxLat, lng: p.approxLng }
            : resolveCityFallbackCoords(p.country, p.region, p.city);
        const approxDistanceKm = Math.round(haversineKm(viewerCoords, coords));
        return {
          ...p,
          displayName: safe.displayName,
          avatarUrl: safe.avatarUrl,
          approxDistanceKm,
        };
      })
      .sort((a, b) => a.approxDistanceKm - b.approxDistanceKm)
      .slice(0, 6);
  }, [publicProfiles, publicProfileByUid, user?.uid, viewerCoords]);

  const heroAvatarSrc = selectedProfile?.avatarUrl || guestIdentity.avatarUrl;
  const heroDisplayName = selectedProfile?.displayName || 'Bagienny_Krokodyl';

  // GUEST MODE: Do NOT publish or display any community profiles or names/surnames.
  // Show only the crocodile profile photo and redirect controls to the login page.
  if (!user) {
    return (
      <section className={compact ? 'space-y-6' : 'max-w-[920px] mx-auto px-5 sm:px-8 py-12'}>
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-8 sm:p-12 text-center space-y-6">
          <div className="flex flex-col items-center gap-3">
            <img
              src={guestIdentity.avatarUrl}
              alt="Zdjęcie profilowe gościa DCD"
              className="w-28 h-28 rounded-2xl object-cover border-2 border-[#DFB85B]/70 bg-[#0B0A07] shadow-lg"
            />
            <button
              type="button"
              onClick={rerollGuestAvatarOnly}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:border-[#DFB85B] hover:text-[#DFB85B] cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Zmień zdjęcie profilowe krokodyla
            </button>
          </div>

          <div className="space-y-2 max-w-xl mx-auto">
            <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">
              Społeczność DCD dostępna po zalogowaniu
            </h1>
            <p className="text-sm text-[#B4AA8C] leading-relaxed">
              W trybie gościa profile członków nie są publikowane, a imiona, nazwiska i zdjęcia
              społeczności pozostają całkowicie ukryte. Zaloguj się na konto, aby zaakceptować
              Regulamin Społeczności Dillo i uzyskać dostęp do profili oraz galerii.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setStartGateOpen(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Przejdź do strony logowania
            </button>

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold rounded-xl border border-[#4D422B] bg-[#1E1A11] text-[#E4CA86] hover:border-[#DFB85B] transition-colors cursor-pointer"
            >
              Zaloguj się przez Google
            </button>
          </div>
        </div>
      </section>
    );
  }

  // LOGGED-IN BUT RULES NOT ACCEPTED YET: Mandatory Regulamin Społeczności Dillo Gate
  if (!hasAcceptedCommunityRules) {
    return (
      <section
        id="dillo-community-rules"
        className={compact ? 'space-y-6' : 'max-w-[920px] mx-auto px-5 sm:px-8 py-10 space-y-6'}
      >
        <div className="bg-[#15120C] border border-[#DFB85B]/45 rounded-2xl p-6 sm:p-9 space-y-6">
          <header className="border-b border-[#332C1D] pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.025em] text-[#F5EFE0]">
                Regulaminy Społeczności i Prywatności DilloCrocodillo
              </h1>
              <p className="text-xs sm:text-sm text-[#B4AA8C]">
                Zasady społeczności, anonimowości nicków, geolokalizacji 10–20 km, czatu Zero-Retention, RODO oraz ochrony MTC OS
              </p>
            </div>
            <ScrollText className="w-7 h-7 text-[#DFB85B] shrink-0" />
          </header>

          <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1 text-sm text-[#D6CAA8] leading-relaxed">
            {DILLO_REGULATIONS_PARTS.map((part) => (
              <article
                key={part.id}
                className="space-y-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 sm:p-5"
              >
                <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#DFB85B]">
                  {part.partLabel}
                </p>
                <h2 className="text-base font-bold text-[#F5EFE0]">{part.title}</h2>
                {part.clauses.map((cl) => (
                  <div key={cl.heading} className="space-y-1.5 pt-1">
                    <h3 className="text-xs sm:text-sm font-semibold text-[#E4CA86]">{cl.heading}</h3>
                    {cl.paragraphs.map((p, idx) => (
                      <p key={idx} className="text-xs text-[#C8BE9E] leading-relaxed">
                        {p}
                      </p>
                    ))}
                    {cl.bullets && (
                      <ul className="list-disc pl-5 space-y-1 text-xs text-[#D6CAA8]">
                        {cl.bullets.map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </article>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleAcceptRulesSubmit(e)}
            className="pt-4 border-t border-[#332C1D] space-y-4"
          >
            <label className="flex items-start gap-3 text-xs sm:text-sm text-[#F5EFE0] cursor-pointer">
              <input
                type="checkbox"
                checked={rulesAgreeChecked}
                onChange={(e) => setRulesAgreeChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#DFB85B] shrink-0"
              />
              <span>
                Zapoznałem(-am) się z Regulaminami DilloCrocodillo (Części I–VIII), zasadami ochrony
                danych (RODO / MTC OS), opóźnieniem i błędem lokalizacji 10–20 km, trwałym kasowaniem
                czatu oraz zakazem treści zabronionych i akceptuję ich warunki.
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={acceptingRules || !rulesAgreeChecked}
                className="px-6 py-3 text-xs sm:text-sm font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
              >
                {acceptingRules
                  ? 'Zapisywanie zgody...'
                  : 'Akceptuję Regulaminy DilloCrocodillo i wchodzę'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setView('legal');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl border border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B]/60 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Otwórz w pełnym widoku Regulaminy
              </button>
            </div>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className={compact ? 'space-y-6' : 'max-w-[1360px] mx-auto px-5 sm:px-8 py-10 space-y-8'}>
      {/* Profile Hero Header */}
      <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
          <AvatarBadge
            src={heroAvatarSrc}
            name={heroDisplayName}
            size="xl"
          />
            <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#E4CA86]">
                {selectedUserUid
                  ? 'Profil członka społeczności (pseudonim)'
                  : user
                  ? 'Twój pseudonim w społeczności DCD'
                  : 'Tryb gościa · Anonimowy pseudonim'}
              </span>
              {selectedProfile && (
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                    selectedProfile.visibilityStatus === 'busy'
                      ? 'text-amber-300'
                      : selectedProfile.visibilityStatus === 'hidden'
                      ? 'text-zinc-400'
                      : 'text-emerald-300'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      selectedProfile.visibilityStatus === 'busy'
                        ? 'bg-amber-400'
                        : selectedProfile.visibilityStatus === 'hidden'
                        ? 'bg-zinc-500'
                        : 'bg-emerald-400'
                    }`}
                  />
                  {selectedProfile.visibilityStatus === 'busy'
                    ? 'Zajęty'
                    : selectedProfile.visibilityStatus === 'hidden'
                    ? 'Ukryty profil'
                    : 'Online'}
                </span>
              )}
              {selectedProfile && (
                <span className="text-[11px] text-[#9A8F73]">
                  · Komentarze: {COMMENT_POLICY_LABELS[selectedProfile.commentPolicy].label}
                </span>
              )}
            </div>
            <h1 className="font-stencil text-2xl sm:text-3xl uppercase tracking-[0.02em] text-[#F5EFE0] truncate">
              {heroDisplayName}
            </h1>
            {selectedUserUid && getFriendRealName(selectedUserUid) && (
              <p className="text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  Zaakceptowany znajomy · Imię i nazwisko: {getFriendRealName(selectedUserUid)}
                </span>
              </p>
            )}
            <p className="text-sm text-[#B4AA8C] max-w-2xl leading-relaxed">
              {selectedProfile?.bio ||
                'W społeczności DCD obowiązują wyłącznie pseudonimy oraz memowe awatary krokodyli — imię i nazwisko zostaje odblokowane w zakładce Znajomi dopiero po obustronnej akceptacji zaproszenia.'}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#E4CA86]">
              {(selectedProfile?.country || selectedProfile?.region || selectedProfile?.city) && (
                <span>
                  Lokalizacja:{' '}
                  {[selectedProfile.city, selectedProfile.region, selectedProfile.country]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              )}
              {typeof selectedProfile?.age === 'number' && (
                <span>Wiek: {selectedProfile.age} lat</span>
              )}
              {selectedProfile?.gender && (
                <span>
                  Płeć: {selectedProfile.gender === 'kobieta' ? 'Kobieta' : 'Mężczyzna'}
                </span>
              )}
              {selectedProfile?.favoriteSpecies && (
                <span>Ulubiony gatunek: {selectedProfile.favoriteSpecies}</span>
              )}
              {user && (() => {
                const resolvedHeroFb = sanitizeExternalUrl(selectedProfile?.facebookUrl);
                if (!resolvedHeroFb) return null;
                return (
                  <a
                    href={resolvedHeroFb}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1E1A11] border border-[#4D422B] text-[#DFB85B] hover:border-[#DFB85B] font-semibold"
                  >
                    <Facebook className="w-3.5 h-3.5" />
                    Profil Facebook
                    <ExternalLink className="w-3 h-3" />
                  </a>
                );
              })()}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {selectedUserUid && (
            <button
              type="button"
              onClick={() => setSelectedUserUid(null)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] text-[#E4CA86] hover:bg-[#1B2017] cursor-pointer"
            >
              Wróć do widoku ogólnego
            </button>
          )}
          {selectedUserUid && selectedProfile && user && selectedUserUid !== user.uid && (() => {
            const heroRel = getFriendshipWith(selectedProfile.uid);
            return (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveChatPartnerUid(selectedProfile.uid);
                    setActiveTab('messages');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Wyślij wiadomość
                </button>
                {heroRel?.status === 'accepted' ? (
                  <button
                    type="button"
                    onClick={() => void removeFriendship(heroRel.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 cursor-pointer"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Usuń znajomego
                  </button>
                ) : !heroRel ? (
                  <button
                    type="button"
                    onClick={() => void sendFriendRequest(selectedProfile)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Dodaj do znajomych
                  </button>
                ) : null}
                {isAdmin && (
                  confirmDeleteProfileUid === selectedProfile.uid ? (
                    <button
                      type="button"
                      onClick={() => {
                        void deletePublicProfileAdmin(selectedProfile.uid);
                        setConfirmDeleteProfileUid(null);
                        setSelectedUserUid(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Potwierdź usunięcie profilu
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteProfileUid(selectedProfile.uid)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[#4D422B] text-[#B4AA8C] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Usuń profil (Admin)
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => openReportForProfile(selectedProfile.displayName, selectedProfile.uid)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Zgłoś profil
                </button>
              </>
            );
          })()}
          {user && !selectedUserUid && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('gallery');
                setUploadOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              Dodaj zdjęcie
            </button>
          )}
        </div>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#332C1D] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('gallery')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'gallery'
                ? 'bg-[#DFB85B] text-[#0B0A07]'
                : 'bg-[#15120C] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Galeria zdjęć ({userPhotos.length})
            {unreadFriendPhotoCount > 0 ? ` · ${unreadFriendPhotoCount} nowe` : ''}
          </button>

          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('dillomem')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'dillomem'
                  ? 'bg-[#DFB85B] text-[#0B0A07]'
                  : 'bg-[#15120C] border border-[#DFB85B]/35 text-[#E4CA86] hover:border-[#DFB85B]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generator AI (DilloMem)
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('videomem')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'videomem'
                  ? 'bg-[#1DB954] text-[#071510]'
                  : 'bg-[#0C261B] border border-[#1DB954]/45 text-[#9FF0C0] hover:border-[#1DB954]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              Video Mem
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('friends')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'friends'
                ? 'bg-[#DFB85B] text-[#0B0A07]'
                : 'bg-[#15120C] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Znajomi i społeczność
            {pendingFriendRequestsCount > 0 ? ` (${pendingFriendRequestsCount})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === 'messages'
                ? 'bg-[#DFB85B] text-[#0B0A07]'
                : 'bg-[#15120C] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Wiadomości{unreadMessagesCount > 0 ? ` (${unreadMessagesCount})` : ''}
          </button>

          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('edit_profile')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'edit_profile'
                  ? 'bg-[#DFB85B] text-[#0B0A07]'
                  : 'bg-[#15120C] border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Edytuj foto, nick, imię i nazwisko
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={() => setActiveTab('rules_report')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'rules_report'
                  ? 'bg-red-600 text-white'
                  : 'bg-[#15120C] border border-red-500/35 text-red-300 hover:border-red-400'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Regulamin i Zgłoś profil
            </button>
          )}
        </div>

        {(activeTab === 'gallery' || activeTab === 'friends') && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8C8266] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'gallery' ? 'Szukaj zdjęć lub gatunków...' : 'Szukaj pseudonimu lub miasta...'}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            />
          </div>
        )}
      </div>

      {/* QUICK VISIBILITY STATUS BAR + GEO MINI-MAP (Visible immediately on Społeczność entry) */}
      {user && (activeTab === 'gallery' || activeTab === 'friends') && !selectedUserUid && (
        <div className="space-y-4">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#E4CA86] mr-1">
                Twój status w społeczności:
              </span>
              {(
                [
                  { id: 'online', label: 'Online', dot: 'bg-emerald-400' },
                  { id: 'busy', label: 'Zajęty', dot: 'bg-amber-400' },
                  { id: 'hidden', label: 'Ukryj profil', dot: 'bg-zinc-500' },
                ] as const
              ).map((st) => {
                const active = editVisibilityStatus === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={togglingGeoPin}
                    onClick={() => void handleQuickVisibilityChange(st.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-[#211C12] border-[#DFB85B] text-[#F5EFE0]'
                        : 'bg-[#0F0D09] border-[#332C1D] text-[#B4AA8C] hover:border-[#4D422B]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMiniMapExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F0D09] border border-[#332C1D] hover:border-[#DFB85B]/60 text-xs font-semibold text-[#DFB85B] self-start md:self-auto cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{miniMapExpanded ? 'Zwiń Mini-Mapę' : 'Pokaż Mini-Mapę Online'}</span>
            </button>
          </div>

          {miniMapExpanded && (
            <CommunityMiniMap
              onlineProfiles={publicProfiles}
              viewerCoords={viewerCoords}
              currentUserUid={user.uid}
              myNickname={resolveCommunityNickname(
                myPublicProfile?.displayName,
                user.uid,
                profile?.displayName || user.displayName
              )}
              myAvatarUrl={resolveCommunityAvatar(myPublicProfile?.avatarUrl, user.uid)}
              myVisibilityStatus={editVisibilityStatus}
              myPinEnabled={editMapPinEnabled}
              myBlurKm={myPublicProfile?.locationBlurKm}
              myDelayedAt={myPublicProfile?.locationDelayedAt}
              myCityLabel={[editCity, editRegion, editCountry].filter(Boolean).join(', ')}
              onToggleMyPin={handleToggleMyPin}
              onRequestBrowserGeo={handleRequestBrowserGeo}
              togglingPin={togglingGeoPin}
              getFriendshipWith={getFriendshipWith}
              onInspectProfile={(uid) => {
                setSelectedUserUid(uid);
                setActiveTab('gallery');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSendFriendRequest={sendFriendRequest}
            />
          )}
        </div>
      )}

      {/* FRIEND PHOTO NOTIFICATIONS STRIP */}
      {user && friendPhotoNotifications.length > 0 && (
        <div className="bg-[#15120C] border border-[#DFB85B]/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#DFB85B]">
              <Bell className="w-4 h-4" />
              <span>
                Powiadomienia o nowych zdjęciach znajomych ({unreadFriendPhotoCount} nieprzeczytanych)
              </span>
            </div>
            {unreadFriendPhotoCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
              >
                Oznacz wszystkie jako przeczytane
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {friendPhotoNotifications.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                  n.read
                    ? 'bg-[#0F0D09] border-[#332C1D] opacity-75'
                    : 'bg-[#1E1A11] border-[#DFB85B]/45'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#F5EFE0] truncate">{n.title}</span>
                    {!n.read && (
                      <span className="text-[10px] font-mono text-[#DFB85B] shrink-0">NOWE</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#B4AA8C] truncate">{n.body}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {n.orderNumber && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('gallery');
                        setSelectedUserUid(null);
                        setGalleryScope('all');
                        const targetExists = userPhotos.some((p) => p.id === n.orderNumber);
                        if (targetExists) {
                          setLightboxPhotoId(n.orderNumber!);
                        } else {
                          pushToast('Zdjęcie archiwalne', 'Wybrane zdjęcie zostało usunięte przez autora.', 'info');
                        }
                        if (!n.read) void markNotificationRead(n.id);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                    >
                      Zobacz zdjęcie
                    </button>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      title="Oznacz jako przeczytane"
                      onClick={() => void markNotificationRead(n.id)}
                      className="p-1.5 rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 1: GALLERY & PHOTO COMMENTS */}
      {activeTab === 'gallery' && (
        <div className="space-y-6">
          {/* Upload Photo Drawer/Card */}
          {uploadOpen && user && (
            <form
              onSubmit={(e) => void handlePublishPhoto(e)}
              className="bg-[#15120C] border border-[#DFB85B]/40 rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#F5EFE0]">Dodaj nowe zdjęcie do swojej galerii</h2>
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="text-[#9A8F73] hover:text-[#F5EFE0] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <input
                    ref={photoFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleGalleryFileSelect(e)}
                    className="hidden"
                  />
                  {photoPreviewDataUrl ? (
                    <div className="relative rounded-xl overflow-hidden border border-[#332C1D] bg-[#0F0D09] aspect-[4/3]">
                      <img
                        src={photoPreviewDataUrl}
                        alt="Podgląd zdjęcia"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoPreviewDataUrl('')}
                        className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-[#0B0A07]/80 text-[#F5EFE0] hover:text-[#DFB85B] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => photoFileInputRef.current?.click()}
                      className="w-full aspect-[4/3] rounded-xl border-2 border-dashed border-[#4D422B] hover:border-[#DFB85B] bg-[#0F0D09] flex flex-col items-center justify-center gap-2 text-xs text-[#B4AA8C] transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-8 h-8 text-[#DFB85B]" />
                      <span className="font-semibold text-[#F5EFE0]">Wybierz zdjęcie z dysku</span>
                      <span className="text-[11px] text-[#8C8266]">JPG, PNG lub WebP · automatyczna kompresja</span>
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs text-[#B4AA8C]">Opis zdjęcia</label>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Opisz swoje ujęcie, obserwację lub wyprawę..."
                      className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] resize-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-[#B4AA8C]">Gatunek / tag (opcjonalnie)</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={photoSpeciesTag}
                      onChange={(e) => setPhotoSpeciesTag(e.target.value)}
                      placeholder="np. Krokodyl nilowy, ZOO Wrocław"
                      className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                    />
                  </div>
                  <label className="flex items-center gap-3 text-xs text-[#D6CAA8] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={photoAllowComments}
                      onChange={(e) => setPhotoAllowComments(e.target.checked)}
                      className="w-4 h-4 accent-[#DFB85B]"
                    />
                    <span>Zezwalaj na komentowanie tego zdjęcia</span>
                  </label>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setUploadOpen(false)}
                      className="px-4 py-2 text-xs font-medium rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                    >
                      Anuluj
                    </button>
                    <button
                      type="submit"
                      disabled={uploadingPhoto || !photoPreviewDataUrl}
                      className="px-5 py-2 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                    >
                      {uploadingPhoto ? 'Publikowanie...' : 'Opublikuj w galerii'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Scope switcher */}
          {user && !selectedUserUid && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setGalleryScope('all')}
                className={`px-3.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                  galleryScope === 'all'
                    ? 'bg-[#1D2318] text-[#DFB85B] border border-[#DFB85B]/40'
                    : 'text-[#B4AA8C] border border-[#332C1D]'
                }`}
              >
                Moja galeria i znajomi
              </button>
              <button
                type="button"
                onClick={() => setGalleryScope('mine')}
                className={`px-3.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                  galleryScope === 'mine'
                    ? 'bg-[#1D2318] text-[#DFB85B] border border-[#DFB85B]/40'
                    : 'text-[#B4AA8C] border border-[#332C1D]'
                }`}
              >
                Moja galeria ({userPhotos.filter((p) => p.ownerUid === user.uid).length})
              </button>
            </div>
          )}

          {/* Friends-only strict gallery lock when viewing non-friend profile */}
          {selectedUserUid &&
          user &&
          selectedUserUid !== user.uid &&
          !isAdmin &&
          getFriendshipWith(selectedUserUid)?.status !== 'accepted' ? (
            <div className="bg-[#15120C] border border-[#DFB85B]/30 rounded-2xl p-10 text-center space-y-4">
              <Lock className="w-9 h-9 text-[#DFB85B] mx-auto" />
              <div className="space-y-1.5 max-w-md mx-auto">
                <p className="text-base font-semibold text-[#F5EFE0]">
                  Galeria prywatna — tylko dla znajomych
                </p>
                <p className="text-xs text-[#B4AA8C] leading-relaxed">
                  Każdy użytkownik społeczności ma własną galerię chronioną uprawnieniami. Nie możesz przeglądać ani publikować zdjęć w cudzym profilu bez zaakceptowanej znajomości.
                </p>
              </div>
              {selectedProfile && !getFriendshipWith(selectedUserUid) && (
                <button
                  type="button"
                  onClick={() => void sendFriendRequest(selectedProfile)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Dodaj do znajomych
                </button>
              )}
              {getFriendshipWith(selectedUserUid)?.status === 'pending' && (
                <p className="text-xs text-amber-300 font-medium">
                  Zaproszenie oczekuje na akceptację.
                </p>
              )}
            </div>
          ) : displayedPhotos.length === 0 ? (
            <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-12 text-center space-y-4">
              <Camera className="w-9 h-9 text-[#8C8266] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#F5EFE0]">Brak zdjęć w tym widoku</p>
                <p className="text-xs text-[#B4AA8C]">
                  {user && (!selectedUserUid || selectedUserUid === user.uid)
                    ? 'Dodaj pierwsze zdjęcie do swojej galerii lub wygeneruj grafikę w DilloMem AI.'
                    : 'Ten znajomy nie opublikował jeszcze zdjęć w swojej galerii.'}
                </p>
              </div>
              {user && (!selectedUserUid || selectedUserUid === user.uid) && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="px-5 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    Dodaj pierwsze zdjęcie
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dillomem')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[#DFB85B]/45 text-[#DFB85B] hover:bg-[#DFB85B]/10 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Otwórz DilloMem AI
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedPhotos.map((photo) => {
                const cachedComments = photoCommentsByPhoto[photo.id];
                const safeOwner = getSafeMemberView(
                  photo.ownerUid,
                  photo.ownerName,
                  photo.ownerAvatarUrl
                );
                return (
                  <article
                    key={photo.id}
                    className="bg-[#15120C] border border-[#332C1D] hover:border-[#4D422B] rounded-2xl overflow-hidden flex flex-col transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxPhotoId(photo.id)}
                      className="relative aspect-[4/3] w-full bg-[#0B0A07] overflow-hidden group cursor-pointer text-left"
                    >
                      <img
                        src={photo.imageDataUrl}
                        alt={photo.caption || `Zdjęcie użytkownika ${safeOwner.displayName}`}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      {!photo.allowComments && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#0B0A07]/85 text-[11px] text-[#E4CA86] inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Komentarze wył.
                        </span>
                      )}
                    </button>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedUserUid(photo.ownerUid)}
                            className="inline-flex items-center gap-2 min-w-0 hover:text-[#DFB85B] transition-colors cursor-pointer"
                          >
                            <AvatarBadge src={safeOwner.avatarUrl} name={safeOwner.displayName} size="sm" />
                            <span className="text-xs font-semibold text-[#F5EFE0] truncate">
                              {safeOwner.displayName}
                            </span>
                          </button>
                          {photo.speciesTag && (
                            <span className="text-[11px] text-[#E4CA86] truncate max-w-[130px]">
                              {photo.speciesTag}
                            </span>
                          )}
                        </div>
                        {photo.caption && (
                          <p className="text-xs text-[#D6CAA8] leading-relaxed line-clamp-2">{photo.caption}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#332C1D] text-xs">
                        <button
                          type="button"
                          onClick={() => setLightboxPhotoId(photo.id)}
                          className="inline-flex items-center gap-1.5 text-[#DFB85B] hover:underline font-medium cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>
                            {cachedComments
                              ? `Komentarze (${cachedComments.length})`
                              : 'Otwórz i komentuj'}
                          </span>
                        </button>
                        {user?.uid === photo.ownerUid && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              title={photo.allowComments ? 'Wyłącz komentarze' : 'Włącz komentarze'}
                              onClick={() => void togglePhotoComments(photo, !photo.allowComments)}
                              className="p-1.5 rounded-md text-[#B4AA8C] hover:text-[#DFB85B] cursor-pointer"
                            >
                              {photo.allowComments ? (
                                <Unlock className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="Usuń zdjęcie"
                              onClick={() => void deleteUserPhoto(photo.id)}
                              className="p-1.5 rounded-md text-[#B4AA8C] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 1B: DILLOMEM COMMUNITY AI MEME / GRAPHIC / JPG GENERATOR */}
      {activeTab === 'dillomem' && user && (
        <DilloMemStudio
          mode="community"
          onPublishedToGallery={() => {
            setSelectedUserUid(null);
            setGalleryScope('mine');
            setActiveTab('gallery');
          }}
        />
      )}

      {/* TAB 1C: VIDEO MEM — WEBRTC CALLS + AR CROCODILE MASKS + MEME GENERATOR */}
      {activeTab === 'videomem' && user && (
        <VideoMemView
          compact
          onNavigateGallery={() => {
            setSelectedUserUid(null);
            setGalleryScope('mine');
            setActiveTab('gallery');
          }}
        />
      )}

      {/* TAB 2: FRIENDS & COMMUNITY DIRECTORY */}
      {activeTab === 'friends' && (
        <div className="space-y-8">
          {/* Incoming Friend Requests */}
          {user && incomingRequests.length > 0 && (
            <div className="bg-[#15120C] border border-[#DFB85B]/40 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#DFB85B] uppercase tracking-wider">
                Oczekujące zaproszenia do znajomych ({incomingRequests.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {incomingRequests.map((req) => {
                  const senderSafe = getSafeMemberView(req.requesterId, req.requesterName);
                  return (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarBadge src={senderSafe.avatarUrl} name={senderSafe.displayName} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F5EFE0] truncate">{senderSafe.displayName}</p>
                          <p className="text-[11px] text-[#9A8F73]">Chce zostać Twoim znajomym</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void acceptFriendRequest(req)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Akceptuj
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFriendship(req.id)}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-red-400 cursor-pointer"
                        >
                          Odrzuć
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Accepted Friends */}
          {user && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-[#F5EFE0]">
                Moi znajomi ({acceptedFriends.length})
              </h2>
              {acceptedFriends.length === 0 ? (
                <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-6 text-xs text-[#B4AA8C]">
                  Nie masz jeszcze dodanych znajomych. Wyślij zaproszenie wybranej osobie z katalogu społeczności poniżej.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {acceptedFriends.map((friend) => {
                    const rel = getFriendshipWith(friend.uid);
                    const realName = getFriendRealName(friend.uid);
                    const isOnline = isFriendOnline(friend.uid);
                    return (
                      <div
                        key={friend.uid}
                        className={`bg-[#15120C] border rounded-xl p-4 flex flex-col justify-between gap-4 ${
                          isOnline ? 'border-emerald-500/45' : 'border-[#332C1D]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            <AvatarBadge src={friend.avatarUrl} name={friend.displayName} size="md" />
                            <span
                              aria-label={isOnline ? 'Aktywny teraz' : 'Offline'}
                              className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-[#15120C] ${
                                isOnline ? 'bg-[#22C55E]' : 'bg-[#64748B]'
                              }`}
                            />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUserUid(friend.uid);
                                setActiveTab('gallery');
                              }}
                              className="text-sm font-semibold text-[#F5EFE0] hover:text-[#DFB85B] truncate block cursor-pointer"
                            >
                              {friend.displayName}
                            </button>
                            <p className={`text-[11px] font-medium ${isOnline ? 'text-emerald-400' : 'text-[#8C8266]'}`}>
                              {isOnline ? 'Aktywny teraz' : 'Offline'}
                            </p>
                            <p className="text-xs font-medium text-emerald-300 truncate">
                              {realName || 'Imię i nazwisko odblokowane'}
                            </p>
                            <p className="text-[11px] text-[#9A8F73] truncate">
                              {[friend.city, friend.region, friend.country].filter(Boolean).join(', ') ||
                                friend.favoriteSpecies ||
                                'Znajomy DCD'}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#332C1D]">
                          <button
                            type="button"
                            onClick={() => void startDirectCall(friend, 'video')}
                            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                              isOnline
                                ? 'bg-[#16A34A] text-white hover:bg-[#22C55E]'
                                : 'border border-[#332C1D] bg-[#1C1810] text-[#9A8F73] hover:text-[#F5EFE0]'
                            }`}
                          >
                            <Video className="w-3.5 h-3.5" />
                            Wideo
                          </button>
                          <button
                            type="button"
                            onClick={() => void startDirectCall(friend, 'audio')}
                            title="Połączenie głosowe"
                            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                              isOnline
                                ? 'border-emerald-500/45 bg-[#12261C] text-emerald-300 hover:bg-[#193828]'
                                : 'border-[#332C1D] bg-[#1C1810] text-[#9A8F73] hover:text-[#F5EFE0]'
                            }`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Głos
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveChatPartnerUid(friend.uid);
                              setActiveTab('messages');
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Wiadomość
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserUid(friend.uid);
                              setActiveTab('gallery');
                            }}
                            className="px-3 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B] cursor-pointer"
                          >
                            Zdjęcia
                          </button>
                          {rel && (
                            <button
                              type="button"
                              title="Usuń profil ze znajomych"
                              onClick={() => void removeFriendship(rel.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              Usuń znajomego
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Outgoing Pending */}
          {user && outgoingRequests.length > 0 && (
            <div className="text-xs text-[#B4AA8C] flex flex-wrap items-center gap-2">
              <span>Wysłane zaproszenia:</span>
              {outgoingRequests.map((req) => {
                const recipientSafe = getSafeMemberView(req.recipientId, req.recipientName);
                return (
                  <span
                    key={req.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#15120C] border border-[#332C1D]"
                  >
                    <span>{recipientSafe.displayName}</span>
                    <button
                      type="button"
                      onClick={() => void removeFriendship(req.id)}
                      className="text-[#8C8266] hover:text-red-400 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Suggested Nearby Profiles (Geolokalizacja przybliżona) */}
          {suggestedNearbyProfiles.length > 0 && (
            <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#DFB85B]" />
                  <h2 className="text-sm sm:text-base font-bold text-[#F5EFE0]">
                    Proponowane profile w pobliżu (Geolokalizacja przybliżona ±10–20 km)
                  </h2>
                </div>
                <span className="text-[11px] text-[#9A8F73]">
                  Tylko losowe pseudonimy · profile ukryte są wykluczone
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {suggestedNearbyProfiles.map((near) => {
                  const rel = getFriendshipWith(near.uid);
                  return (
                    <div
                      key={near.uid}
                      className="bg-[#0F0D09] border border-[#2C2518] rounded-xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarBadge src={near.avatarUrl} name={near.displayName} size="md" />
                        <div className="min-w-0 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserUid(near.uid);
                              setActiveTab('gallery');
                            }}
                            className="text-xs font-bold text-[#F5EFE0] hover:text-[#DFB85B] truncate block text-left cursor-pointer"
                          >
                            {near.displayName}
                          </button>
                          <p className="text-[11px] text-[#DFB85B]">
                            ~{near.approxDistanceKm} km
                            {near.city ? ` · ${near.city}` : ''}
                            {typeof near.age === 'number' ? ` · ${near.age} lat` : ''}
                          </p>
                          <p className="text-[10px] text-[#9A8F73]">
                            {near.visibilityStatus === 'busy' ? 'Zajęty' : 'Online'}
                            {near.gender
                              ? ` · ${near.gender === 'kobieta' ? 'Kobieta' : 'Mężczyzna'}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">
                        {!rel ? (
                          <button
                            type="button"
                            onClick={() => void sendFriendRequest(near)}
                            title="Dodaj do znajomych"
                            className="p-2 rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                          </button>
                        ) : rel.status === 'accepted' ? (
                          <span className="p-2 rounded-lg bg-[#1A2116] text-emerald-300 inline-flex">
                            <UserCheck className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#E4CA86] px-2">Wysłano</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Community Search Filters (Kraj / Region / Miasto / Wiek / Płeć) */}
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#DFB85B]" />
                <h2 className="text-sm sm:text-base font-bold text-[#F5EFE0]">
                  Wyszukiwarka znajomych i profili społeczności
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterCountry('');
                  setFilterRegion('');
                  setFilterCity('');
                  setFilterAgeMin('');
                  setFilterAgeMax('');
                  setFilterGender('all');
                }}
                className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
              >
                Wyczyść filtry
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Kraj</label>
                <select
                  value={filterCountry}
                  onChange={(e) => setFilterCountry(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  <option value="">Wszystkie kraje</option>
                  {COMMUNITY_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Region / Woj.</label>
                <input
                  type="text"
                  list="dcd-regions-filter"
                  value={filterRegion}
                  onChange={(e) => setFilterRegion(e.target.value)}
                  placeholder="np. Dolnośląskie"
                  className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
                <datalist id="dcd-regions-filter">
                  {POLISH_REGIONS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Miasto</label>
                <input
                  type="text"
                  value={filterCity}
                  onChange={(e) => setFilterCity(e.target.value)}
                  placeholder="np. Wrocław"
                  className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Wiek od</label>
                <input
                  type="number"
                  min={18}
                  max={110}
                  value={filterAgeMin}
                  onChange={(e) => setFilterAgeMin(e.target.value)}
                  placeholder="18"
                  className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Wiek do</label>
                <input
                  type="number"
                  min={18}
                  max={110}
                  value={filterAgeMax}
                  onChange={(e) => setFilterAgeMax(e.target.value)}
                  placeholder="99"
                  className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#B4AA8C]">Płeć</label>
                <select
                  value={filterGender}
                  onChange={(e) => setFilterGender(e.target.value as 'all' | CommunityGender)}
                  className="w-full px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                >
                  <option value="all">Wszyscy</option>
                  <option value="mezczyzna">Mężczyzna</option>
                  <option value="kobieta">Kobieta</option>
                </select>
              </div>
            </div>
          </div>

          {/* All Community Members Directory */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#F5EFE0]">
              Członkowie społeczności DCD ({filteredDirectory.length})
            </h2>
            {filteredDirectory.length === 0 ? (
              <div className="bg-[#15120C] border border-[#332C1D] rounded-xl p-8 text-center text-xs text-[#B4AA8C]">
                Brak innych publicznych profili spełniających kryteria wyszukiwania.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredDirectory.map((member) => {
                  const rel = getFriendshipWith(member.uid);
                  const photoCount = userPhotos.filter((ph) => ph.ownerUid === member.uid).length;
                  return (
                    <article
                      key={member.uid}
                      className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start gap-3.5">
                          <AvatarBadge src={member.avatarUrl} name={member.displayName} size="lg" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUserUid(member.uid);
                                  setActiveTab('gallery');
                                }}
                                className="text-base font-semibold text-[#F5EFE0] hover:text-[#DFB85B] truncate block text-left cursor-pointer"
                              >
                                {member.displayName}
                              </button>
                              <span
                                title={member.visibilityStatus === 'busy' ? 'Zajęty' : 'Online'}
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  member.visibilityStatus === 'busy'
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-400'
                                }`}
                              />
                            </div>
                            <p className="text-[11px] text-[#E4CA86]">
                              {photoCount} {photoCount === 1 ? 'zdjęcie' : 'zdjęć'} · Komentarze:{' '}
                              {COMMENT_POLICY_LABELS[member.commentPolicy].label}
                            </p>
                            <p className="text-[11px] text-[#9A8F73]">
                              {[
                                [member.city, member.region, member.country].filter(Boolean).join(', '),
                                typeof member.age === 'number' ? `${member.age} lat` : '',
                                member.gender === 'kobieta'
                                  ? 'Kobieta'
                                  : member.gender === 'mezczyzna'
                                  ? 'Mężczyzna'
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>
                        {member.bio && (
                          <p className="text-xs text-[#B4AA8C] leading-relaxed line-clamp-2">{member.bio}</p>
                        )}
                        {user && sanitizeExternalUrl(member.facebookUrl) && (
                          <a
                            href={sanitizeExternalUrl(member.facebookUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[11px] text-[#DFB85B] hover:underline"
                          >
                            <Facebook className="w-3.5 h-3.5" />
                            Profil Facebook
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#332C1D]">
                        {!user ? (
                          <button
                            type="button"
                            onClick={() => void signInWithGoogle()}
                            className="flex-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] text-[#DFB85B] hover:bg-[#1A2016] cursor-pointer"
                          >
                            Zaloguj się, aby dodać
                          </button>
                        ) : rel?.status === 'accepted' ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1A2116] text-[#DFB85B]">
                              <UserCheck className="w-3.5 h-3.5" />
                              Znajomy
                            </span>
                            <button
                              type="button"
                              onClick={() => void removeFriendship(rel.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              Usuń znajomego
                            </button>
                          </>
                        ) : rel?.status === 'pending' && rel.requesterId === user.uid ? (
                          <button
                            type="button"
                            onClick={() => void removeFriendship(rel.id)}
                            className="px-3 py-1.5 text-xs rounded-lg border border-[#4D422B] text-[#E4CA86] hover:text-red-400 cursor-pointer"
                          >
                            Zaproszenie wysłane (Anuluj)
                          </button>
                        ) : rel?.status === 'pending' && rel.recipientId === user.uid ? (
                          <button
                            type="button"
                            onClick={() => void acceptFriendRequest(rel)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Akceptuj zaproszenie
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void sendFriendRequest(member)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Dodaj do znajomych
                          </button>
                        )}

                        {user && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveChatPartnerUid(member.uid);
                              setActiveTab('messages');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B] cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Wiadomość
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserUid(member.uid);
                            setActiveTab('gallery');
                          }}
                          className="px-3 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#D6CAA8] hover:text-[#F5EFE0] cursor-pointer"
                        >
                          Galeria
                        </button>

                        <button
                          type="button"
                          onClick={() => openReportForProfile(member.displayName, member.uid)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-red-500/35 text-red-300 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Flag className="w-3 h-3" />
                          Zgłoś
                        </button>

                        {isAdmin && (
                          confirmDeleteProfileUid === member.uid ? (
                            <button
                              type="button"
                              onClick={() => {
                                void deletePublicProfileAdmin(member.uid);
                                setConfirmDeleteProfileUid(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Potwierdź usunięcie
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProfileUid(member.uid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#9A8F73] hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Usuń profil
                            </button>
                          )
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DIRECT MESSAGES */}
      {activeTab === 'messages' && (
        <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
          {!user ? (
            <div className="lg:col-span-12 p-12 flex flex-col items-center justify-center text-center space-y-4">
              <MessageCircle className="w-10 h-10 text-[#DFB85B]" />
              <h2 className="text-lg font-semibold text-[#F5EFE0]">Prywatne wiadomości DCD</h2>
              <p className="text-xs text-[#B4AA8C] max-w-md">
                Zaloguj się przez Google, aby wysyłać prywatne wiadomości do znajomych i członków społeczności.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-5 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
              >
                Zaloguj się przez Google
              </button>
            </div>
          ) : (
            <>
              <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#332C1D] divide-y divide-[#332C1D] max-h-[520px] overflow-y-auto">
                <div className="p-4 text-xs font-semibold text-[#E4CA86] uppercase tracking-wider">
                  Rozmowy ({chatPartners.length})
                </div>
                {chatPartners.length === 0 ? (
                  <p className="p-6 text-xs text-[#9A8F73]">
                    Brak innych użytkowników do rozpoczęcia rozmowy.
                  </p>
                ) : (
                  chatPartners.map((partner) => {
                    const isSelected = selectedChatPartner?.uid === partner.uid;
                    const unread = directMessages.filter(
                      (m) => m.senderId === partner.uid && m.recipientId === user.uid && !m.read
                    ).length;
                    return (
                      <button
                        key={partner.uid}
                        type="button"
                        onClick={() => {
                          setActiveChatPartnerUid(partner.uid);
                          void markDirectMessagesReadWith(partner.uid);
                        }}
                        className={`w-full p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#1A2016]' : 'hover:bg-[#161B13]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarBadge src={partner.avatarUrl} name={partner.displayName} size="md" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F5EFE0] truncate">
                              {partner.displayName}
                            </p>
                            <p className="text-[11px] text-[#9A8F73] truncate">
                              {partner.city || 'Użytkownik DCD'}
                            </p>
                          </div>
                        </div>
                        {unread > 0 && (
                          <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#DFB85B] text-[#0B0A07]">
                            {unread}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </aside>

              <div className="lg:col-span-8 flex flex-col justify-between">
                {selectedChatPartner ? (
                  <>
                    <div className="p-4 border-b border-[#332C1D] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarBadge
                          src={selectedChatPartner.avatarUrl}
                          name={selectedChatPartner.displayName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F5EFE0] truncate">
                            {selectedChatPartner.displayName}
                            {getFriendRealName(selectedChatPartner.uid)
                              ? ` · ${getFriendRealName(selectedChatPartner.uid)}`
                              : ''}
                          </p>
                          <p className="text-[11px] text-[#9A8F73]">
                            Czat bezpośredni DCD · Architektura Zero-Retention (kasowanie trwałe)
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {chatThread.length > 0 && (
                          confirmClearChatPartnerUid === selectedChatPartner.uid ? (
                            <button
                              type="button"
                              disabled={clearingChat}
                              onClick={async () => {
                                setClearingChat(true);
                                try {
                                  await clearDirectConversation(selectedChatPartner.uid);
                                  setConfirmClearChatPartnerUid(null);
                                } finally {
                                  setClearingChat(false);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-red-600 text-white hover:bg-red-500 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              {clearingChat ? 'Kasowanie...' : 'Potwierdź trwałe usunięcie'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmClearChatPartnerUid(selectedChatPartner.uid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Usuń całą historię czatu
                            </button>
                          )
                        )}
                        {(() => {
                          const chatRel = getFriendshipWith(selectedChatPartner.uid);
                          if (chatRel?.status !== 'accepted') return null;
                          return (
                            <button
                              type="button"
                              onClick={() => void removeFriendship(chatRel.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              <UserMinus className="w-3 h-3" />
                              Usuń znajomego
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserUid(selectedChatPartner.uid);
                            setActiveTab('gallery');
                          }}
                          className="text-xs text-[#DFB85B] hover:underline cursor-pointer"
                        >
                          Zobacz galerię
                        </button>
                      </div>
                    </div>

                    <div className="px-4 py-2 bg-[#120F0A] border-b border-[#2C2518] text-[11px] text-[#B4AA8C] flex items-center gap-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#DFB85B] shrink-0" />
                      <span>
                        Usunięcie wiadomości lub historii czatu trwale kasuje dane z serwerów (bez kopii zapasowych — Część III Regulaminu).
                      </span>
                    </div>

                    <div className="flex-1 p-5 space-y-3 max-h-[360px] overflow-y-auto bg-[#0F0D09]">
                      {chatThread.length === 0 ? (
                        <p className="text-xs text-[#8C8266] text-center py-12">
                          Rozpocznij rozmowę z {selectedChatPartner.displayName}.
                        </p>
                      ) : (
                        chatThread.map((msg) => {
                          const isMine = msg.senderId === user.uid;
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col group ${isMine ? 'items-end' : 'items-start'}`}
                            >
                              <div className="flex items-center gap-1.5 max-w-[85%]">
                                {isMine && (
                                  <button
                                    type="button"
                                    title="Usuń wiadomość trwale"
                                    aria-label="Usuń wiadomość trwale"
                                    onClick={() => void deleteDirectMessage(msg.id)}
                                    className="opacity-60 group-hover:opacity-100 p-1 rounded text-[#9A8F73] hover:text-red-400 transition-opacity cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                                <div
                                  className={`rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                                    isMine
                                      ? 'bg-[#DFB85B]/15 border border-[#DFB85B]/40 text-[#F5EFE0]'
                                      : 'bg-[#1E1A11] border border-[#332C1D] text-[#D6CAA8]'
                                  }`}
                                >
                                  {msg.text}
                                </div>
                                {!isMine && (
                                  <button
                                    type="button"
                                    title="Usuń wiadomość trwale"
                                    aria-label="Usuń wiadomość trwale"
                                    onClick={() => void deleteDirectMessage(msg.id)}
                                    className="opacity-60 group-hover:opacity-100 p-1 rounded text-[#9A8F73] hover:text-red-400 transition-opacity cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <span className="text-[10px] text-[#8C8266] mt-1 px-1">
                                {formatShortDate(msg.createdAt)}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form
                      onSubmit={(e) => void handleSendMessage(e)}
                      className="p-4 border-t border-[#332C1D] flex items-center gap-3"
                    >
                      <input
                        type="text"
                        maxLength={1000}
                        value={messageDraft}
                        onChange={(e) => setMessageDraft(e.target.value)}
                        placeholder={`Napisz wiadomość do ${selectedChatPartner.displayName}...`}
                        className="flex-1 px-3.5 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-xl text-[#F5EFE0]"
                      />
                      <button
                        type="submit"
                        disabled={sendingMsg || !messageDraft.trim()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Wyślij</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="p-12 text-center text-xs text-[#9A8F73]">
                    Wybierz użytkownika z listy po lewej stronie, aby otworzyć czat.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: PROFILE AVATAR & COMMENT OPTIONS */}
      {activeTab === 'edit_profile' && user && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-6 max-w-3xl"
        >
          <h2 className="text-xl font-semibold text-[#F5EFE0]">
            Edycja zdjęcia profilowego, nicku, imienia i nazwiska
          </h2>

          {/* Avatar Picker + Interactive Photo Editor + Crocodile Meme Gallery */}
          <div className="space-y-4 p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D]">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <AvatarBadge src={editAvatar} name={editName || 'Krokodyl_DCD'} size="xl" />
              <div className="space-y-3 flex-1">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#F5EFE0]">
                    Zdjęcie profilowe (memowe krokodyle lub własne)
                  </p>
                  <p className="text-xs text-[#B4AA8C]">
                    W społeczności nie wyświetlamy prawdziwego zdjęcia z konta Google ani imienia i nazwiska.
                    Wybierz memowego krokodyla, wgraj własną grafikę i dostosuj ją w edytorze foto.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleAvatarFileSelect(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setEditAvatar(rollRandomCrocMemeAvatar(editAvatar))}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Losuj memowego krokodyla
                  </button>
                  <button
                    type="button"
                    onClick={() => avatarFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Wgraj własne z pliku
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarEditorOpen((v) => !v)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      avatarEditorOpen
                        ? 'border-[#DFB85B] bg-[#211C12] text-[#DFB85B]'
                        : 'border-[#4D422B] text-[#D6CAA8] hover:border-[#DFB85B]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {avatarEditorOpen ? 'Ukryj edytor foto' : 'Edytuj foto profilowe'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditAvatar(rollRandomCrocMemeAvatar());
                      setAvatarZoom(1);
                      setAvatarRotate(0);
                      setAvatarBrightness(100);
                      setAvatarContrast(100);
                      setAvatarEditorOpen(false);
                      pushToast('Zresetowano foto profilowe', 'Przywrócono losowego memowego krokodyla.', 'info');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[#332C1D] text-[#9A8F73] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Resetuj foto
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Canvas Profile Photo Editor */}
            {avatarEditorOpen && (
              <div className="p-4 rounded-xl bg-[#15120C] border border-[#DFB85B]/40 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-4 flex flex-col items-center gap-2">
                  <canvas
                    ref={avatarCanvasRef}
                    width={240}
                    height={240}
                    className="w-44 h-44 rounded-2xl border border-[#4D422B] bg-[#0B0A07]"
                  />
                  <span className="text-[11px] text-[#9A8F73]">Podgląd na żywo (240×240 px)</span>
                </div>

                <div className="md:col-span-8 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1 block">
                      <span className="flex justify-between text-[#B4AA8C]">
                        <span>Powiększenie (Zoom)</span>
                        <span className="text-[#DFB85B] font-mono">{avatarZoom.toFixed(2)}×</span>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={2.2}
                        step={0.05}
                        value={avatarZoom}
                        onChange={(e) => setAvatarZoom(Number(e.target.value))}
                        className="w-full accent-[#DFB85B]"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="flex justify-between text-[#B4AA8C]">
                        <span>Obrót</span>
                        <span className="text-[#DFB85B] font-mono">{avatarRotate}°</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={5}
                          value={avatarRotate}
                          onChange={(e) => setAvatarRotate(Number(e.target.value))}
                          className="flex-1 accent-[#DFB85B]"
                        />
                        <button
                          type="button"
                          title="Obróć o 90°"
                          onClick={() => setAvatarRotate((r) => (r + 90 > 180 ? r - 270 : r + 90))}
                          className="p-1.5 rounded-lg border border-[#4D422B] text-[#E4CA86] hover:border-[#DFB85B] cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </label>

                    <label className="space-y-1 block">
                      <span className="flex justify-between text-[#B4AA8C]">
                        <span>Jasność</span>
                        <span className="text-[#DFB85B] font-mono">{avatarBrightness}%</span>
                      </span>
                      <input
                        type="range"
                        min={60}
                        max={150}
                        step={5}
                        value={avatarBrightness}
                        onChange={(e) => setAvatarBrightness(Number(e.target.value))}
                        className="w-full accent-[#DFB85B]"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="flex justify-between text-[#B4AA8C]">
                        <span>Kontrast</span>
                        <span className="text-[#DFB85B] font-mono">{avatarContrast}%</span>
                      </span>
                      <input
                        type="range"
                        min={60}
                        max={160}
                        step={5}
                        value={avatarContrast}
                        onChange={(e) => setAvatarContrast(Number(e.target.value))}
                        className="w-full accent-[#DFB85B]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-[#9A8F73] mr-1">Ramka:</span>
                      {(
                        [
                          { id: 'gold', label: 'Złota DCD' },
                          { id: 'emerald', label: 'Krokodyl' },
                          { id: 'circle', label: 'Okrągła' },
                          { id: 'none', label: 'Brak' },
                        ] as const
                      ).map((fr) => (
                        <button
                          key={fr.id}
                          type="button"
                          onClick={() => setAvatarFrame(fr.id)}
                          className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                            avatarFrame === fr.id
                              ? 'border-[#DFB85B] bg-[#211C12] text-[#DFB85B]'
                              : 'border-[#332C1D] text-[#B4AA8C]'
                          }`}
                        >
                          {fr.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarZoom(1);
                          setAvatarRotate(0);
                          setAvatarBrightness(100);
                          setAvatarContrast(100);
                          setAvatarFrame('gold');
                        }}
                        className="px-3 py-1.5 text-xs rounded-lg border border-[#332C1D] text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                      >
                        Resetuj suwaki
                      </button>
                      <button
                        type="button"
                        onClick={applyAvatarCanvasEdit}
                        className="px-4 py-1.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] cursor-pointer"
                      >
                        Zastosuj edycję foto
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#262015]">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#E4CA86]">
                Gotowe awatary memowych krokodyli
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {CROCODILE_MEME_AVATARS.map((opt) => {
                  const active = editAvatar === opt.url;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditAvatar(opt.url)}
                      title={opt.label}
                      className={`group rounded-xl p-1.5 border text-center transition-all cursor-pointer ${
                        active
                          ? 'border-[#DFB85B] bg-[#211C12]'
                          : 'border-[#332C1D] bg-[#15120C] hover:border-[#4D422B]'
                      }`}
                    >
                      <img
                        src={opt.url}
                        alt={opt.label}
                        className="w-full aspect-square object-cover rounded-lg mb-1"
                      />
                      <span className="block text-[10px] text-[#D6CAA8] truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs text-[#B4AA8C]">Nick / Pseudonim w społeczności (publiczny)</label>
                <button
                  type="button"
                  onClick={() => setEditName(rollFreshRandomPseudonym())}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DFB85B] hover:underline cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  Losuj nick
                </button>
              </div>
              <input
                type="text"
                maxLength={120}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Pozostaw puste, aby wylosować automatycznie..."
                className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
              <p className="text-[11px] text-[#8C8266]">
                Jeśli pole zostanie puste lub wpiszesz imię i nazwisko, system przypisze losowy pseudonim.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#B4AA8C]">Kraj</label>
              <select
                value={editCountry}
                onChange={(e) => setEditCountry(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              >
                {COMMUNITY_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#B4AA8C]">Region / Województwo</label>
              <input
                type="text"
                list="dcd-regions-edit"
                maxLength={80}
                value={editRegion}
                onChange={(e) => setEditRegion(e.target.value)}
                placeholder="np. Dolnośląskie"
                className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
              <datalist id="dcd-regions-edit">
                {POLISH_REGIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#B4AA8C]">Miasto</label>
              <input
                type="text"
                maxLength={80}
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                placeholder="np. Wrocław"
                className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>
          </div>

          {/* DOB Verification, Gender & Phone Recovery */}
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E4CA86] uppercase tracking-wider">
                Weryfikacja daty urodzenia, Płeć oraz Zabezpieczenie konta
              </span>
              {editBirthDateVerified && typeof editBirthAge === 'number' && (
                <span className="text-[11px] font-semibold text-emerald-300">
                  Zweryfikowano pełnoletność ({editBirthAge} lat)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Data urodzenia (18+ · poufna)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={editBirthDate}
                    onChange={(e) => {
                      setEditBirthDate(e.target.value);
                      setEditDobError('');
                    }}
                    className="flex-1 px-3 py-2 text-sm bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyDob}
                    className="px-3 py-2 text-xs font-bold rounded-lg bg-[#1E1A11] border border-[#DFB85B]/50 text-[#DFB85B] hover:bg-[#2A2315] cursor-pointer"
                  >
                    Zweryfikuj
                  </button>
                </div>
                {editDobError && <p className="text-[11px] text-red-400">{editDobError}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Płeć</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'mezczyzna', label: 'Mężczyzna' },
                      { id: 'kobieta', label: 'Kobieta' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setEditGender(g.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        editGender === g.id
                          ? 'bg-[#DFB85B] border-[#DFB85B] text-[#0B0A07]'
                          : 'bg-[#15120C] border-[#332C1D] text-[#D6CAA8] hover:border-[#4D422B]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#B4AA8C]">
                Numer telefonu (opcjonalne zabezpieczenie i odzyskiwanie konta — całkowicie poufny)
              </label>
              <input
                type="tel"
                maxLength={40}
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="+48 ..."
                className="w-full px-3 py-2 text-sm bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
            </div>
          </div>

          {/* Visibility Status & Map Pin Activation Tile inside Edit Profile */}
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[#E4CA86] uppercase tracking-wider block">
                Status widoczności w społeczności i Mini-Mapa
              </span>
              <p className="text-[11px] text-[#9A8F73]">
                Tryb „Ukryj profil” całkowicie wyłącza Twój profil z wyszukiwarki, propozycji w pobliżu oraz Mini-Mapy.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'online', label: 'Online', desc: 'Profil aktywny w społeczności i gotowy na pinezkę' },
                  { id: 'busy', label: 'Zajęty', desc: 'Widoczny w katalogu jako niedostępny' },
                  { id: 'hidden', label: 'Ukryj profil', desc: 'Całkowicie ukryty w społeczności i na mapie' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setEditVisibilityStatus(st.id);
                    if (st.id === 'hidden') setEditMapPinEnabled(false);
                  }}
                  className={`p-3 rounded-xl border text-left space-y-1 transition-colors cursor-pointer ${
                    editVisibilityStatus === st.id
                      ? 'bg-[#211C12] border-[#DFB85B] text-[#F5EFE0]'
                      : 'bg-[#15120C] border-[#332C1D] text-[#B4AA8C] hover:border-[#4D422B]'
                  }`}
                >
                  <p className="text-xs font-bold">{st.label}</p>
                  <p className="text-[10px] opacity-80 leading-relaxed">{st.desc}</p>
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#262015] cursor-pointer">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#F5EFE0]">
                  Pokaż moją pinezkę na Mini-Mapie Społeczności (opóźnienie + błąd 10–20 km)
                </p>
                <p className="text-[11px] text-[#9A8F73]">
                  Wyświetla wyłącznie miniaturkę awatara oraz losowy nick ({editName || 'Pseudonim'}), gdy status to Online.
                </p>
              </div>
              <input
                type="checkbox"
                checked={editMapPinEnabled}
                disabled={editVisibilityStatus === 'hidden'}
                onChange={(e) => setEditMapPinEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#DFB85B] shrink-0"
              />
            </label>
          </div>

          {/* Private Name & Surname Editing (unlocked ONLY in Znajomi after mutual acceptance) */}
          <div className="p-4 rounded-xl bg-[#0F0D09] border border-[#332C1D] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E4CA86] uppercase tracking-wider">
                Prywatne dane konta: Imię i Nazwisko
              </span>
              <span className="text-[11px] text-[#8C8266]">
                Ukryte dla gości i obcych · odblokowane wyłącznie w zakładce Znajomi po obustronnej akceptacji
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Imię</label>
                <input
                  type="text"
                  maxLength={80}
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  placeholder="Twoje imię..."
                  className="w-full px-3 py-2.5 text-sm bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#B4AA8C]">Nazwisko</label>
                <input
                  type="text"
                  maxLength={80}
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  placeholder="Twoje nazwisko..."
                  className="w-full px-3 py-2.5 text-sm bg-[#15120C] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#B4AA8C]">Ulubiony gatunek Crocodilia</label>
            <input
              type="text"
              maxLength={80}
              value={editFavoriteSpecies}
              onChange={(e) => setEditFavoriteSpecies(e.target.value)}
              placeholder="np. Crocodylus niloticus / Gawial gangesowy"
              className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#B4AA8C] inline-flex items-center gap-1.5">
              <Facebook className="w-3.5 h-3.5 text-[#DFB85B]" />
              Profil Facebook (opcjonalny URL — ukryty dla gości)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                maxLength={300}
                value={editFacebookUrl}
                onChange={(e) => setEditFacebookUrl(e.target.value)}
                placeholder="https://www.facebook.com/..."
                className="flex-1 px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
              />
              {sanitizeExternalUrl(editFacebookUrl) && (
                <a
                  href={sanitizeExternalUrl(editFacebookUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2.5 rounded-lg border border-[#4D422B] bg-[#1E1A11] text-[#DFB85B] hover:border-[#DFB85B] inline-flex items-center gap-1 text-xs shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Otwórz
                </a>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#B4AA8C]">O mnie (bio na profilu)</label>
            <textarea
              rows={3}
              maxLength={400}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              placeholder="Napisz kilka słów o sobie i swoich zainteresowaniach..."
              className="w-full px-3 py-2.5 text-sm bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0] resize-none"
            />
          </div>

          {/* Comment Policy Options */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-[#E4CA86] uppercase tracking-wider block">
              Opcje komentarzy na moim profilu i w galerii
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['wszyscy', 'tylko_znajomi', 'wylaczone'] as CommentPolicy[]).map((policy) => {
                const selected = editCommentPolicy === policy;
                return (
                  <button
                    key={policy}
                    type="button"
                    onClick={() => setEditCommentPolicy(policy)}
                    className={`p-3.5 rounded-xl border text-left space-y-1 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#211C12] border-[#DFB85B] text-[#F5EFE0]'
                        : 'bg-[#0F0D09] border-[#332C1D] text-[#B4AA8C] hover:border-[#4D422B]'
                    }`}
                  >
                    <p className="text-xs font-bold">{COMMENT_POLICY_LABELS[policy].label}</p>
                    <p className="text-[11px] opacity-80 leading-relaxed">
                      {COMMENT_POLICY_LABELS[policy].desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
            >
              {savingProfile ? 'Zapisywanie...' : 'Zapisz profil i opcje komentarzy'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 5: REGULAMIN SPOŁECZNOŚCI DILLO + RUBRYKA ZGŁOŚ PROFIL (§ 1 - § 5) */}
      {activeTab === 'rules_report' && user && (
        <section id="dillo-community-rules" className="max-w-4xl space-y-6">
          <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl p-6 sm:p-8 space-y-6">
            <header className="border-b border-[#332C1D] pb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-stencil text-2xl uppercase tracking-[0.02em] text-[#F5EFE0]">
                  Regulaminy DilloCrocodillo i Bezpieczeństwo (MTC OS / RODO)
                </h2>
                <p className="text-xs sm:text-sm text-[#B4AA8C]">
                  Zasady publikacji zdjęć, anonimowych nicków, geolokalizacji 10–20 km, czatu Zero-Retention i ochrony danych
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[#DFB85B]">
                  Zaakceptowany przez Twoje konto
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setView('legal');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E1A11] border border-[#DFB85B]/45 text-xs font-semibold text-[#DFB85B] hover:border-[#DFB85B] cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Pełna sekcja Regulaminy
                </button>
              </div>
            </header>

            <div className="space-y-4 text-sm text-[#D6CAA8] leading-relaxed">
              {DILLO_REGULATIONS_PARTS.map((part) => (
                <article
                  key={part.id}
                  className="space-y-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-4 sm:p-5"
                >
                  <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#DFB85B]">
                    {part.partLabel}
                  </p>
                  <h3 className="text-base font-bold text-[#F5EFE0]">{part.title}</h3>
                  {part.clauses.map((cl) => (
                    <div key={cl.heading} className="space-y-1.5 pt-1">
                      <h4 className="text-xs sm:text-sm font-semibold text-[#E4CA86]">{cl.heading}</h4>
                      {cl.paragraphs.map((p, idx) => (
                        <p key={idx} className="text-xs text-[#C8BE9E] leading-relaxed">
                          {p}
                        </p>
                      ))}
                      {cl.bullets && (
                        <ul className="list-disc pl-5 space-y-1 text-xs text-[#D6CAA8]">
                          {cl.bullets.map((b, bIdx) => (
                            <li key={bIdx}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </article>
              ))}

              {/* RUBRYKA: ZGŁOŚ PROFIL */}
              <article
                id="zglos-profil"
                className="bg-[#1B0E0E] border border-red-500/45 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-red-300 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4" />
                    § 5. Rubryka: Zgłoś profil lub naruszenie
                  </h3>
                  <p className="text-xs text-[#E5C9C9]">
                    Zauważyłeś zdjęcie zawierające nagość, treści erotyczne lub obraźliwe? Zgłoś profil do
                    natychmiastowej weryfikacji. Po zatwierdzeniu zgłoszenia konto zostanie trwale usunięte.
                  </p>
                </div>

                <form id="dillo-report-form" onSubmit={(e) => void handleReportSubmit(e)} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="dillo-profile-id" className="text-xs font-semibold text-[#F5EFE0] block">
                      Nazwa użytkownika / Link do profilu *
                    </label>
                    <input
                      id="dillo-profile-id"
                      type="text"
                      required
                      maxLength={240}
                      value={reportProfileId}
                      onChange={(e) => {
                        setReportProfileId(e.target.value);
                        setReportTargetUid(undefined);
                      }}
                      placeholder="np. @uzytkownik lub https://dillo.pl/u/..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0F0D09] border border-red-500/35 rounded-lg text-[#F5EFE0]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="dillo-reason" className="text-xs font-semibold text-[#F5EFE0] block">
                      Powód zgłoszenia *
                    </label>
                    <select
                      id="dillo-reason"
                      required
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value as CommunityReportReason)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0F0D09] border border-red-500/35 rounded-lg text-[#F5EFE0]"
                    >
                      <option value="" disabled>
                        Wybierz kategorię naruszenia...
                      </option>
                      <option value="nudes_erotic">Nagość / treści erotyczne</option>
                      <option value="offensive">Treści obraźliwe / urażające społeczność</option>
                      <option value="copyright_privacy">Naruszenie prywatności / brak zgody na wizerunek</option>
                      <option value="other">Inne naruszenie regulaminu</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="dillo-details" className="text-xs font-semibold text-[#F5EFE0] block">
                      Dodatkowy opis (opcjonalnie)
                    </label>
                    <textarea
                      id="dillo-details"
                      rows={3}
                      maxLength={600}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Wskaż, którego zdjęcia dotyczy zgłoszenie..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0F0D09] border border-red-500/35 rounded-lg text-[#F5EFE0] resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="px-5 py-2.5 text-xs sm:text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
                  >
                    {submittingReport ? 'Wysyłanie zgłoszenia...' : 'Wyślij zgłoszenie do moderacji'}
                  </button>

                  {reportStatusMsg && (
                    <p aria-live="polite" className="text-xs font-semibold text-emerald-400">
                      {reportStatusMsg}
                    </p>
                  )}
                </form>
              </article>
            </div>
          </div>
        </section>
      )}

      {/* LIGHTBOX & PHOTO COMMENTS MODAL */}
      {lightboxPhoto && (() => {
        const lightboxOwner = getSafeMemberView(
          lightboxPhoto.ownerUid,
          lightboxPhoto.ownerName,
          lightboxPhoto.ownerAvatarUrl
        );
        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#050605]/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div className="bg-[#15120C] border border-[#332C1D] rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 bg-[#0B0A07] flex items-center justify-center relative min-h-[280px] max-h-[60vh] lg:max-h-[90vh]">
                <img
                  src={lightboxPhoto.imageDataUrl}
                  alt={lightboxPhoto.caption || lightboxOwner.displayName}
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between max-h-[60vh] lg:max-h-[90vh] border-t lg:border-t-0 lg:border-l border-[#332C1D]">
                <div className="p-5 border-b border-[#332C1D] flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge src={lightboxOwner.avatarUrl} name={lightboxOwner.displayName} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F5EFE0] truncate">
                        {lightboxOwner.displayName}
                      </p>
                      <p className="text-[11px] text-[#9A8F73]">
                        {lightboxPhoto.speciesTag || 'Galeria społeczności DCD'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Zamknij podgląd"
                    onClick={() => setLightboxPhotoId(null)}
                    className="p-1.5 rounded-lg text-[#B4AA8C] hover:text-[#F5EFE0] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {lightboxPhoto.caption && (
                    <p className="text-xs text-[#D6CAA8] leading-relaxed bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3">
                      {lightboxPhoto.caption}
                    </p>
                  )}

                  {user?.uid === lightboxPhoto.ownerUid ? (
                    <div className="flex items-center justify-between gap-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-xl px-3.5 py-2.5">
                      <span className="text-[#B4AA8C]">Komentarze pod tym zdjęciem:</span>
                      <button
                        type="button"
                        onClick={() =>
                          void togglePhotoComments(lightboxPhoto, !lightboxPhoto.allowComments)
                        }
                        className="font-semibold text-[#DFB85B] hover:underline cursor-pointer"
                      >
                        {lightboxPhoto.allowComments ? 'Włączone (Kliknij, by wyłączyć)' : 'Wyłączone (Włącz)'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxPhotoId(null);
                          openReportForProfile(lightboxOwner.displayName, lightboxPhoto.ownerUid);
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-300 hover:underline cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                        Zgłoś zdjęcie / profil (§ 5)
                      </button>
                    </div>
                  )}

                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-[#E4CA86] uppercase tracking-wider">
                      Komentarze ({(photoCommentsByPhoto[lightboxPhoto.id] || []).length})
                    </h3>

                    {(photoCommentsByPhoto[lightboxPhoto.id] || []).length === 0 ? (
                      <p className="text-xs text-[#8C8266]">Brak komentarzy pod tym zdjęciem.</p>
                    ) : (
                      (photoCommentsByPhoto[lightboxPhoto.id] || []).map((c) => {
                        const canDelete =
                          user?.uid === c.authorUid || user?.uid === lightboxPhoto.ownerUid;
                        const commentAuthor = getSafeMemberView(
                          c.authorUid,
                          c.authorName,
                          c.authorAvatarUrl
                        );
                        return (
                          <div
                            key={c.id}
                            className="flex items-start gap-2.5 bg-[#0F0D09] border border-[#332C1D] rounded-xl p-3"
                          >
                            <AvatarBadge src={commentAuthor.avatarUrl} name={commentAuthor.displayName} size="sm" />
                            <div className="flex-1 min-w-0 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[#F5EFE0] truncate">
                                  {commentAuthor.displayName}
                                </span>
                                <span className="text-[10px] text-[#8C8266] shrink-0">
                                  {formatShortDate(c.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs text-[#D6CAA8] leading-relaxed break-words">{c.text}</p>
                            </div>
                            {canDelete && (
                              <button
                                type="button"
                                aria-label="Usuń komentarz"
                                onClick={() => void deletePhotoComment(c)}
                                className="text-[#8C8266] hover:text-red-400 shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              <div className="p-4 border-t border-[#332C1D]">
                {(() => {
                  const access = canCurrentUserCommentOn(lightboxPhoto);
                  if (!access.allowed) {
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B4AA8C]">
                        <span>{access.reason}</span>
                        {!user && (
                          <button
                            type="button"
                            onClick={() => void signInWithGoogle()}
                            className="px-3 py-1.5 rounded-lg bg-[#DFB85B] text-[#0B0A07] font-bold cursor-pointer"
                          >
                            Zaloguj się
                          </button>
                        )}
                      </div>
                    );
                  }
                  return (
                    <form onSubmit={(e) => void handleAddComment(e)} className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder="Dodaj komentarz do zdjęcia..."
                        className="flex-1 px-3 py-2 text-xs bg-[#0F0D09] border border-[#332C1D] rounded-lg text-[#F5EFE0]"
                      />
                      <button
                        type="submit"
                        disabled={submittingComment || !commentInput.trim()}
                        className="px-4 py-2 text-xs font-bold rounded-lg bg-[#DFB85B] text-[#0B0A07] hover:bg-[#ECC972] disabled:opacity-40 cursor-pointer"
                      >
                        {submittingComment ? '...' : 'Dodaj'}
                      </button>
                    </form>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </section>
  );
};

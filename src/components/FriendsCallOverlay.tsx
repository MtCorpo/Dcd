import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  Sparkles,
  Video,
  VideoOff,
} from 'lucide-react';
import { useCall } from '../context/CallContext';

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const FriendsCallOverlay: React.FC = () => {
  const {
    incomingCall,
    outgoingCall,
    activeCall,
    callConnectionState,
    localStream,
    remoteStream,
    cameraOn,
    micOn,
    acceptIncomingCall,
    rejectIncomingCall,
    cancelOutgoingCall,
    endActiveCall,
    toggleCamera,
    toggleMic,
    openActiveCallInVideoMem,
  } = useCall();

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, activeCall, expanded]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, activeCall, expanded]);

  useEffect(() => {
    if (!activeCall) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeCall.startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeCall]);

  const hasRemoteVideo = Boolean(
    remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live')
  );

  // Incoming Call Modal
  if (incomingCall) {
    return (
      <div
        role="dialog"
        aria-live="assertive"
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      >
        <div className="w-full max-w-sm rounded-3xl border border-emerald-500/50 bg-[#0B1712] p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)] space-y-5">
          <div className="flex flex-col items-center gap-3">
            <img
              src={incomingCall.callerAvatar}
              alt={incomingCall.callerNick}
              className="h-24 w-24 rounded-full object-cover border-2 border-[#22C55E] shadow-[0_0_28px_rgba(34,197,94,0.45)]"
            />
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-emerald-400">
                {incomingCall.callType === 'video'
                  ? 'Przychodzące połączenie wideo'
                  : 'Przychodzące połączenie głosowe'}
              </p>
              <h2 className="text-xl font-bold text-[#F5EFE0]">{incomingCall.callerNick}</h2>
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 pt-2">
            <button
              type="button"
              onClick={() => void rejectIncomingCall()}
              className="flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white group-hover:bg-red-500 transition shadow-lg">
                <PhoneOff className="w-6 h-6" />
              </span>
              <span className="text-xs text-red-200 font-medium">Odrzuć</span>
            </button>

            <button
              type="button"
              onClick={() => void acceptIncomingCall()}
              className="flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#16A34A] text-white group-hover:bg-[#22C55E] transition shadow-[0_0_24px_rgba(34,197,94,0.5)]">
                {incomingCall.callType === 'video' ? (
                  <Video className="w-6 h-6" />
                ) : (
                  <Phone className="w-6 h-6" />
                )}
              </span>
              <span className="text-xs text-emerald-200 font-medium">Odbierz</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Outgoing Call Modal
  if (outgoingCall) {
    return (
      <div
        role="dialog"
        aria-live="polite"
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      >
        <div className="w-full max-w-sm rounded-3xl border border-[#332C1D] bg-[#0B1712] p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)] space-y-5">
          <div className="flex flex-col items-center gap-3">
            <img
              src={outgoingCall.calleeAvatar}
              alt={outgoingCall.calleeNick}
              className="h-24 w-24 rounded-full object-cover border-2 border-[#DFB85B]"
            />
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#DFB85B]">
                {outgoingCall.callType === 'video' ? 'Połączenie wideo…' : 'Połączenie głosowe…'}
              </p>
              <h2 className="text-xl font-bold text-[#F5EFE0]">{outgoingCall.calleeNick}</h2>
              <p className="text-xs text-[#9AB8AB]">Dzwonienie do znajomego…</p>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => void cancelOutgoingCall()}
              className="inline-flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 text-sm font-bold text-white hover:bg-red-500 transition cursor-pointer shadow-lg"
            >
              <PhoneOff className="w-4 h-4" />
              Anuluj
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active Direct Call Window (WhatsApp-style fullscreen or docked corner view)
  if (!activeCall) return null;

  const statusLabel =
    callConnectionState === 'connected'
      ? formatDuration(elapsedSec)
      : callConnectionState === 'reconnecting'
      ? 'Ponowne łączenie…'
      : callConnectionState === 'failed'
      ? 'Problem z połączeniem'
      : 'Łączenie…';

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-[70] flex flex-col bg-[#060E0B]'
          : 'fixed bottom-4 right-4 z-[70] w-[320px] sm:w-[360px] h-[250px] rounded-2xl border border-[#22C55E]/50 overflow-hidden bg-[#060E0B] shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col'
      }
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 bg-[#0A1411]/90 border-b border-[#1E3A30] px-4 py-2.5 z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={activeCall.peerAvatar}
            alt={activeCall.peerNick}
            className="h-8 w-8 rounded-full object-cover border border-[#22C55E]/60 shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <p className="text-xs sm:text-sm font-bold text-[#F5EFE0] truncate">
              {activeCall.peerNick}
            </p>
            <p className="text-[11px] text-emerald-400 tabular-nums">{statusLabel}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Minimalizuj' : 'Pełny ekran'}
          className="rounded-lg p-1.5 text-[#A7BDB4] hover:bg-[#152922] hover:text-white cursor-pointer"
        >
          {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Video Stage */}
      <div className="relative flex-1 bg-[#060E0B] overflow-hidden flex items-center justify-center">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`h-full w-full object-cover ${hasRemoteVideo ? 'block' : 'hidden'}`}
        />
        {!hasRemoteVideo && (
          <div className="flex flex-col items-center justify-center gap-3 p-4">
            <img
              src={activeCall.peerAvatar}
              alt={activeCall.peerNick}
              className={`${
                expanded ? 'h-32 w-32' : 'h-16 w-16'
              } rounded-full object-cover border-2 border-[#22C55E]/70`}
            />
            {expanded && (
              <p className="text-sm font-medium text-[#C5D8D0]">{activeCall.peerNick}</p>
            )}
          </div>
        )}

        {/* Local Picture-in-Picture */}
        {expanded && cameraOn && localStream && (
          <div className="absolute right-4 bottom-4 w-28 sm:w-40 aspect-[3/4] sm:aspect-video rounded-xl overflow-hidden border-2 border-[#22C55E]/70 bg-[#0A1411] shadow-2xl">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover scale-x-[-1]"
            />
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="flex items-center justify-center gap-3 bg-[#0A1411] border-t border-[#1E3A30] px-4 py-3">
        <button
          type="button"
          onClick={() => void toggleCamera()}
          title={cameraOn ? 'Wyłącz kamerę' : 'Włącz kamerę'}
          className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
            cameraOn
              ? 'border-[#22C55E]/60 bg-[#152922] text-[#ECFDF5]'
              : 'border-[#334E44] bg-[#0E1B16] text-[#8FB0A2]'
          }`}
        >
          {cameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={toggleMic}
          title={micOn ? 'Wycisz mikrofon' : 'Włącz mikrofon'}
          className={`flex h-11 w-11 items-center justify-center rounded-full border transition cursor-pointer ${
            micOn
              ? 'border-[#22C55E]/60 bg-[#152922] text-[#ECFDF5]'
              : 'border-red-500/60 bg-red-950/60 text-red-200'
          }`}
        >
          {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </button>

        {expanded && (
          <button
            type="button"
            onClick={openActiveCallInVideoMem}
            title="Przejdź do Video Mem z maskami AR"
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#22C55E]/60 bg-[#112A1F] px-4 text-xs font-semibold text-[#86EFAC] hover:bg-[#193C2C] transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">Maski AR</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void endActiveCall()}
          title="Zakończ rozmowę"
          className="flex h-11 w-14 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-500 transition cursor-pointer shadow-lg"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

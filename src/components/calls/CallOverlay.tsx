'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, SwitchCamera, Video, VideoOff } from 'lucide-react';
import { callDuration } from '@/lib/calls';
import { cn } from '@/lib/utils';
import PersonAvatar from '@/components/social/PersonAvatar';
import { useCall } from './CallProvider';

// The call screen. Phones: full screen. Tablets and up: a card in the bottom-right corner,
// so the rest of the app stays usable during a call.
export default function CallOverlay() {
  const { call, accept, decline, hangUp, toggleMute, toggleCamera, flipCamera, localStream, remoteStream } = useCall();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (call?.phase !== 'active') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [call?.phase]);

  if (!call) return null;

  const name = call.peer?.name ?? (call.role === 'callee' ? 'Incoming call' : 'Calling…');
  const status =
    call.phase === 'ended'
      ? call.endReason
      : call.reconnecting
        ? 'Reconnecting…'
        : call.phase === 'outgoing'
          ? 'Ringing…'
          : call.phase === 'incoming'
            ? call.video
              ? 'Roomider video call'
              : 'Roomider voice call'
            : call.phase === 'connecting'
              ? 'Connecting…'
              : callDuration(now - (call.startedAt ?? now));

  const ringing = call.phase === 'outgoing' || call.phase === 'incoming';

  // Video call in progress (or ringing out with my camera showing): full-screen video layout.
  if (call.video && call.phase !== 'incoming' && call.phase !== 'ended') {
    const peerVisible = call.phase === 'active' && !!remoteStream && !call.peerCameraOff;
    const selfFull = call.phase !== 'active' && !call.cameraOff && !!localStream; // while ringing: my camera fills the screen
    return (
      <div
        role="dialog"
        aria-label={`Video call with ${name}`}
        className="fixed inset-0 z-[60] overflow-hidden bg-[#0B0A09] text-white md:inset-4 md:rounded-3xl md:shadow-2xl md:ring-1 md:ring-white/10"
      >
        {/* Main picture */}
        {peerVisible ? (
          <StreamVideo
            stream={remoteStream}
            className="absolute inset-0 h-full w-full object-cover md:object-contain"
          />
        ) : selfFull ? (
          <StreamVideo
            stream={localStream}
            mirrored={call.facing === 'user'}
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
        ) : null}

        {/* Name, status and (when there's no picture) their photo */}
        <div
          className={cn(
            'absolute inset-x-0 top-0 flex flex-col items-center px-6 pt-[max(2.5rem,env(safe-area-inset-top))] text-center',
            !peerVisible && 'bottom-32 justify-center',
            peerVisible && 'bg-gradient-to-b from-black/60 to-transparent pb-10',
          )}
        >
          {!peerVisible && call.peer && (
            <div className="relative mb-5">
              {ringing && <span className="absolute inset-0 animate-ping rounded-full bg-[#F55D0B]/40" />}
              <PersonAvatar person={call.peer} size="lg" className="relative h-28 w-28 text-4xl ring-4 ring-white/15" />
            </div>
          )}
          <p className="max-w-full truncate text-xl font-extrabold drop-shadow">{name}</p>
          <p
            className={cn(
              'mt-1 text-sm drop-shadow',
              call.phase === 'active' && !call.reconnecting ? 'font-mono-num text-emerald-300' : 'text-white/80',
            )}
            aria-live="polite"
          >
            {call.phase === 'active' && call.peerCameraOff && !call.reconnecting
              ? `${status} · camera off`
              : call.phase === 'outgoing'
                ? 'Ringing… (video call)'
                : status}
          </p>
          {call.notice && (
            <p className="mt-3 max-w-xs rounded-full bg-black/50 px-3 py-1 text-xs text-white/90">{call.notice}</p>
          )}
        </div>

        {/* Me, small in the corner, once we're connected */}
        {call.phase === 'active' && localStream && (
          <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 h-40 w-28 overflow-hidden rounded-2xl bg-[#26221F] shadow-lg ring-1 ring-white/20 sm:h-44 sm:w-32 md:h-36 md:w-56">
            {call.cameraOff ? (
              <div className="grid h-full w-full place-items-center text-white/60">
                <VideoOff size={22} />
              </div>
            ) : (
              <StreamVideo
                stream={localStream}
                mirrored={call.facing === 'user'}
                className="h-full w-full object-cover"
              />
            )}
          </div>
        )}

        {/* Controls */}
        <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/70 to-transparent px-4 pt-10 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <div className="flex items-start gap-4 sm:gap-6">
            <RoundButton
              label={call.cameraOff ? 'Camera on' : 'Camera off'}
              onClick={toggleCamera}
              pressed={call.cameraOff}
              className={call.cameraOff ? 'bg-white text-[#1F1B18]' : 'bg-white/15 hover:bg-white/25'}
            >
              {call.cameraOff ? <VideoOff size={24} /> : <Video size={24} />}
            </RoundButton>
            {call.canFlip && (
              <RoundButton label="Flip" onClick={() => void flipCamera()} className="bg-white/15 hover:bg-white/25">
                <SwitchCamera size={24} />
              </RoundButton>
            )}
            <RoundButton
              label={call.muted ? 'Unmute' : 'Mute'}
              onClick={toggleMute}
              pressed={call.muted}
              className={call.muted ? 'bg-white text-[#1F1B18]' : 'bg-white/15 hover:bg-white/25'}
            >
              {call.muted ? <MicOff size={24} /> : <Mic size={24} />}
            </RoundButton>
            <RoundButton label="End" onClick={hangUp} className="bg-[#EF2B2B] hover:bg-[#D71F1F]">
              <PhoneOff size={26} />
            </RoundButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label={`${call.video ? 'Video' : 'Voice'} call with ${name}`}
      className={cn(
        'fixed inset-0 z-[60] flex flex-col items-center justify-between bg-gradient-to-b from-[#1F1B18] to-[#3A231A] px-6 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] text-white',
        'md:inset-auto md:right-6 md:bottom-6 md:w-80 md:justify-start md:gap-5 md:rounded-3xl md:p-6 md:shadow-2xl md:ring-1 md:ring-white/10',
      )}
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          {ringing && <span className="absolute inset-0 animate-ping rounded-full bg-[#F55D0B]/40" />}
          {call.peer ? (
            <PersonAvatar
              person={call.peer}
              size="lg"
              className="relative h-32 w-32 text-4xl ring-4 ring-white/15 md:h-20 md:w-20 md:text-2xl"
            />
          ) : (
            <div className="relative grid h-32 w-32 place-items-center rounded-full bg-white/10 md:h-20 md:w-20">
              <Phone size={36} />
            </div>
          )}
        </div>
        <p className="mt-6 max-w-full truncate text-2xl font-extrabold md:mt-4 md:text-lg">{name}</p>
        <p
          className={cn(
            'mt-1 text-sm',
            call.phase === 'active' && !call.reconnecting ? 'font-mono-num text-emerald-300' : 'text-white/70',
          )}
          aria-live="polite"
        >
          {status}
        </p>
        {call.peer?.score != null && call.phase !== 'ended' && (
          <p className="mt-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
            {call.peer.score}% match · {call.peer.city}
          </p>
        )}
      </div>

      {call.phase === 'incoming' && (
        <div className="flex w-full max-w-xs items-center justify-around md:max-w-none">
          <RoundButton label="Decline" onClick={decline} className="bg-[#EF2B2B] hover:bg-[#D71F1F]">
            <PhoneOff size={26} />
          </RoundButton>
          <RoundButton
            label="Accept"
            onClick={() => void accept()}
            className="animate-pulse bg-emerald-500 hover:bg-emerald-600"
          >
            {call.video ? <Video size={26} /> : <Phone size={26} />}
          </RoundButton>
        </div>
      )}

      {(call.phase === 'outgoing' || call.phase === 'connecting' || call.phase === 'active') && (
        <div className="flex w-full max-w-xs items-center justify-around md:max-w-none">
          <RoundButton
            label={call.muted ? 'Unmute' : 'Mute'}
            onClick={toggleMute}
            pressed={call.muted}
            className={call.muted ? 'bg-white text-[#1F1B18]' : 'bg-white/15 hover:bg-white/25'}
          >
            {call.muted ? <MicOff size={24} /> : <Mic size={24} />}
          </RoundButton>
          <RoundButton label="Hang up" onClick={hangUp} className="bg-[#EF2B2B] hover:bg-[#D71F1F]">
            <PhoneOff size={26} />
          </RoundButton>
        </div>
      )}
    </div>
  );
}

function RoundButton({
  label,
  onClick,
  className,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  className: string;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={pressed}
        className={cn(
          'grid h-16 w-16 place-items-center rounded-full transition active:scale-95 md:h-14 md:w-14',
          className,
        )}
      >
        {children}
      </button>
      <span className="text-xs font-semibold text-white/80">{label}</span>
    </div>
  );
}

/** Plays a live camera stream. Muted: the other person's sound comes through the call's audio element. */
function StreamVideo({
  stream,
  mirrored,
  className,
}: {
  stream: MediaStream | null;
  mirrored?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) void el.play().catch(() => {});
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted className={cn(mirrored && '-scale-x-100', className)} />;
}

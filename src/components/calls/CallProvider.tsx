'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getCallPeer } from '@/actions/calls';
import { useAuth } from '@/components/auth/AuthProvider';
import { cameraConstraints, getMedia, hasSeveralCameras, iceServers, playTone } from '@/lib/calls';
import { createClient } from '@/lib/supabase/client';
import type { Person } from '@/types/social';
import CallOverlay from './CallOverlay';

// How a call works (voice, or video between private roommates):
// 1. The caller runs start_call(): a `calls` row is created with status 'ringing'.
// 2. The other person's app hears about the new row through Realtime and starts ringing.
// 3. On "Accept" it runs update_call('accepted') and says "ready" on a private broadcast channel for this call.
// 4. The two browsers swap connection details (WebRTC offer/answer + network candidates) over that channel,
//    then the audio (and video) flows directly between them, encrypted. Supabase never carries it.
// 5. Hanging up, declining or ringing out updates the row, which tells the other side.

export type CallPhase = 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';

/** Who a call is with, as much as the call screen needs. A full Person fits too. */
export type CallPeer = Pick<Person, 'name' | 'initials' | 'avatarUrl' | 'city'> & { score: number | null };

/** Where the call belongs: a match chat or a private roommate chat. */
export type CallTarget = { kind: 'match' | 'roommate'; id: string };

export type CallState = {
  id: string | null;
  target: CallTarget | null;
  role: 'caller' | 'callee';
  peer: CallPeer | null;
  phase: CallPhase;
  muted: boolean;
  reconnecting: boolean;
  startedAt: number | null;
  endReason: string;
  /** Video call (camera on both sides when available). */
  video: boolean;
  /** My camera is switched off (or unavailable). */
  cameraOff: boolean;
  /** The other person switched their camera off. */
  peerCameraOff: boolean;
  /** Which camera I'm using, and whether there's another one to flip to. */
  facing: 'user' | 'environment';
  canFlip: boolean;
  /** A note shown on the call screen, e.g. "Camera blocked, voice only". */
  notice: string;
};

const BLANK = {
  muted: false,
  reconnecting: false,
  startedAt: null,
  endReason: '',
  cameraOff: false,
  peerCameraOff: false,
  facing: 'user' as const,
  canFlip: false,
  notice: '',
};

type Signal =
  | { type: 'ready' }
  | { type: 'offer'; sdp: RTCSessionDescriptionInit }
  | { type: 'answer'; sdp: RTCSessionDescriptionInit }
  | { type: 'ice'; candidate: RTCIceCandidateInit }
  | { type: 'camera'; on: boolean }
  | { type: 'hangup' };

type CallApi = {
  call: CallState | null;
  startCall: (target: CallTarget, peer: CallPeer, opts?: { video?: boolean }) => Promise<void>;
  accept: () => Promise<void>;
  decline: () => void;
  hangUp: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  flipCamera: () => Promise<void>;
  /** My camera/mic, for the self-view. */
  localStream: MediaStream | null;
  /** The other person's audio and video. */
  remoteStream: MediaStream | null;
};

const Ctx = createContext<CallApi | null>(null);

export function useCall(): CallApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useCall must be used inside CallProvider');
  return api;
}

const RING_MS = 45_000; // stop ringing after this long
const CONNECT_MS = 30_000; // give up if the audio has not connected after answering
const RECONNECT_MS = 12_000; // give up if a dropped connection does not come back
const FINAL = ['declined', 'busy', 'missed', 'cancelled', 'ended', 'failed'];

const END_TEXT: Record<string, string> = {
  declined: 'Call declined',
  busy: 'They’re on another call',
  missed: 'No answer',
  cancelled: 'Call cancelled',
  ended: 'Call ended',
  failed: 'Couldn’t connect the call',
};

function readable(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : '';
  if (/start_call|start_roommate_call|update_call|calls|does not exist|schema cache/i.test(msg)) {
    return 'Voice calls are not set up yet. Run the latest files in supabase/migrations in the Supabase SQL Editor.';
  }
  return msg || 'Something went wrong with the call.';
}

export default function CallProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const me = user?.id ?? null;
  const supabase = useMemo(() => createClient(), []);
  const [call, setCall] = useState<CallState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null);

  // Live values for callbacks that outlive a render.
  const callRef = useRef<CallState | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const signal = useRef<RealtimeChannel | null>(null);
  const watch = useRef<RealtimeChannel | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopTone = useRef<() => void>(() => {});
  const remoteAudio = useRef<HTMLAudioElement>(null);

  const update = useCallback((patch: Partial<CallState> | null) => {
    const next = patch === null ? null : callRef.current ? { ...callRef.current, ...patch } : null;
    callRef.current = next;
    setCall(next);
  }, []);

  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
    return t;
  };

  const cleanup = useCallback(() => {
    stopTone.current();
    stopTone.current = () => {};
    timers.current.forEach(clearTimeout);
    timers.current = [];
    mic.current?.getTracks().forEach((t) => t.stop());
    mic.current = null;
    if (pc.current) {
      pc.current.onicecandidate = null;
      pc.current.ontrack = null;
      pc.current.onconnectionstatechange = null;
      pc.current.oniceconnectionstatechange = null;
      pc.current.close();
      pc.current = null;
    }
    pendingIce.current = [];
    if (signal.current) void supabase.removeChannel(signal.current);
    if (watch.current) void supabase.removeChannel(watch.current);
    signal.current = null;
    watch.current = null;
    if (remoteAudio.current) remoteAudio.current.srcObject = null;
    setLocalStream(null);
    setRemoteStream(null);
    void wakeLock.current?.release().catch(() => {});
    wakeLock.current = null;
  }, [supabase]);

  /** Close everything, show why for a moment, then hide the call screen. */
  const finish = useCallback(
    (reason: string) => {
      if (!callRef.current || callRef.current.phase === 'ended') return;
      cleanup();
      update({ phase: 'ended', endReason: reason, reconnecting: false });
      const id = callRef.current?.id;
      setTimeout(() => {
        if (callRef.current?.phase === 'ended' && callRef.current.id === id) update(null);
      }, 2500);
    },
    [cleanup, update],
  );

  const setStatus = useCallback(
    async (status: string) => {
      const id = callRef.current?.id;
      if (!id) return;
      await supabase.rpc('update_call', { p_call: id, p_status: status });
    },
    [supabase],
  );

  const send = useCallback((msg: Signal) => {
    void signal.current?.send({ type: 'broadcast', event: 'signal', payload: msg });
  }, []);

  const flushIce = async () => {
    const conn = pc.current;
    if (!conn?.remoteDescription) return;
    for (const c of pendingIce.current.splice(0)) {
      await conn.addIceCandidate(c).catch(() => {});
    }
  };

  /** The audio connection between the two browsers. */
  const createPeer = useCallback(
    (stream: MediaStream) => {
      const conn = new RTCPeerConnection({ iceServers: iceServers() });
      stream.getTracks().forEach((t) => conn.addTrack(t, stream));
      // Video call but my camera isn't available: still ask to receive their video.
      // (The caller's offer decides which channels exist, so this matters on the caller's side.)
      if (callRef.current?.video && callRef.current.role === 'caller' && !stream.getVideoTracks().length) {
        conn.addTransceiver('video', { direction: 'recvonly' });
      }

      conn.onicecandidate = (e) => {
        if (e.candidate) send({ type: 'ice', candidate: e.candidate.toJSON() });
      };
      conn.ontrack = (e) => {
        // Audio plays through the hidden <audio>; the call screen shows the video (muted, to avoid echo).
        const remote = e.streams[0] ?? new MediaStream([e.track]);
        setRemoteStream(remote);
        const el = remoteAudio.current;
        if (!el) return;
        el.srcObject = remote;
        void el.play().catch(() => {});
      };

      let dropTimer: ReturnType<typeof setTimeout> | null = null;
      const onState = () => {
        const s = conn.connectionState ?? conn.iceConnectionState;
        const ice = conn.iceConnectionState;
        if (s === 'connected' || ice === 'connected' || ice === 'completed') {
          if (dropTimer) clearTimeout(dropTimer);
          dropTimer = null;
          stopTone.current();
          const c = callRef.current;
          if (c && c.phase !== 'ended') {
            update({ phase: 'active', reconnecting: false, startedAt: c.startedAt ?? Date.now() });
            if (c.video) {
              send({ type: 'camera', on: !c.cameraOff }); // tell them whether to expect my picture
              // Keep the screen awake during a video call.
              const nav = navigator as Navigator & {
                wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> };
              };
              if (!wakeLock.current)
                void nav.wakeLock
                  ?.request('screen')
                  .then((l) => (wakeLock.current = l))
                  .catch(() => {});
            }
          }
        } else if (s === 'disconnected' || ice === 'disconnected') {
          update({ reconnecting: true });
          dropTimer ??= later(() => {
            void setStatus('ended');
            finish('Connection lost');
          }, RECONNECT_MS);
        } else if (s === 'failed' || ice === 'failed') {
          const wasActive = callRef.current?.startedAt;
          void setStatus(wasActive ? 'ended' : 'failed');
          finish(wasActive ? 'Connection lost' : END_TEXT.failed);
        }
      };
      conn.onconnectionstatechange = onState;
      conn.oniceconnectionstatechange = onState;
      pc.current = conn;
      return conn;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [send, update, setStatus, finish],
  );

  /** Follow the call's row: the other side declined, hung up, or the call rang out. */
  const watchRow = useCallback(
    (id: string) => {
      watch.current = supabase
        .channel(`call-row-${id}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${id}` }, (p) => {
          const status = (p.new as { status: string }).status;
          if (FINAL.includes(status)) finish(END_TEXT[status] ?? 'Call ended');
        })
        .subscribe();
    },
    [supabase, finish],
  );

  /** Join this call's private signalling channel. */
  const joinSignal = useCallback(
    (id: string, onSignal: (s: Signal) => void, onJoined?: () => void) => {
      signal.current = supabase
        .channel(`call:${id}`, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'signal' }, ({ payload }) => onSignal(payload as Signal))
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') onJoined?.();
        });
    },
    [supabase],
  );

  const onIce = async (candidate: RTCIceCandidateInit) => {
    if (pc.current?.remoteDescription) await pc.current.addIceCandidate(candidate).catch(() => {});
    else pendingIce.current.push(candidate);
  };

  // ---------------------------------------------------------------- caller
  const startCall = useCallback(
    async (target: CallTarget, peer: CallPeer, opts?: { video?: boolean }) => {
      if (callRef.current) return;
      // Video calls are for private roommates; match calls are voice.
      const video = !!opts?.video && target.kind === 'roommate';
      callRef.current = { id: null, target, role: 'caller', peer, phase: 'outgoing', video, ...BLANK };
      setCall(callRef.current);

      try {
        const { stream, cameraError } = await getMedia(video);
        if (callRef.current?.phase !== 'outgoing') return stream.getTracks().forEach((t) => t.stop()); // hung up meanwhile
        mic.current = stream;
        setLocalStream(stream);
        if (video) {
          update({ cameraOff: !!cameraError, notice: cameraError ?? '', canFlip: await hasSeveralCameras() });
        }
        const { data, error } =
          target.kind === 'match'
            ? await supabase.rpc('start_call', { p_match: target.id })
            : await supabase.rpc('start_roommate_call', { p_connection: target.id, p_video: video });
        if (error) throw error;
        const id = data as string;
        if (callRef.current?.phase !== 'outgoing') {
          // Hung up while the call was being created: don't leave it ringing.
          void supabase.rpc('update_call', { p_call: id, p_status: 'cancelled' });
          return;
        }
        update({ id });
        stopTone.current = playTone('ringback');
        watchRow(id);

        joinSignal(id, async (s) => {
          if (s.type === 'ready') {
            // The other person answered: send our offer (again, if their first "ready" crossed with it).
            update({ phase: 'connecting' });
            stopTone.current();
            const conn = pc.current ?? createPeer(mic.current!);
            if (!conn.localDescription) {
              const offer = await conn.createOffer();
              await conn.setLocalDescription(offer);
            }
            send({ type: 'offer', sdp: conn.localDescription!.toJSON() });
            later(() => {
              if (callRef.current?.phase === 'connecting') {
                void setStatus('failed');
                finish(END_TEXT.failed);
              }
            }, CONNECT_MS);
          } else if (s.type === 'answer') {
            const conn = pc.current;
            if (conn && conn.signalingState === 'have-local-offer') {
              await conn.setRemoteDescription(s.sdp);
              await flushIce();
            }
          } else if (s.type === 'ice') {
            await onIce(s.candidate);
          } else if (s.type === 'camera') {
            update({ peerCameraOff: !s.on });
          } else if (s.type === 'hangup') {
            finish(END_TEXT.ended);
          }
        });

        later(() => {
          if (callRef.current?.phase === 'outgoing') {
            void setStatus('missed');
            finish(END_TEXT.missed);
          }
        }, RING_MS);
      } catch (e) {
        if (callRef.current?.id) void setStatus('failed');
        finish(readable(e));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supabase, update, cleanup, watchRow, joinSignal, createPeer, send, setStatus, finish],
  );

  // ---------------------------------------------------------------- camera
  const toggleCamera = useCallback(() => {
    const c = callRef.current;
    const track = mic.current?.getVideoTracks()[0];
    if (!c?.video || !track) return;
    const cameraOff = !c.cameraOff;
    track.enabled = !cameraOff;
    update({ cameraOff });
    send({ type: 'camera', on: !cameraOff });
  }, [update, send]);

  /** Switch between the front and back camera (phones). */
  const flipCamera = useCallback(async () => {
    const c = callRef.current;
    const stream = mic.current;
    if (!c?.video || !stream || !c.canFlip) return;
    const facing = c.facing === 'user' ? 'environment' : 'user';
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({ video: cameraConstraints(facing) });
      const newTrack = fresh.getVideoTracks()[0];
      newTrack.enabled = !c.cameraOff;
      const sender = pc.current?.getSenders().find((x) => x.track?.kind === 'video');
      await sender?.replaceTrack(newTrack);
      stream.getVideoTracks().forEach((t) => {
        t.stop();
        stream.removeTrack(t);
      });
      stream.addTrack(newTrack);
      setLocalStream(new MediaStream(stream.getTracks())); // new object so the self-view refreshes
      update({ facing });
    } catch {
      update({ notice: 'Couldn’t switch camera.' });
    }
  }, [update]);

  // ---------------------------------------------------------------- callee
  const ringFor = useCallback(
    async (row: {
      id: string;
      match_id: string | null;
      connection_id?: string | null;
      kind?: string;
      created_at: string;
    }) => {
      if (Date.now() - new Date(row.created_at).getTime() > RING_MS) return; // too old
      if (callRef.current) {
        // Already on a call: tell the caller we're busy.
        if (callRef.current.id !== row.id) await supabase.rpc('update_call', { p_call: row.id, p_status: 'busy' });
        return;
      }
      callRef.current = {
        id: row.id,
        target: row.connection_id
          ? { kind: 'roommate', id: row.connection_id }
          : row.match_id
            ? { kind: 'match', id: row.match_id }
            : null,
        role: 'callee',
        peer: null,
        phase: 'incoming',
        video: row.kind === 'video',
        ...BLANK,
      };
      setCall(callRef.current);
      stopTone.current = playTone('ringtone');
      watchRow(row.id);
      later(() => {
        if (callRef.current?.phase === 'incoming') finish('Missed call');
      }, RING_MS);

      const res = await getCallPeer(row.id);
      if (res.ok && callRef.current?.id === row.id) update({ peer: res.person });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supabase, watchRow, update, finish],
  );

  const accept = useCallback(async () => {
    const c = callRef.current;
    if (!c?.id || c.phase !== 'incoming') return;
    stopTone.current();
    update({ phase: 'connecting' });
    try {
      const { stream, cameraError } = await getMedia(c.video);
      if (callRef.current?.id !== c.id || callRef.current.phase !== 'connecting') {
        return stream.getTracks().forEach((t) => t.stop()); // the caller gave up meanwhile
      }
      mic.current = stream;
      setLocalStream(stream);
      if (c.video) update({ cameraOff: !!cameraError, notice: cameraError ?? '', canFlip: await hasSeveralCameras() });
      const { data, error } = await supabase.rpc('update_call', { p_call: c.id, p_status: 'accepted' });
      if (error) throw error;
      if (data !== 'accepted') return finish(END_TEXT[data as string] ?? 'Call ended');

      // Unlock audio playback while we still have the tap.
      void remoteAudio.current?.play().catch(() => {});
      const conn = createPeer(stream);
      let gotOffer = false;

      joinSignal(
        c.id,
        async (s) => {
          if (s.type === 'offer') {
            gotOffer = true;
            if (!conn.remoteDescription) {
              await conn.setRemoteDescription(s.sdp);
              await conn.setLocalDescription(await conn.createAnswer());
              await flushIce();
            }
            if (conn.localDescription) send({ type: 'answer', sdp: conn.localDescription.toJSON() });
          } else if (s.type === 'ice') {
            await onIce(s.candidate);
          } else if (s.type === 'camera') {
            update({ peerCameraOff: !s.on });
          } else if (s.type === 'hangup') {
            finish(END_TEXT.ended);
          }
        },
        () => {
          // Say "ready" until the caller's offer arrives (a message can be lost while channels connect).
          let tries = 0;
          const ping = () => {
            if (gotOffer || !callRef.current || callRef.current.phase === 'ended' || tries++ > 10) return;
            send({ type: 'ready' });
            later(ping, 1500);
          };
          ping();
        },
      );

      later(() => {
        if (callRef.current?.phase === 'connecting') {
          void setStatus('failed');
          finish(END_TEXT.failed);
        }
      }, CONNECT_MS);
    } catch (e) {
      void setStatus('declined');
      finish(readable(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, update, createPeer, joinSignal, send, setStatus, finish]);

  const decline = useCallback(() => {
    if (callRef.current?.phase !== 'incoming') return;
    void setStatus('declined');
    finish('Call declined');
  }, [setStatus, finish]);

  // ---------------------------------------------------------------- both
  const hangUp = useCallback(() => {
    const c = callRef.current;
    if (!c || c.phase === 'ended') return;
    if (c.phase === 'incoming') return decline();
    send({ type: 'hangup' });
    if (c.id) void setStatus(c.phase === 'outgoing' ? 'cancelled' : 'ended');
    finish(c.phase === 'outgoing' ? 'Call cancelled' : 'Call ended');
  }, [decline, send, setStatus, finish]);

  const toggleMute = useCallback(() => {
    const muted = !callRef.current?.muted;
    mic.current?.getAudioTracks().forEach((t) => (t.enabled = !muted));
    update({ muted });
  }, [update]);

  // Ring when someone calls me, on any signed-in page.
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel(`calls-in-${me}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'calls', filter: `callee_id=eq.${me}` },
        (p) => {
          const row = p.new as {
            id: string;
            match_id: string | null;
            connection_id?: string | null;
            kind?: string;
            status: string;
            created_at: string;
          };
          if (row.status === 'ringing') void ringFor(row);
        },
      )
      .subscribe();

    // A call that started ringing just before this page opened.
    void supabase
      .from('calls')
      .select('*')
      .eq('callee_id', me)
      .eq('status', 'ringing')
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data?.[0]) void ringFor(data[0]);
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, me, ringFor]);

  // Closing the tab or signing out ends the call.
  useEffect(() => {
    const bye = () => {
      const c = callRef.current;
      if (!c || c.phase === 'ended') return;
      if (c.phase === 'incoming') return;
      send({ type: 'hangup' });
      if (c.id) void setStatus(c.phase === 'outgoing' ? 'cancelled' : 'ended');
    };
    window.addEventListener('pagehide', bye);
    return () => window.removeEventListener('pagehide', bye);
  }, [send, setStatus]);

  useEffect(() => {
    if (!me && callRef.current) {
      cleanup();
      update(null);
    }
  }, [me, cleanup, update]);

  useEffect(() => cleanup, [cleanup]);

  const api = useMemo(
    () => ({
      call,
      startCall,
      accept,
      decline,
      hangUp,
      toggleMute,
      toggleCamera,
      flipCamera,
      localStream,
      remoteStream,
    }),
    [call, startCall, accept, decline, hangUp, toggleMute, toggleCamera, flipCamera, localStream, remoteStream],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      {/* The other person's voice. Kept outside the call screen so it never unmounts mid-call. */}
      <audio ref={remoteAudio} autoPlay playsInline className="hidden" />
      <CallOverlay />
    </Ctx.Provider>
  );
}

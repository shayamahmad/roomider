// Browser-side helpers for voice calls: network servers, microphone and ring tones.

/**
 * Servers that help two browsers find a path to each other.
 * STUN (free, public) is enough for most home and office networks. Some mobile and corporate
 * networks block direct connections; for those, add a TURN relay in the environment:
 *   NEXT_PUBLIC_TURN_URLS=turn:relay.example.com:3478,turns:relay.example.com:443
 *   NEXT_PUBLIC_TURN_USERNAME=...
 *   NEXT_PUBLIC_TURN_CREDENTIAL=...
 */
export function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  ];
  const turn = process.env.NEXT_PUBLIC_TURN_URLS;
  if (turn) {
    servers.push({
      urls: turn
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean),
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }
  return servers;
}

/** Asks for the microphone. Throws a message people can act on. */
export async function getMicrophone(): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser cannot make calls. Open Roomider over https in Chrome, Safari, Edge or Firefox.');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new Error('Microphone access is blocked. Allow it in your browser’s site settings, then try again.');
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      throw new Error('No microphone was found on this device.');
    }
    if (name === 'NotReadableError') {
      throw new Error('Your microphone is being used by another app. Close it and try again.');
    }
    throw new Error('Could not start the microphone.');
  }
}

/** Camera settings for video calls: front camera, up to 720p (good quality without overloading phones). */
export function cameraConstraints(facing: 'user' | 'environment' = 'user'): MediaTrackConstraints {
  return { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
}

/**
 * Microphone, plus the camera for video calls. If the camera can't be used (none, blocked, busy),
 * the call goes ahead with voice only and `cameraError` says why.
 */
export async function getMedia(video: boolean): Promise<{ stream: MediaStream; cameraError: string | null }> {
  if (!video) return { stream: await getMicrophone(), cameraError: null };
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser cannot make calls. Open Roomider over https in Chrome, Safari, Edge or Firefox.');
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: cameraConstraints('user'),
    });
    return { stream, cameraError: null };
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    const stream = await getMicrophone(); // throws its own clear message if the mic fails too
    const cameraError =
      name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Camera access is blocked, so this is voice only. Allow the camera in your browser’s site settings.'
        : name === 'NotFoundError' || name === 'OverconstrainedError'
          ? 'No camera found, so this is voice only.'
          : name === 'NotReadableError'
            ? 'Your camera is being used by another app, so this is voice only.'
            : 'Couldn’t start the camera, so this is voice only.';
    return { stream, cameraError };
  }
}

/** True if the device has more than one camera (front and back), so "flip" makes sense. */
export async function hasSeveralCameras(): Promise<boolean> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput').length > 1;
  } catch {
    return false;
  }
}

let ctx: AudioContext | null = null;

/**
 * Plays a repeating tone until the returned function is called.
 * 'ringback' = what the caller hears while it rings; 'ringtone' = what the person being called hears.
 * Generated in the browser, so no sound files are needed.
 */
export function playTone(kind: 'ringback' | 'ringtone'): () => void {
  try {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return () => {};
    ctx ??= new AC();
    void ctx.resume().catch(() => {});
    const audio = ctx;

    const pattern =
      kind === 'ringback'
        ? { freqs: [440, 480], on: [[0, 1.6]], period: 4, volume: 0.05 }
        : {
            freqs: [660, 880],
            on: [
              [0, 0.35],
              [0.5, 0.85],
            ],
            period: 2.5,
            volume: 0.08,
          };

    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(audio.destination);
    const oscs = pattern.freqs.map((f) => {
      const o = audio.createOscillator();
      o.frequency.value = f;
      o.connect(gain);
      o.start();
      return o;
    });

    let stopped = false;
    const schedule = () => {
      if (stopped) return;
      const t0 = audio.currentTime + 0.05;
      for (const [a, b] of pattern.on) {
        gain.gain.setValueAtTime(0, t0 + a);
        gain.gain.linearRampToValueAtTime(pattern.volume, t0 + a + 0.03);
        gain.gain.setValueAtTime(pattern.volume, t0 + b - 0.03);
        gain.gain.linearRampToValueAtTime(0, t0 + b);
      }
      if (kind === 'ringtone') navigator.vibrate?.([400, 200, 400]);
    };
    schedule();
    const timer = setInterval(schedule, pattern.period * 1000);

    return () => {
      stopped = true;
      clearInterval(timer);
      navigator.vibrate?.(0);
      gain.gain.cancelScheduledValues(audio.currentTime);
      gain.gain.value = 0;
      for (const o of oscs) {
        try {
          o.stop();
        } catch {}
        o.disconnect();
      }
      gain.disconnect();
    };
  } catch {
    return () => {};
  }
}

/** 0:07, 12:45, 1:02:03 */
export function callDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

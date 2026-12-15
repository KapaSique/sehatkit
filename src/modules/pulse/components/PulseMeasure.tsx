import { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { useSettings } from '../../../core/settings';
import { useT } from '../../../i18n';
import { Button, Callout } from '../../../ui';
import { STROKE } from '../../../ui/icons';
import { fingerCheck, frameStats, type FingerState, type FrameStats } from '../logic/finger';
import { PPG_FS, analysePpg, ppgWaveform, type PpgSample } from '../logic/ppg';
import { buzz, useWakeLock } from './device';
import { Lead, Monitor, Ring, Wave } from './shared';

export type CamError = 'denied' | 'none' | 'other';
export interface Recording {
  samples: PpgSample[];
  /** Short finger slips (< MAX_GAP_MS) during the recording. */
  losses: number;
}

/** Recording length. 30 s gives ~30–75 beats: enough for two independent rate estimates and a rhythm check. */
export const MEASURE_MS = 30_000;
/** Finger must look right for this long before the clock starts (lets exposure and blood flow settle). */
const SETTLE_MS = 1_000;
/** A longer finger loss than this restarts the recording; shorter slips are bridged and penalise quality. */
const MAX_GAP_MS = 1_500;
const ESTIMATE_AFTER_MS = 10_000;
const ESTIMATE_EVERY_MS = 2_000;
const WAVE_MS = 8_000;
/** Offer to finish without a result after this many restarts. */
export const MAX_RESTARTS = 3;
/** Analysis canvas: a tiny frame is enough for a mean colour and keeps getImageData cheap. */
const CW = 40;
const CH = 30;

/** The short unit for seconds in this language ("s", "ث", "سیکنڈ"), from the browser's own locale data. */
const secondsUnit = (lang: string): string =>
  new Intl.NumberFormat(lang, { style: 'unit', unit: 'second', unitDisplay: 'narrow' })
    .formatToParts(1)
    .find((p) => p.type === 'unit')?.value ?? 's';

type Stage = 'starting' | 'place' | 'hold' | 'measuring' | 'done';

interface Run {
  stage: Stage;
  finger: FingerState;
  okSince: number;
  start: number;
  lastOk: number;
  inLoss: boolean;
  losses: number;
  restarts: number;
  lost: boolean;
  lastEstimate: number;
  samples: PpgSample[];
}

const newRun = (): Run => ({
  stage: 'starting',
  finger: 'dark',
  okSince: 0,
  start: 0,
  lastOk: 0,
  inLoss: false,
  losses: 0,
  restarts: 0,
  lost: false,
  lastEstimate: 0,
  samples: [],
});

/** Back camera at low resolution (we only need the mean colour), 30 fps. */
async function openCamera(): Promise<MediaStream | CamError> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'none';
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 30 },
      },
      audio: false,
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'none';
    return 'other';
  }
}

/** Image-capture extension (Chrome/Android); not in the standard DOM typings. */
type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean };
const torchSet = (on: boolean): TorchConstraint => ({ torch: on });

/** Turn on the flash (torch) where the browser exposes it (Chrome on Android). iOS Safari does not. */
async function enableTorch(track: MediaStreamTrack): Promise<boolean> {
  const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
  if (!caps.torch) return false;
  try {
    await track.applyConstraints({ advanced: [torchSet(true)] });
    return true;
  } catch {
    return false;
  }
}

function stopCamera(stream: MediaStream | null, torch: boolean): void {
  if (!stream) return;
  for (const track of stream.getVideoTracks()) {
    if (torch) track.applyConstraints({ advanced: [torchSet(false)] }).catch(() => undefined);
    track.stop();
  }
  for (const track of stream.getAudioTracks()) track.stop();
}

/**
 * Camera photoplethysmography: the fingertip covers the back camera and flash; each heartbeat changes how much
 * light the blood absorbs, so the mean red/green brightness of the frame pulses with the heart.
 * Frames are timed with requestVideoFrameCallback (capture time when available), falling back to rAF with
 * duplicate-frame rejection. Camera and torch are stopped when finished and on unmount.
 */
export function PulseMeasure({
  onDone,
  onFail,
  onCancel,
  onGiveUp,
}: {
  onDone: (r: Recording) => void;
  onFail: (e: CamError) => void;
  onCancel: () => void;
  onGiveUp: () => void;
}) {
  const t = useT('pulse');
  const { lang } = useSettings().settings;
  const videoRef = useRef<HTMLVideoElement>(null);
  const run = useRef<Run>(newRun());
  const callbacks = useRef({ onDone, onFail });
  useEffect(() => {
    callbacks.current = { onDone, onFail };
  });
  useWakeLock(true);

  const [stage, setStage] = useState<Stage>('starting');
  const [finger, setFinger] = useState<FingerState>('dark');
  const [lost, setLost] = useState(false);
  const [restarts, setRestarts] = useState(0);
  const [tick, setTick] = useState(0); // elapsed quarter-seconds while measuring
  const [estimate, setEstimate] = useState<number | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let torchOn = false;
    let vfcId = 0;
    let rafId = 0;
    let noFrameTimer = 0;
    let frames = 0;
    let clock: 'capture' | 'media' | 'now' | null = null;
    let lastT = -Infinity;
    let lastR = -1;
    let lastG = -1;
    const canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const useVfc = typeof video.requestVideoFrameCallback === 'function';
    const s = run.current;

    const publish = (now: number) => {
      setStage(s.stage);
      setFinger(s.finger);
      setLost(s.lost);
      setRestarts(s.restarts);
      setTick(s.stage === 'measuring' ? Math.min(MEASURE_MS / 250, Math.floor((now - s.start) / 250)) : 0);
    };

    const restart = () => {
      s.restarts++;
      s.stage = 'place';
      s.lost = true;
      s.samples = [];
      s.losses = 0;
      s.inLoss = false;
      setEstimate(null);
      buzz([60, 60, 60]);
    };

    const finish = () => {
      s.stage = 'done';
      cancelled = true;
      stopCamera(stream, torchOn);
      stream = null;
      buzz([150, 80, 150]);
      callbacks.current.onDone({ samples: s.samples, losses: s.losses });
    };

    const step = (now: number, st: FrameStats) => {
      const f = fingerCheck(st);
      const ok = f === 'ok';
      s.finger = f;
      switch (s.stage) {
        case 'starting':
        case 'place':
          s.stage = 'place';
          if (ok) {
            s.stage = 'hold';
            s.okSince = now;
          }
          break;
        case 'hold':
          if (!ok) s.stage = 'place';
          else if (now - s.okSince >= SETTLE_MS) {
            s.stage = 'measuring';
            s.lost = false;
            s.start = now;
            s.lastOk = now;
            s.lastEstimate = now;
            s.samples = [];
            s.losses = 0;
            s.inLoss = false;
            buzz(40);
          }
          break;
        case 'measuring':
          // A frame gap longer than MAX_GAP_MS (finger lifted, or the page was hidden) cannot be bridged.
          if (now - s.lastOk > MAX_GAP_MS) {
            restart();
            break;
          }
          if (ok) {
            if (s.inLoss) {
              s.losses++;
              s.inLoss = false;
            }
            s.lastOk = now;
            s.samples.push({ t: now - s.start, r: st.r, g: st.g });
          } else s.inLoss = true;
          if (now - s.start >= MEASURE_MS) {
            finish();
            return;
          }
          if (now - s.start >= ESTIMATE_AFTER_MS && now - s.lastEstimate >= ESTIMATE_EVERY_MS) {
            s.lastEstimate = now;
            const e = analysePpg(s.samples, { fingerLossEvents: s.losses });
            setEstimate(e.bpm == null ? null : Math.round(e.bpm));
          }
          break;
        case 'done':
          return;
      }
      publish(now);
    };

    const grab = (): FrameStats | null => {
      if (!ctx || video.readyState < 2 || !video.videoWidth) return null;
      ctx.drawImage(video, 0, 0, CW, CH);
      return frameStats(ctx.getImageData(0, 0, CW, CH).data);
    };

    const onVideoFrame = (now: number, meta: VideoFrameCallbackMetadata) => {
      if (cancelled) return;
      vfcId = video.requestVideoFrameCallback(onVideoFrame);
      const st = grab();
      if (!st) return;
      if (clock === null) clock = meta.captureTime ? 'capture' : meta.mediaTime > 0 ? 'media' : 'now';
      let ts = clock === 'capture' ? meta.captureTime! : clock === 'media' ? meta.mediaTime * 1000 : now;
      if (ts <= lastT) {
        // This browser's frame clock is not usable: switch to callback time (different time base → start over).
        clock = 'now';
        ts = now;
        if (s.stage === 'measuring' || s.stage === 'hold') s.stage = 'place';
      }
      lastT = ts;
      frames++;
      step(ts, st);
    };

    const onAnimationFrame = (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(onAnimationFrame);
      const st = grab();
      if (!st) return;
      // rAF runs at display rate (often 60 Hz) but the camera at ~30 fps: skip repeated frames.
      if (st.r === lastR && st.g === lastG) return;
      lastR = st.r;
      lastG = st.g;
      frames++;
      step(now, st);
    };

    void (async () => {
      const res = await openCamera();
      if (cancelled) {
        if (typeof res !== 'string') stopCamera(res, false);
        return;
      }
      if (typeof res === 'string') {
        callbacks.current.onFail(res);
        return;
      }
      stream = res;
      video.srcObject = res;
      try {
        await video.play();
      } catch {
        /* autoplay of a muted inline video is allowed; frames are still checked below */
      }
      if (cancelled) return;
      const track = res.getVideoTracks()[0];
      torchOn = track ? await enableTorch(track) : false;
      if (cancelled) {
        stopCamera(res, torchOn);
        return;
      }
      setTorch(torchOn);
      if (useVfc) vfcId = video.requestVideoFrameCallback(onVideoFrame);
      else rafId = requestAnimationFrame(onAnimationFrame);
      noFrameTimer = window.setTimeout(() => {
        if (!cancelled && frames === 0) {
          cancelled = true;
          stopCamera(stream, torchOn);
          stream = null;
          callbacks.current.onFail('other');
        }
      }, 6000);
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(noFrameTimer);
      if (vfcId && typeof video.cancelVideoFrameCallback === 'function') video.cancelVideoFrameCallback(vfcId);
      cancelAnimationFrame(rafId);
      stopCamera(stream, torchOn);
      stream = null;
      video.srcObject = null;
    };
  }, []);

  /** Live wave: last 8 s, band-passed; recomputed only when new samples arrived. */
  const waveCache = useRef<{ n: number; values: Float64Array }>({ n: -1, values: new Float64Array(0) });
  const getWave = useCallback(() => {
    const s = run.current;
    const n = s.samples.length;
    if (s.stage !== 'measuring' || n < PPG_FS) return { values: [] as number[] };
    if (Math.abs(n - waveCache.current.n) < 2) return { values: waveCache.current.values };
    const from = s.samples[n - 1].t - WAVE_MS;
    let i0 = n - 1;
    while (i0 > 0 && s.samples[i0 - 1].t >= from) i0--;
    const seg = s.samples.slice(i0);
    // Red is strongest through a fingertip unless the flash saturates it; then green carries the pulse.
    const redSaturated = seg.reduce((a, p) => a + p.r, 0) / seg.length > 248;
    const { wave } = ppgWaveform(
      seg.map((p) => p.t / 1000),
      seg.map((p) => (redSaturated ? p.g : p.r)),
    );
    waveCache.current = { n, values: wave };
    return { values: wave };
  }, []);

  const measuring = stage === 'measuring';
  const left = Math.max(0, Math.ceil((MEASURE_MS - tick * 250) / 1000));
  const headline =
    stage === 'starting'
      ? t('measure.starting')
      : measuring || stage === 'hold'
        ? t('measure.keep')
        : lost
          ? t('measure.lost')
          : t('measure.place');
  const hint = measuring
    ? finger === 'ok'
      ? t('measure.left', { s: left })
      : t('measure.slip')
    : stage === 'hold'
      ? t('measure.hold')
      : stage === 'place'
        ? t(`measure.${finger === 'ok' ? 'hold' : finger}`)
        : '';
  // Screen readers: announce the remaining time every 10 s, not every second.
  const srLeft = measuring ? t('measure.left', { s: Math.ceil(left / 10) * 10 }) : '';

  return (
    <div className="pulse-measure">
      {/* no picture here: the live instruction gets the room (and the timer ring stays above the fold) */}
      <Lead title={headline} speak={headline} />
      <Ring value={tick / (MEASURE_MS / 250)} size={248} tone={measuring && finger !== 'ok' ? 'urgent' : 'brand'}>
        <div className={`pulse-measure__inner${measuring ? ' pulse-measure__inner--on' : ''}`}>
          <video
            ref={videoRef}
            className="pulse-cam"
            muted
            playsInline
            autoPlay
            aria-label={t('measure.camAria')}
          />
          {measuring && (
            <p className="pulse-measure__time" aria-hidden="true">
              <span className="pulse-measure__secs">{left}</span>
              <small>{secondsUnit(lang)}</small>
            </p>
          )}
        </div>
      </Ring>
      <p className={`pulse-hint${measuring && finger !== 'ok' ? ' pulse-hint--warn' : ''}`}>{hint}</p>
      <p className="sr-only" aria-live="polite">
        {srLeft}
      </p>
      {measuring && (
        <Monitor
          kicker={t('measure.wave')}
          headline={
            <p className="pulse-estimate" aria-live="polite">
              {estimate != null ? t('measure.estimate', { bpm: estimate }) : t('measure.reading')}
            </p>
          }
        >
          <Wave getData={getWave} height={80} label={t('measure.wave')} />
        </Monitor>
      )}
      {torch === false && (
        <Callout tone="monitor" icon={<Lightbulb size={20} strokeWidth={STROKE} aria-hidden="true" />}>
          {t('measure.noTorch')}
        </Callout>
      )}
      <div className="pulse-actions">
        {restarts >= MAX_RESTARTS && (
          <>
            <p className="pulse-hint">{t('measure.hard')}</p>
            <Button block variant="secondary" onClick={onGiveUp}>
              {t('measure.giveUp')}
            </Button>
          </>
        )}
        <Button block variant="ghost" onClick={onCancel}>
          {t('measure.stop')}
        </Button>
      </div>
    </div>
  );
}

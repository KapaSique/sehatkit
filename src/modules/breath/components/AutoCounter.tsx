import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../../../i18n';
import { Button } from '../../../ui';
import { Monitor, Ring, Wave, buzz, useWakeLock } from '../../pulse/components/shared';
import { breathWaveform, estimateBreathRate, type BreathEstimate, type MotionSample } from '../logic/accel';
import { COUNT_MS } from '../logic/taps';

export type AutoFailure = 'nosensor' | 'denied';

/** Seconds to let the phone settle after the helper lets go. */
const SETTLE_MS = 5000;

type DmePermission = { requestPermission?: () => Promise<'granted' | 'denied' | 'default'> };

export const motionSupported = (): boolean => typeof window !== 'undefined' && 'DeviceMotionEvent' in window;

/**
 * iOS 13+ needs an explicit permission prompt, which must be triggered by a user gesture (call from a click).
 * Other platforms grant motion access without a prompt.
 */
export async function requestMotionPermission(): Promise<boolean> {
  const DME = (typeof window !== 'undefined' ? window.DeviceMotionEvent : undefined) as unknown as
    | DmePermission
    | undefined;
  if (!DME?.requestPermission) return true;
  try {
    return (await DME.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/**
 * Records accelerationIncludingGravity (~60 Hz) for one minute while the phone lies on the belly, shows the live
 * breathing wave, then estimates the rate. No vibration while recording (it would move the phone).
 */
export function AutoCounter({
  onDone,
  onFail,
  onCancel,
}: {
  onDone: (e: BreathEstimate) => void;
  onFail: (reason: AutoFailure) => void;
  onCancel: () => void;
}) {
  const t = useT('breath');
  const samples = useRef<MotionSample[]>([]);
  const began = useRef(performance.now());
  const recStart = useRef<number | null>(null);
  const gotEvent = useRef(false);
  const ended = useRef(false);
  const [now, setNow] = useState(() => performance.now());
  const callbacks = useRef({ onDone, onFail });
  useEffect(() => {
    callbacks.current = { onDone, onFail };
  });
  useWakeLock(true);

  useEffect(() => {
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      gotEvent.current = true;
      if (recStart.current == null) return;
      samples.current.push({ t: e.timeStamp || performance.now(), x: a.x, y: a.y, z: a.z });
    };
    window.addEventListener('devicemotion', onMotion);
    const id = window.setInterval(() => {
      if (ended.current) return;
      const ts = performance.now();
      setNow(ts);
      if (recStart.current == null) {
        if (ts - began.current > 2500 && !gotEvent.current) {
          ended.current = true;
          callbacks.current.onFail('nosensor');
        } else if (ts - began.current >= SETTLE_MS) {
          recStart.current = ts;
          samples.current = [];
        }
      } else if (ts - recStart.current >= COUNT_MS) {
        ended.current = true;
        buzz([200, 120, 200]);
        callbacks.current.onDone(estimateBreathRate(samples.current));
      }
    }, 200);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      window.clearInterval(id);
    };
  }, []);

  // Live wave of the last 10 s, recomputed ~10×/s (cheap: ≤ 600 samples).
  const cache = useRef<{ n: number; values: Float64Array }>({ n: -1, values: new Float64Array(0) });
  const getData = useCallback(() => {
    const s = samples.current;
    if (Math.abs(s.length - cache.current.n) >= 6) {
      const tEnd = s.length ? s[s.length - 1].t : 0;
      let i = s.length - 1;
      while (i > 0 && tEnd - s[i - 1].t <= 10_000) i--;
      cache.current = { n: s.length, values: breathWaveform(s.slice(Math.max(0, i))) };
    }
    return { values: cache.current.values };
  }, []);

  const recording = recStart.current != null;
  const settleLeft = Math.max(0, Math.ceil((SETTLE_MS - (now - began.current)) / 1000));
  const recElapsed = recording ? now - (recStart.current ?? now) : 0;
  const recLeft = Math.max(0, Math.ceil((COUNT_MS - recElapsed) / 1000));

  return (
    <div className="breath-counter">
      <Ring value={recording ? recElapsed / COUNT_MS : 0} size={200} stroke={12}>
        <span className="breath-auto__big" aria-hidden="true">
          {recording ? recLeft : settleLeft}
        </span>
      </Ring>
      <p className="breath-counter__time" role="status">
        {recording ? t('auto.rec', { s: recLeft }) : t('auto.settle', { s: settleLeft })}
      </p>
      <Monitor kicker={t('auto.wave')}>
        <Wave getData={getData} height={100} label={t('auto.wave')} />
      </Monitor>
      <Button variant="ghost" block onClick={onCancel}>
        {t('common:cancel')}
      </Button>
    </div>
  );
}

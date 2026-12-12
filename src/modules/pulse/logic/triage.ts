import type { Status } from '../../../core/types';
import { MIN_QUALITY } from './ppg';

/**
 * Resting heart-rate triage.
 * Adults (and teenagers ≥ 13 y, or unknown age):
 *   - AHA: normal resting rate 60–100 bpm; 50–59 is common in fit/healthy people → pass 50–100.
 *   - 40–49 or 101–120 → monitor (athletes, caffeine, stress, fever, dehydration).
 *   - < 40 or > 120 at rest → refer (WHO/ESC: sustained resting tachycardia/bradycardia needs assessment).
 *   - Chest pain, fainting or marked breathlessness are red-flag symptoms in their own right (ESC/AHA syncope and
 *     acute-coronary-syndrome guidance): → urgent at ANY rate, even a normal one or none at all. The summary then
 *     says so explicitly instead of "normal at rest".
 * Children (age-specific resting ranges, cf. WHO Pocket Book of Hospital Care for Children / Fleming et al.,
 * Lancet 2011 centile charts): < 1 y 100–160, 1–5 y 80–140, 6–12 y 70–120; ±10 bpm around → monitor.
 * Without rest a fast rate is only partly interpretable (activity raises it): up to 30 bpm above the age group's
 * upper monitor limit → monitor + re-measure after 5 minutes of rest; more than that (adult > 150) → refer, since
 * ordinary activity in daily life rarely explains it. Slow rates are judged the same with or without rest
 * (activity should raise, not lower, the rate).
 */

/** Extra bpm tolerated above the upper monitor limit when the person was not resting. */
export const NOT_RESTING_MARGIN = 30;

export interface HrRange {
  group: 'infant' | 'child' | 'school' | 'adult';
  passLo: number;
  passHi: number;
  monLo: number;
  monHi: number;
}

export function heartRateRange(ageYears?: number): HrRange {
  if (ageYears !== undefined && ageYears < 1) return { group: 'infant', passLo: 100, passHi: 160, monLo: 90, monHi: 170 };
  if (ageYears !== undefined && ageYears <= 5) return { group: 'child', passLo: 80, passHi: 140, monLo: 70, monHi: 150 };
  if (ageYears !== undefined && ageYears <= 12) return { group: 'school', passLo: 70, passHi: 120, monLo: 60, monHi: 130 };
  return { group: 'adult', passLo: 50, passHi: 100, monLo: 40, monHi: 120 };
}

export interface PulseInput {
  bpm: number | null;
  /** Signal-quality index 0–100. */
  quality: number;
  irregular: boolean;
  /** Sitting quietly for 5 minutes before measuring. */
  resting: boolean;
  /** Chest pain, fainting or breathlessness right now. */
  symptoms: boolean;
  ageYears?: number;
}

export interface PulseTriage {
  status: Status;
  summary: string;
  advice: string[];
  range: HrRange;
}

const ORDER: Status[] = ['pass', 'monitor', 'refer', 'urgent'];
const worse = (a: Status, b: Status): Status => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

export function triagePulse(i: PulseInput): PulseTriage {
  const range = heartRateRange(i.ageYears);
  if (i.bpm == null || i.quality < MIN_QUALITY) {
    // Warning symptoms are urgent whether or not the camera could read a rate.
    if (i.symptoms) {
      return {
        status: 'urgent',
        summary: 'result.symptoms',
        advice: ['advice.symptomsNoReading', ...(i.irregular ? ['advice.irregular'] : [])],
        range,
      };
    }
    // The two rate estimates can disagree precisely because the rhythm is irregular: when the individual beats
    // were clean but irregular, refer even without a reliable rate.
    if (i.irregular) {
      return { status: 'refer', summary: 'result.irregularNoRate', advice: ['advice.irregular'], range };
    }
    return {
      status: 'inconclusive',
      summary: 'result.poor',
      advice: ['tip.warm', 'tip.press', 'tip.light', 'tip.still'],
      range,
    };
  }
  const bpm = Math.round(i.bpm);
  let status: Status;
  let summary: string;
  const advice: string[] = [];

  if (bpm >= range.passLo && bpm <= range.passHi) {
    status = 'pass';
    summary = 'result.normal';
    advice.push('advice.normal');
  } else if (bpm < range.passLo) {
    if (bpm >= range.monLo) {
      status = 'monitor';
      summary = 'result.slightLow';
      advice.push('advice.lowFit');
    } else {
      status = 'refer';
      summary = 'result.low';
      advice.push('advice.lowRefer');
    }
  } else if (!i.resting) {
    if (bpm > range.monHi + NOT_RESTING_MARGIN) {
      status = 'refer';
      summary = 'result.highNotResting';
      advice.push('advice.highRefer', 'advice.restAgain');
    } else {
      status = 'monitor';
      summary = 'result.notResting';
      advice.push('advice.restAgain');
    }
  } else if (bpm <= range.monHi) {
    status = 'monitor';
    summary = 'result.slightHigh';
    advice.push('advice.highCauses', 'advice.restAgain');
  } else {
    status = 'refer';
    summary = 'result.high';
    advice.push('advice.highRefer');
  }

  if (i.symptoms) {
    // Red-flag symptoms → urgent at any rate. Keep the rate-specific advice only when the rate itself is abnormal
    // enough to refer; "normal" / "rest and re-measure" advice would be false reassurance here.
    summary = status === 'refer' ? 'result.urgent' : 'result.symptoms';
    const rateAdvice = status === 'refer' ? advice.filter((a) => a !== 'advice.restAgain') : [];
    advice.length = 0;
    advice.push('advice.urgentNow', ...rateAdvice);
    status = 'urgent';
  }

  if (i.irregular) {
    status = worse(status, 'refer');
    if (summary === 'result.normal') summary = 'result.irregular';
    advice.push('advice.irregular');
  }
  return { status, summary, advice, range };
}

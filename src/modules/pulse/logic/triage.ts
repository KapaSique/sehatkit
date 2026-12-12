import type { Status } from '../../../core/types';
import { MIN_QUALITY } from './ppg';

/**
 * Resting heart-rate triage.
 * Adults (and teenagers ≥ 13 y, or unknown age):
 *   - AHA: normal resting rate 60–100 bpm; 50–59 is common in fit/healthy people → pass 50–100.
 *   - 40–49 or 101–120 → monitor (athletes, caffeine, stress, fever, dehydration).
 *   - < 40 or > 120 at rest → refer (WHO/ESC: sustained resting tachycardia/bradycardia needs assessment).
 *   - > 150 at rest with chest pain, fainting or breathlessness → urgent (ESC/AHA tachyarrhythmia red flags).
 *     We go further and make ANY refer-level rate + symptoms urgent, and symptoms with a normal rate a referral.
 * Children (age-specific resting ranges, cf. WHO Pocket Book of Hospital Care for Children / Fleming et al.,
 * Lancet 2011 centile charts): < 1 y 100–160, 1–5 y 80–140, 6–12 y 70–120; ±10 bpm around → monitor.
 * A fast rate measured without rest is not interpreted (re-measure after 5 minutes of rest).
 */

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
    // The two rate estimates can disagree precisely because the rhythm is irregular: when the individual beats
    // were clean but irregular, refer even without a reliable rate.
    if (i.irregular) {
      return {
        status: i.symptoms ? 'urgent' : 'refer',
        summary: 'result.irregularNoRate',
        advice: [...(i.symptoms ? ['advice.urgentNow'] : []), 'advice.irregular'],
        range,
      };
    }
    return {
      status: 'inconclusive',
      summary: 'result.poor',
      advice: [...(i.symptoms ? ['advice.symptomsNoReading'] : []), 'tip.warm', 'tip.press', 'tip.light', 'tip.still'],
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
  } else if (!i.resting && !i.symptoms) {
    status = 'monitor';
    summary = 'result.notResting';
    advice.push('advice.restAgain');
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
    if (status === 'refer') {
      status = 'urgent';
      summary = 'result.urgent';
      advice.unshift('advice.urgentNow');
    } else {
      status = worse(status, 'refer');
      advice.unshift('advice.symptoms');
    }
  }

  if (i.irregular) {
    status = worse(status, 'refer');
    if (summary === 'result.normal') summary = 'result.irregular';
    advice.push('advice.irregular');
  }
  return { status, summary, advice, range };
}

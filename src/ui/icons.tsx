import {
  BookOpen,
  Camera,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Clock,
  CreditCard,
  Ear,
  Headphones,
  HeartPulse,
  Palette,
  ScanEye,
  Sun,
  TriangleAlert,
  Users,
  VolumeX,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { Need, Status, TestId } from '../core/types';

/** One line-icon family for the whole app (Lucide, 1.75 stroke); emoji are kept out of the chrome. */
export const STROKE = 1.75;

export const MODULE_ICON: Record<TestId, LucideIcon> = {
  vision: ScanEye,
  near: BookOpen,
  hearing: Ear,
  color: Palette,
  breath: Wind,
  pulse: HeartPulse,
};

/** Astryx colour family per check: a quiet tint behind its icon, so the six checks are told apart at a glance. */
export const MODULE_TINT: Record<TestId, 'teal' | 'cyan' | 'orange' | 'purple' | 'blue' | 'red'> = {
  vision: 'teal',
  near: 'cyan',
  hearing: 'orange',
  color: 'purple',
  breath: 'blue',
  pulse: 'red',
};

export const NEED_ICON: Record<Need, LucideIcon> = {
  headphones: Headphones,
  camera: Camera,
  card: CreditCard,
  quiet: VolumeX,
  helper: Users,
  light: Sun,
};

export const TIME_ICON = Clock;

export const STATUS_ICON: Record<Status, LucideIcon> = {
  pass: CircleCheck,
  monitor: CircleHelp,
  refer: TriangleAlert,
  urgent: CircleAlert,
  inconclusive: CircleHelp,
};

/** Astryx Token colour for each screening status. */
export const STATUS_COLOR: Record<Status, 'green' | 'yellow' | 'orange' | 'red' | 'gray'> = {
  pass: 'green',
  monitor: 'yellow',
  refer: 'orange',
  urgent: 'red',
  inconclusive: 'gray',
};

export function ModuleIcon({ id, size = 24 }: { id: TestId; size?: number }) {
  const Glyph = MODULE_ICON[id];
  return <Glyph size={size} strokeWidth={STROKE} aria-hidden="true" focusable="false" />;
}

import {
  BookOpen,
  Camera,
  CircleCheck,
  Clock,
  CreditCard,
  Ear,
  Eye,
  Headphones,
  HeartPulse,
  OctagonAlert,
  Palette,
  RotateCcw,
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

export const NEED_ICON: Record<Need, LucideIcon> = {
  headphones: Headphones,
  camera: Camera,
  card: CreditCard,
  quiet: VolumeX,
  helper: Users,
  light: Sun,
};

export const TIME_ICON = Clock;

/** One shape per status (with its word and colour): check · eye · triangle · octagon · redo. */
export const STATUS_ICON: Record<Status, LucideIcon> = {
  pass: CircleCheck,
  monitor: Eye,
  refer: TriangleAlert,
  urgent: OctagonAlert,
  inconclusive: RotateCcw,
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

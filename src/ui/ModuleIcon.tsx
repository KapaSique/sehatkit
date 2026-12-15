import type { TestId } from '../core/types';
import { MODULE_ICON, STROKE } from './icons';

export function ModuleIcon({ id, size = 24 }: { id: TestId; size?: number }) {
  const Glyph = MODULE_ICON[id];
  return <Glyph size={size} strokeWidth={STROKE} aria-hidden="true" focusable="false" />;
}

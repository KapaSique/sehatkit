import type { ScreeningModule, TestId } from '../core/types';
import { registerStrings } from '../i18n';
import { visionModule, nearModule } from './vision';
import { hearingModule } from './hearing';
import { colorModule } from './color';
import { pulseModule } from './pulse';
import { breathModule } from './breath';

/** Order = order of tiles on the home screen. */
export const MODULES: ScreeningModule[] = [
  visionModule,
  nearModule,
  hearingModule,
  colorModule,
  breathModule,
  pulseModule,
];

for (const m of MODULES) registerStrings(m.ns, m.strings);

export function getModule(id: string | undefined): ScreeningModule | undefined {
  return MODULES.find((m) => m.id === (id as TestId));
}

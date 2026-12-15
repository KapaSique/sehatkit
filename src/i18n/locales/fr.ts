import type { Locale } from '..';
import breath from '../../modules/breath/strings/fr';
import color from '../../modules/color/strings/fr';
import hearing from '../../modules/hearing/strings/fr';
import pulse from '../../modules/pulse/strings/fr';
import near from '../../modules/vision/strings/near/fr';
import vision from '../../modules/vision/strings/vision/fr';
import common from '../common/fr';

/** French: one chunk with every namespace, loaded when the language is picked. */
export default { common, vision, near, hearing, color, breath, pulse } satisfies Locale;

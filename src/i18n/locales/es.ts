import type { Locale } from '..';
import breath from '../../modules/breath/strings/es';
import color from '../../modules/color/strings/es';
import hearing from '../../modules/hearing/strings/es';
import pulse from '../../modules/pulse/strings/es';
import near from '../../modules/vision/strings/near/es';
import vision from '../../modules/vision/strings/vision/es';
import common from '../common/es';

/** Spanish: one chunk with every namespace, loaded when the language is picked. */
export default { common, vision, near, hearing, color, breath, pulse } satisfies Locale;

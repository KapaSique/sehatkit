import type { Locale } from '..';
import breath from '../../modules/breath/strings/sw';
import color from '../../modules/color/strings/sw';
import hearing from '../../modules/hearing/strings/sw';
import pulse from '../../modules/pulse/strings/sw';
import near from '../../modules/vision/strings/near/sw';
import vision from '../../modules/vision/strings/vision/sw';
import common from '../common/sw';

/** Swahili: one chunk with every namespace, loaded when the language is picked. */
export default { common, vision, near, hearing, color, breath, pulse } satisfies Locale;

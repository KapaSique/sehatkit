import type { Locale } from '..';
import breath from '../../modules/breath/strings/hi';
import color from '../../modules/color/strings/hi';
import hearing from '../../modules/hearing/strings/hi';
import pulse from '../../modules/pulse/strings/hi';
import near from '../../modules/vision/strings/near/hi';
import vision from '../../modules/vision/strings/vision/hi';
import common from '../common/hi';

/** Hindi: one chunk with every namespace, loaded when the language is picked. */
export default { common, vision, near, hearing, color, breath, pulse } satisfies Locale;

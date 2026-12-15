import type { Locale } from '..';
import breath from '../../modules/breath/strings/ar';
import color from '../../modules/color/strings/ar';
import hearing from '../../modules/hearing/strings/ar';
import pulse from '../../modules/pulse/strings/ar';
import near from '../../modules/vision/strings/near/ar';
import vision from '../../modules/vision/strings/vision/ar';
import common from '../common/ar';

/** Arabic: one chunk with every namespace, loaded when the language is picked. */
export default { common, vision, near, hearing, color, breath, pulse } satisfies Locale;

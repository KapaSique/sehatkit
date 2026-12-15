import type { Locale } from '..';
import breath from '../../modules/breath/strings/ur';
import color from '../../modules/color/strings/ur';
import hearing from '../../modules/hearing/strings/ur';
import pulse from '../../modules/pulse/strings/ur';
import near from '../../modules/vision/strings/near/ur';
import vision from '../../modules/vision/strings/vision/ur';
import common from '../common/ur';

/** Urdu: one chunk with every namespace, loaded when the language is picked. */
export default { common, vision, near, hearing, color, breath, pulse } satisfies Locale;

import type { Dict } from '../../../core/types';

/** Colour-vision strings (namespace "color"). English is the source. */
const en: Dict = {
  title: 'Colour vision',
  blurb: 'Find out if you see colours differently (colour blindness).',
  'intro.heading': 'Do you see colours like most people?',
  'intro.why':
    'About 1 in 12 boys and men, and 1 in 200 girls and women, see some colours differently. Many never find out. Knowing helps at school, at work and for safety. A change in colour vision can also be an early sign of eye disease or diabetes.',
  'intro.how': 'You will see about 9 pictures made of coloured dots. Each picture hides a number. Tap the number you see.',
  'intro.sampleAria': 'Example picture made of dots, with the number 5',
  calibration:
    'Phone screens are not colour-checked, so this test can only give a hint. A health worker can confirm it with printed test plates.',
  'setup.heading': 'Get ready',
  'setup.bright': 'Turn the screen brightness up high.',
  'setup.night': 'Turn off night mode, blue-light filter or reading mode. They change colours.',
  'setup.light': 'Sit in daylight or a bright room. No coloured lights.',
  'setup.glasses': 'Wear your glasses if you have them.',
  'setup.distance': 'Hold the phone at arm’s length, straight in front of you.',
  'setup.answer': 'Tap the number you see. If you see no number, tap “I see no number”. Do not guess.',
  'setup.go': 'Start the test',
  'plate.count': 'Picture {n} of {total}',
  'plate.aria': 'Dot picture {n}',
  'plate.ask': 'Which number do you see?',
  'plate.digit': 'Number {d}',
  'plate.none': 'I see no number',
  'result.heading': 'Your result',
  'result.normal': 'You read enough of the colour pictures. Your colour vision looks normal.',
  'result.protan':
    'You missed several red-green pictures. You may have red-green colour blindness (red-weak type, “protan”).',
  'result.deutan':
    'You missed several red-green pictures. You may have red-green colour blindness (green-weak type, “deutan”).',
  'result.rg': 'You missed several red-green pictures. You may have red-green colour blindness.',
  'result.tritan':
    'You missed the blue-yellow pictures. This can be a sign of an eye problem. Please see a health worker.',
  'result.both': 'You missed red-green and blue-yellow pictures. Please see a health worker for an eye check.',
  'result.inconclusive':
    'You could not read the first picture, which almost everyone can see. The screen or the light may be the problem.',
  'advice.normal': 'No action needed. You can test again any time.',
  'advice.calibration': 'Phone screens are not colour-checked: this result is only a hint, not a diagnosis.',
  'advice.rgCommon':
    'Red-green colour blindness is common and usually present from birth. It does not get worse and is not an illness. There is no cure, but it is easy to live with.',
  'advice.rgSchool': 'Tell the teacher. Use labels or patterns, not only colours (maps, charts, coloured pens).',
  'advice.rgSafety': 'Learn traffic lights by position: red is on top, green is at the bottom.',
  'advice.rgCareers':
    'Some jobs need full colour vision (pilot, electrician, some driving and army jobs). Check before choosing training.',
  'advice.confirm': 'A health worker or eye clinic can confirm this with a printed test.',
  'advice.tritanRefer': 'See a health worker or eye clinic in the next few weeks for an eye check.',
  'advice.tritanCauses':
    'In adults, blue-yellow problems can come from diabetes, glaucoma, cataract or some medicines. Some of these can be treated.',
  'advice.screen': 'Turn the brightness up, turn off night mode, and use good daylight.',
  'advice.retry': 'Then try the test again.',
  'rv.rg': 'Red-green pictures: {n} of {total} missed',
  'rv.by': 'Blue-yellow pictures: {n} of {total} missed',
  'rv.byMissed': 'Blue-yellow pictures missed: {n}',
  'rv.type.p': 'Pattern: red-weak (protan)',
  'rv.type.d': 'Pattern: green-weak (deutan)',
  'rv.type.t': 'Pattern: blue-yellow (tritan)',
  'rv.notDone': 'Test not completed: the first picture could not be read.',
  'metric.ty': 'Colour vision',
  'metric.ty.n': 'normal',
  'metric.ty.p': 'protan tendency (red-weak)',
  'metric.ty.d': 'deutan tendency (green-weak)',
  'metric.ty.t': 'tritan tendency (blue-yellow)',
  'metric.e': 'Red–green plates missed',
  'metric.e.unit': '{v} of 6',
  'metric.t': 'Blue–yellow plates missed',
};

export default en;

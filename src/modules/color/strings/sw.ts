import type { Dict } from '../../../core/types';

const sw: Dict = {
  title: 'Kuona rangi',
  blurb: 'Jua kama unaona rangi kwa njia tofauti (upofu wa rangi).',
  'intro.heading': 'Je, unaona rangi kama watu wengi?',
  'intro.why':
    'Karibu mvulana au mwanamume 1 kati ya 12, na msichana au mwanamke 1 kati ya 200, huona baadhi ya rangi kwa njia tofauti. Wengi hawajui kamwe. Kujua kunasaidia shuleni, kazini na kwa usalama. Mabadiliko katika kuona rangi pia yanaweza kuwa dalili ya mapema ya ugonjwa wa macho au kisukari.',
  'intro.how': 'Utaona picha karibu 9 zilizotengenezwa kwa vitone vya rangi. Kila picha ina namba iliyofichwa. Gusa namba unayoiona.',
  'intro.sampleAria': 'Picha ya mfano ya vitone, yenye namba 5',
  calibration:
    'Skrini za simu hazijarekebishwa rangi, kwa hiyo kipimo hiki kinatoa dalili tu. Mhudumu wa afya anaweza kuthibitisha kwa kadi za kipimo zilizochapishwa.',
  'setup.heading': 'Jiandae',
  'setup.bright': 'Ongeza mwanga wa skrini hadi juu kabisa.',
  'setup.night': 'Zima hali ya usiku, kichujio cha mwanga wa bluu au hali ya kusoma. Vinabadilisha rangi.',
  'setup.light': 'Kaa kwenye mwanga wa mchana au chumba chenye mwanga mwingi. Bila taa za rangi.',
  'setup.glasses': 'Vaa miwani yako kama unayo.',
  'setup.distance': 'Shika simu urefu wa mkono, moja kwa moja mbele yako.',
  'setup.answer': 'Gusa namba unayoiona. Kama huoni namba yoyote, gusa “Sioni namba yoyote”. Usibahatishe.',
  'setup.go': 'Anza kipimo',
  'plate.count': 'Picha {n} kati ya {total}',
  'plate.aria': 'Picha ya vitone {n}',
  'plate.ask': 'Unaona namba gani?',
  'plate.digit': 'Namba {d}',
  'plate.none': 'Sioni namba yoyote',
  'result.heading': 'Matokeo yako',
  'result.normal': 'Umesoma picha za rangi za kutosha. Uonaji wako wa rangi unaonekana wa kawaida.',
  'result.protan':
    'Umekosa picha kadhaa za nyekundu-kijani. Huenda una upofu wa rangi nyekundu-kijani (aina ya nyekundu dhaifu, “protan”).',
  'result.deutan':
    'Umekosa picha kadhaa za nyekundu-kijani. Huenda una upofu wa rangi nyekundu-kijani (aina ya kijani dhaifu, “deutan”).',
  'result.rg': 'Umekosa picha kadhaa za nyekundu-kijani. Huenda una upofu wa rangi nyekundu-kijani.',
  'result.tritan':
    'Umekosa picha za bluu-njano. Hii inaweza kuwa dalili ya tatizo la macho. Tafadhali muone mhudumu wa afya.',
  'result.both': 'Umekosa picha za nyekundu-kijani na bluu-njano. Muone mhudumu wa afya kwa uchunguzi wa macho.',
  'result.inconclusive': 'Hukuweza kusoma picha ya kwanza, ambayo karibu kila mtu huiona. Huenda tatizo ni skrini au mwanga.',
  'advice.normal': 'Hakuna haja ya kufanya chochote. Unaweza kurudia kipimo wakati wowote.',
  'advice.calibration': 'Skrini za simu hazijarekebishwa rangi: matokeo haya ni dalili tu, si utambuzi.',
  'advice.rgCommon':
    'Upofu wa rangi nyekundu-kijani ni wa kawaida na mara nyingi upo tangu kuzaliwa. Hauzidi na si ugonjwa. Hauna tiba, lakini ni rahisi kuishi nao.',
  'advice.rgSchool': 'Mwambie mwalimu. Tumia maandishi au alama, si rangi peke yake (ramani, chati, kalamu za rangi).',
  'advice.rgSafety': 'Jifunze taa za barabarani kwa mahali: nyekundu iko juu, kijani iko chini.',
  'advice.rgCareers':
    'Kazi kadhaa zinahitaji kuona rangi zote vizuri (rubani, fundi umeme, baadhi ya kazi za udereva na jeshi). Uliza kabla ya kuchagua mafunzo.',
  'advice.confirm': 'Mhudumu wa afya au kliniki ya macho anaweza kuthibitisha kwa kipimo kilichochapishwa.',
  'advice.tritanRefer': 'Muone mhudumu wa afya au kliniki ya macho katika wiki chache zijazo kwa uchunguzi wa macho.',
  'advice.tritanCauses':
    'Kwa watu wazima, matatizo ya bluu-njano yanaweza kutokana na kisukari, glakoma, mtoto wa jicho au baadhi ya dawa. Baadhi yanatibika.',
  'advice.screen': 'Ongeza mwanga, zima hali ya usiku na tumia mwanga mzuri wa mchana.',
  'advice.retry': 'Kisha rudia kipimo.',
  'rv.rg': 'Picha za nyekundu-kijani: umekosa {n} kati ya {total}',
  'rv.by': 'Picha za bluu-njano: umekosa {n} kati ya {total}',
  'rv.byMissed': 'Picha za bluu-njano ulizokosa: {n}',
  'rv.type.p': 'Aina: nyekundu dhaifu (protan)',
  'rv.type.d': 'Aina: kijani dhaifu (deutan)',
  'rv.type.t': 'Aina: bluu-njano (tritan)',
  'rv.notDone': 'Kipimo hakikukamilika: picha ya kwanza haikusomeka.',
  'metric.ty': 'Kuona rangi',
  'metric.ty.n': 'kawaida',
  'metric.ty.p': 'mwelekeo wa protan (nyekundu dhaifu)',
  'metric.ty.d': 'mwelekeo wa deutan (kijani dhaifu)',
  'metric.ty.t': 'mwelekeo wa tritan (bluu-njano)',
  'metric.e': 'Picha za nyekundu-kijani zilizokosekana',
  'metric.e.unit': '{v} kati ya 6',
  'metric.t': 'Picha za bluu-njano zilizokosekana',
};

export default sw;

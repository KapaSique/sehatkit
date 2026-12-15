import { MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Text } from '@astryxdesign/core/Text';
import type { TestResult } from '../../../core/types';
import { useFormatNumber, useT } from '../../../i18n';
import { Facts } from '../../../ui/Facts';
import { decodeQuick, decodeThresholds } from '../logic/metrics';
import { WHO_GRADES } from '../logic/grading';
import { Audiogram } from './Audiogram';
import { QuickGrid } from './QuickGrid';
// The results page shows this view without ever loading the test screen, so it brings its own styles.
import '../hearing.css';

/**
 * Compact view for the shared results screen, rebuilt only from the (QR-sized) metrics:
 * audiogram for the full check, heard/missed grid for the quick screen.
 */
export function HearingResultView({ result }: { result: TestResult }) {
  const t = useT('hearing');
  const fmt = useFormatNumber();
  const m = result.metrics;

  // per-frequency strings can be dropped (whole) from a size-limited QR referral: then no empty chart is drawn
  const hasDetail = m.rt !== undefined || m.lt !== undefined;
  if (m.m === 'f') {
    const g = typeof m.g === 'number' ? WHO_GRADES[m.g]?.grade : undefined;
    return (
      <div className="hearing-rv">
        {hasDetail && <Audiogram R={decodeThresholds(m.rt)} L={decodeThresholds(m.lt)} compact />}
        {typeof m.r === 'number' && typeof m.l === 'number' && (
          <>
            <Text as="p" type="supporting" color="secondary" display="block" hasTabularNumbers>
              {t('result.avgShort', { r: fmt(m.r), l: fmt(m.l) })}
            </Text>
            {g && (
              // WHO grades the better ear: the label says so, because the advice can come from the other one.
              <Facts labelWidth="46%">
                <MetadataListItem label={t('result.gradeLabel')}>
                  <Text weight="semibold">{t(`grade.${g}`)}</Text>
                </MetadataListItem>
              </Facts>
            )}
          </>
        )}
      </div>
    );
  }
  if (m.m === 'q' && hasDetail) {
    return (
      <div className="hearing-rv">
        <QuickGrid R={decodeQuick(m.rt)} L={decodeQuick(m.lt)} compact />
      </div>
    );
  }
  return null;
}

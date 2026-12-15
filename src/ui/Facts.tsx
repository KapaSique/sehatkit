import type { ReactNode } from 'react';
import { MetadataList } from '@astryxdesign/core/MetadataList';
import { useSettings } from '../core/settings';

/**
 * Label/value pairs under a result. In large text the label goes above its value: side by side on a
 * narrow phone, the value column would shrink to a letter per line.
 */
export function Facts({ className, labelWidth, children }: { className?: string; labelWidth?: string; children: ReactNode }) {
  const { settings } = useSettings();
  return (
    <MetadataList
      className={className}
      label={settings.textSize === 'large' ? { position: 'top' } : { position: 'start', width: labelWidth }}
    >
      {children}
    </MetadataList>
  );
}

import { useT } from '../../../i18n';
import { QUICK_FREQS, type Ear } from '../logic/constants';

/** Quick-screen result: per ear × frequency, heard (✓) or missed (✗) — symbol + word, never colour alone. */
export function QuickGrid({ R, L, compact }: { R: Record<number, boolean>; L: Record<number, boolean>; compact?: boolean }) {
  const t = useT('hearing');
  const rows: { ear: Ear; data: Record<number, boolean> }[] = [
    { ear: 'R', data: R },
    { ear: 'L', data: L },
  ];
  return (
    <table className={`hearing-grid ${compact ? 'hearing-grid--compact' : ''}`}>
      <caption className={compact ? 'sr-only' : 'hearing-grid__caption'}>{t('result.quickGrid')}</caption>
      <thead>
        <tr>
          <td />
          {QUICK_FREQS.map((f) => (
            <th key={f} scope="col">
              {f} Hz
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ ear, data }) => (
          <tr key={ear}>
            <th scope="row">
              <span className={`hearing-earmark hearing-earmark--${ear}`} aria-hidden="true">
                {ear === 'R' ? 'O' : 'X'}
              </span>{' '}
              {t(`test.ear.${ear}`)}
            </th>
            {QUICK_FREQS.map((f) => {
              const v = data[f];
              const cls = v === undefined ? 'is-none' : v ? 'is-heard' : 'is-missed';
              const word = v === undefined ? '—' : t(v ? 'result.heard' : 'result.missed');
              return (
                <td key={f} className={cls}>
                  <span aria-hidden="true">{v === undefined ? '—' : v ? '✓' : '✗'}</span>
                  <span className={compact ? 'sr-only' : 'hearing-grid__word'}>{word}</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import { useMemo, useState, type CSSProperties } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { ClipboardList, Download, Eye, Info, MapPin, Plus, Search, SearchX, Trash2, TriangleAlert } from 'lucide-react';
import { EXAMPLE, navigate } from '../../core/router';
import { useSettings } from '../../core/settings';
import { deleteScreening, openScreening, useRegister } from '../../core/store';
import type { Screening, Status, TestId } from '../../core/types';
import { useT } from '../../i18n';
import { MODULES } from '../../modules/registry';
import { Callout, Screen, StatusBadge } from '../../ui';
import { STATUS_ICON, STROKE } from '../../ui/icons';
import { ModuleIcon } from '../../ui/ModuleIcon';
import { startNextPerson } from '../actions';
import { ConfirmSheet } from '../sheets';
import { formatDate, joinParts, personParts, useLang } from '../format';
import { toast } from '../toast';
import { screeningWorst } from '../triage';
import { registerToCsv, UTF8_BOM } from './csv';
import { computeStats, filterScreenings, placeKey, STATUSES, type StatusCounts } from './stats';
import './register.css';

const TEST_IDS: TestId[] = MODULES.map((m) => m.id);

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

/** Selector values: '' would read as "nothing selected", so places carry a prefix. */
const ALL_PLACES = '*';
const placeValue = (key: string) => `p:${key}`;

/** Community health worker register: everyone screened on this phone, with simple stats and CSV export. */
export function Register() {
  const t = useT();
  const lang = useLang();
  const { settings } = useSettings();
  const register = useRegister();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [place, setPlace] = useState<string | undefined>(undefined);
  const [toDelete, setToDelete] = useState<Screening | null>(null);

  const stats = useMemo(() => computeStats(register, TEST_IDS), [register]);
  const list = useMemo(() => filterScreenings(register, { query, status, place }), [register, query, status, place]);
  /** People by their overall (worst) result, for the summary bar. */
  const overall = useMemo(() => {
    const c: StatusCounts = { pass: 0, monitor: 0, refer: 0, urgent: 0, inconclusive: 0 };
    for (const s of register) {
      const w = screeningWorst(s);
      if (w) c[w]++;
    }
    return c;
  }, [register]);

  const exportCsv = () => {
    const csv = registerToCsv(register, TEST_IDS);
    const blob = new Blob([UTF8_BOM, csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sehatkit-register-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t('chw.exported'));
  };

  const lastPlace = register[0]?.person.place;
  const showPlaces = stats.perPlace.length > 1 || !!stats.perPlace[0]?.place;

  return (
    <Screen
      title={t('chw.title')}
      back="/"
      footer={
        <HStack gap={2} wrap="wrap" className="sk-reg-actions">
          <Button label={t('home.chw.next')} variant="primary" size="lg" icon={<Plus {...glyph} />} onClick={() => startNextPerson(lastPlace)} />
          <Button label={t('chw.export')} variant="secondary" size="lg" icon={<Download {...glyph} />} isDisabled={!register.length} onClick={exportCsv} />
        </HStack>
      }
    >
      {!settings.chw && (
        <Callout icon={<Info {...glyph} />}>
          <Text color="secondary">{t('chw.offHint')}</Text>
        </Callout>
      )}

      {register.length === 0 ? (
        <Card variant="transparent" padding={6} className="sk-reg-empty">
          <EmptyState
            headingLevel={2}
            icon={
              <span className="sk-reg-empty__icon">
                <ClipboardList size={26} strokeWidth={STROKE} aria-hidden="true" />
              </span>
            }
            title={t('chw.empty')}
            description={t('chw.emptyHint')}
            actions={<Button label={t('sample.open')} variant="secondary" icon={<Eye {...glyph} />} onClick={() => navigate(`/r/${EXAMPLE}`)} />}
          />
        </Card>
      ) : (
        <Grid columns={{ minWidth: 420, max: 2 }} gap={6} className="sk-reg">
          <VStack gap={6} className="sk-reg__side">
            <Summary people={stats.people} needReferral={stats.needReferral} referralPct={stats.referralPct} overall={overall} />

            <section aria-labelledby="chw-bytest">
              <VStack gap={3}>
                <Heading level={2} {...({ id: 'chw-bytest' } as object)}>
                  {t('chw.byTest')}
                </Heading>
                <Card padding={4}>
                  <StatusChart perTest={stats.perTest} people={stats.people} />
                </Card>
              </VStack>
            </section>

            {showPlaces && (
              <section aria-labelledby="chw-byplace">
                <VStack gap={3}>
                  <Heading level={2} {...({ id: 'chw-byplace' } as object)}>
                    {t('chw.byPlace')}
                  </Heading>
                  <Card padding={0} className="sk-reg-panel">
                    <List hasDividers density="compact" className="sk-places">
                      {stats.perPlace.map((p) => (
                        <ListItem
                          key={placeKey(p.place)}
                          startContent={<MapPin {...glyph} className="sk-reg-place__pin" />}
                          label={<Text weight="semibold">{p.place || t('chw.noPlace')}</Text>}
                          description={
                            <Text type="supporting" color="secondary" hasTabularNumbers>
                              {t('chw.count', { n: p.people })}
                            </Text>
                          }
                          endContent={
                            <Text type="supporting" weight="semibold" hasTabularNumbers className={`sk-reg-place__ref ${p.needReferral ? 'is-on' : ''}`}>
                              {p.needReferral > 0 && <TriangleAlert size={14} strokeWidth={2} aria-hidden="true" />}
                              {t('chw.placeRef', { n: p.needReferral })}
                            </Text>
                          }
                        />
                      ))}
                    </List>
                  </Card>
                </VStack>
              </section>
            )}
          </VStack>

          <section aria-labelledby="chw-list" className="sk-reg__main">
            <VStack gap={3}>
              <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                <Heading level={2} {...({ id: 'chw-list' } as object)}>
                  {t('chw.list')}
                </Heading>
                <Text type="supporting" color="secondary" hasTabularNumbers as="p" {...({ role: 'status', 'aria-live': 'polite' } as object)}>
                  {t('chw.showing', { n: list.length, total: register.length })}
                </Text>
              </HStack>

              <VStack gap={2}>
                <TextInput
                  type="search"
                  size="lg"
                  label={t('chw.search')}
                  isLabelHidden
                  placeholder={t('chw.search')}
                  value={query}
                  onChange={(v) => setQuery(v)}
                  startIcon={<Search {...glyph} />}
                  hasClear
                  enterKeyHint="search"
                  width="100%"
                  containerClassName="sk-reg-search"
                />
                <HStack gap={2} wrap="wrap" className="sk-reg-filters">
                  <Selector
                    label={t('chw.filterStatus')}
                    size="lg"
                    isLabelHidden
                    presentation="adaptive"
                    containerClassName="sk-reg-filter"
                    value={status}
                    onChange={(v) => setStatus((v ?? 'all') as Status | 'all')}
                    options={[
                      { value: 'all', label: t('chw.all') },
                      ...STATUSES.map((s) => {
                        const Glyph = STATUS_ICON[s];
                        return { value: s, label: t(`status.${s}`), icon: <Glyph {...glyph} className={`sk-reg-ink--${s}`} /> };
                      }),
                    ]}
                  />
                  {stats.perPlace.length > 1 && (
                    <Selector
                      label={t('chw.filterPlace')}
                      size="lg"
                      isLabelHidden
                      presentation="adaptive"
                      containerClassName="sk-reg-filter"
                      value={place === undefined ? ALL_PLACES : placeValue(place)}
                      onChange={(v) => setPlace(!v || v === ALL_PLACES ? undefined : v.slice(2))}
                      options={[
                        { value: ALL_PLACES, label: t('chw.allPlaces') },
                        ...stats.perPlace.map((p) => ({ value: placeValue(placeKey(p.place)), label: p.place || t('chw.noPlace') })),
                      ]}
                    />
                  )}
                </HStack>
              </VStack>

              {list.length === 0 ? (
                <Card padding={5} className="sk-reg-panel">
                  <EmptyState isCompact headingLevel={3} icon={<SearchX size={22} strokeWidth={STROKE} aria-hidden="true" />} title={t('chw.noMatch')} />
                </Card>
              ) : (
                <Card padding={0} className="sk-reg-panel">
                  <List hasDividers>
                    {list.map((s) => {
                      const worst = screeningWorst(s);
                      const name = s.person.name || t('chw.unnamed');
                      const parts = personParts({ ...s.person, name: undefined }, t);
                      const done = MODULES.filter((m) => s.results[m.id]);
                      return (
                        <ListItem
                          key={s.id}
                          itemKey={s.id}
                          align="start"
                          onClick={() => {
                            openScreening(s.id);
                            navigate('/results');
                          }}
                          label={
                            <span className="sk-reg-row__top">
                              <Text weight="semibold" className={s.person.name ? undefined : 'sk-reg-row__unnamed'}>
                                {name}
                              </Text>
                              <span className="sk-reg-row__checks" aria-hidden="true">
                                {done.map((m) => (
                                  <span key={m.id} className="sk-reg-row__check">
                                    <ModuleIcon id={m.id} size={13} />
                                  </span>
                                ))}
                              </span>
                              {worst && <StatusBadge status={worst} />}
                            </span>
                          }
                          description={
                            <span className="sk-reg-row__meta">
                              {parts.length > 0 && (
                                <Text type="supporting" color="secondary" display="block">
                                  {joinParts(parts)}
                                </Text>
                              )}
                              <Text type="supporting" color="secondary" hasTabularNumbers display="block">
                                <bdi>{formatDate(s.updatedAt, lang)}</bdi> · {t('chw.tests', { n: Object.keys(s.results).length })}
                              </Text>
                            </span>
                          }
                          endContent={
                            <IconButton
                              label={`${t('chw.delete')}: ${name}`}
                              variant="ghost"
                              size="lg"
                              icon={<Trash2 {...glyph} />}
                              onClick={() => setToDelete(s)}
                            />
                          }
                        />
                      );
                    })}
                  </List>
                </Card>
              )}
            </VStack>
          </section>
        </Grid>
      )}

      <ConfirmSheet
        open={!!toDelete}
        title={t('chw.deleteTitle')}
        text={t('chw.deleteText')}
        confirmLabel={t('chw.delete')}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteScreening(toDelete.id);
          setToDelete(null);
          toast(t('chw.deleted'));
        }}
      />
    </Screen>
  );
}

/** The two numbers a health worker reports, then everyone split by overall result (glyph + words + count). */
function Summary({ people, needReferral, referralPct, overall }: { people: number; needReferral: number; referralPct: number; overall: StatusCounts }) {
  const t = useT();
  return (
    <Card padding={5} className="sk-reg-sum">
      <VStack gap={5}>
        <Grid columns={2} gap={4}>
          <VStack gap={1}>
            <Text type="supporting" color="secondary" weight="medium" className="sk-reg-kicker">
              {t('chw.people')}
            </Text>
            <Text type="display-2" hasTabularNumbers className="sk-reg-num">
              <bdi dir="ltr">{people}</bdi>
            </Text>
          </VStack>
          <VStack gap={1}>
            <Text type="supporting" color="secondary" weight="medium" className="sk-reg-kicker">
              {t('chw.referral', { n: needReferral })}
            </Text>
            <Text type="display-2" hasTabularNumbers className={`sk-reg-num ${needReferral ? 'is-refer' : ''}`}>
              <bdi dir="ltr">
                {referralPct}
                <small>%</small>
              </bdi>
            </Text>
          </VStack>
        </Grid>
        <VStack gap={3}>
          <StackedBar counts={overall} total={people} isLarge />
          <ul className="sk-reg-legend" role="list">
            {STATUSES.map((s) => {
              const Glyph = STATUS_ICON[s];
              return (
                <li key={s} className={`sk-reg-legend__item ${overall[s] ? '' : 'is-zero'}`}>
                  <Glyph size={16} strokeWidth={2} aria-hidden="true" className={`sk-reg-ink--${s}`} />
                  <Text type="supporting" color="secondary" className="sk-grow">
                    {t(`status.${s}`)}
                  </Text>
                  <Text weight="semibold" hasTabularNumbers className="sk-reg-legend__n">
                    {overall[s]}
                  </Text>
                </li>
              );
            })}
          </ul>
        </VStack>
      </VStack>
    </Card>
  );
}

/** One bar split by status; the part nobody reached stays as track. Decorative: the numbers are always in text too. */
function StackedBar({ counts, total, isLarge }: { counts: StatusCounts; total: number; isLarge?: boolean }) {
  const filled = STATUSES.reduce((a, s) => a + counts[s], 0);
  const rest = Math.max(0, total - filled);
  return (
    <span className={`sk-reg-bar ${isLarge ? 'sk-reg-bar--lg' : ''}`} aria-hidden="true">
      {STATUSES.map((s) =>
        counts[s] > 0 ? <span key={s} className={`sk-reg-bar__seg sk-reg-fill--${s}`} style={{ flexGrow: counts[s] } as CSSProperties} /> : null,
      )}
      {rest > 0 && <span className="sk-reg-bar__seg sk-reg-bar__rest" style={{ flexGrow: rest } as CSSProperties} />}
    </span>
  );
}

/**
 * Stacked bars: for each check, how many people got each status, against everyone in the register (so a check few
 * people did reads short). The exact numbers are in a table right below, so nothing depends on colour and screen
 * readers get the data as a table.
 */
function StatusChart({ perTest, people }: { perTest: Record<TestId, StatusCounts>; people: number }) {
  const t = useT();
  const rows = MODULES.map((m) => {
    const c = perTest[m.id];
    const total = STATUSES.reduce((a, s) => a + c[s], 0);
    return { m, c, total };
  });
  return (
    <VStack gap={4}>
      <ul className="sk-reg-chart" role="list" aria-hidden="true">
        {rows.map(({ m, c, total }) => (
          <li key={m.id} className="sk-reg-chart__row">
            <span className="sk-reg-chart__label">
              <ModuleIcon id={m.id} size={16} />
              <Text type="supporting" weight="medium">
                {t(`${m.ns}:${m.title}`)}
              </Text>
            </span>
            <Text type="supporting" weight="semibold" hasTabularNumbers className="sk-reg-chart__n">
              {total}
            </Text>
            <StackedBar counts={c} total={Math.max(people, total)} />
          </li>
        ))}
      </ul>
      <Collapsible defaultIsOpen={false} className="sk-reg-numbers" trigger={
          <Text weight="semibold" color="accent">
            {t('chw.showNumbers')}
          </Text>
        }>
        <Table density="compact" {...({ 'aria-label': t('chw.byTest') } as object)}>
          <TableHeader>
            <TableRow>
              <TableHeaderCell scope="col">
                <Text type="supporting" weight="semibold">
                  {t('chw.test')}
                </Text>
              </TableHeaderCell>
              {STATUSES.map((s) => {
                const Glyph = STATUS_ICON[s];
                return (
                  <TableHeaderCell key={s} scope="col">
                    <span className="sk-reg-th">
                      <Glyph size={14} strokeWidth={2} aria-hidden="true" className={`sk-reg-ink--${s}`} />
                      <Text type="supporting" weight="semibold">
                        {t(`status.${s}`)}
                      </Text>
                    </span>
                  </TableHeaderCell>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ m, c }) => (
              <TableRow key={m.id}>
                <TableHeaderCell scope="row">
                  <Text type="supporting" weight="medium">
                    {t(`${m.ns}:${m.title}`)}
                  </Text>
                </TableHeaderCell>
                {STATUSES.map((s) => (
                  <TableCell key={s}>
                    <Text type="supporting" hasTabularNumbers weight={c[s] ? 'semibold' : 'normal'} color={c[s] ? 'primary' : 'secondary'}>
                      {c[s]}
                    </Text>
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Collapsible>
    </VStack>
  );
}

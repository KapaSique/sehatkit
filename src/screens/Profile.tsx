import { Button } from '@astryxdesign/core/Button';
import { Field } from '@astryxdesign/core/Field';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ToggleButton, ToggleButtonGroup } from '@astryxdesign/core/ToggleButton';
import { VStack } from '@astryxdesign/core/VStack';
import { Check, CircleHelp, Lock, Minus, Plus, UserPlus } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { getCurrent, newPerson, startScreening, updatePerson, useCurrent, useRegister } from '../core/store';
import type { Person } from '../core/types';
import { useT } from '../i18n';
import { Screen } from '../ui';
import { STROKE } from '../ui/icons';
import { wholeNumber } from '../ui/text';
import './results.css';

const glyph = { size: 18, strokeWidth: STROKE, 'aria-hidden': true } as const;

/** Who is being screened. Everything is optional; age helps modules pick thresholds (e.g. child breathing). */
export function Profile() {
  const current = useCurrent();
  useEffect(() => {
    if (!current) getCurrent();
  }, [current]);
  if (!current) return null;
  // remount the form when a new person is started so the fields reset
  return <ProfileForm key={current.id} person={current.person} />;
}

type Unit = 'years' | 'months';
type Sex = NonNullable<Person['sex']>;
const MAX = { years: 120, months: 23 } as const;

function ProfileForm({ person }: { person: Person }) {
  const t = useT();
  const { settings } = useSettings();
  const register = useRegister();
  const [name, setName] = useState(person.name ?? '');
  const [unit, setUnit] = useState<Unit>(person.age !== undefined && person.age < 2 ? 'months' : 'years');
  const [ageN, setAgeN] = useState<number | null>(
    person.age === undefined ? null : person.age < 2 ? Math.round(person.age * 12) : Math.floor(person.age),
  );
  const [sex, setSex] = useState<Person['sex']>(person.sex);
  const [place, setPlace] = useState(person.place ?? '');

  // Places already used on this phone — one tap for a CHW working through a camp.
  const places = useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of register) {
      const p = s.person.place?.trim();
      if (p && !seen.has(p.toLocaleLowerCase())) seen.set(p.toLocaleLowerCase(), p);
    }
    return [...seen.values()].slice(0, 30);
  }, [register]);

  const clamp = (n: number) => Math.max(0, Math.min(MAX[unit], Math.round(n)));
  const step = (d: number) => setAgeN((v) => clamp((v ?? (unit === 'years' ? 30 : 6)) + d));

  const switchUnit = (u: Unit) => {
    if (u === unit) return;
    // convert the value so a mistaken tap does not lose it
    if (ageN !== null) setAgeN(u === 'months' ? Math.min(23, ageN * 12) : Math.floor(ageN / 12));
    setUnit(u);
  };

  /** Write the form to the current screening (and to the register copy, if this person already has results). */
  const persist = () => {
    const age = ageN === null ? undefined : unit === 'months' ? Math.round((ageN / 12) * 1000) / 1000 : ageN;
    updatePerson({ name: name.trim() || undefined, age, sex, place: place.trim() || undefined });
  };

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    persist();
    navigate('/');
  };

  const next = () => {
    persist();
    startScreening(newPerson(place.trim() ? { place: place.trim() } : {}));
    requestAnimationFrame(() => document.getElementById('pf-name')?.focus());
  };

  const unitLabel = t(unit === 'years' ? 'profile.years' : 'profile.months');

  return (
    <Screen
      title={t('profile.title')}
      back="/"
      footer={
        <>
          <Button label={t('profile.save')} variant="primary" size="lg" width="100%" type="submit" form="profile-form" icon={<Check {...glyph} />} />
          {settings.chw && (
            <Button label={t('profile.newPerson')} variant="secondary" size="lg" width="100%" icon={<UserPlus {...glyph} />} onClick={next} />
          )}
        </>
      }
    >
      <HStack gap={2} vAlign="start" className="sk-meta">
        <Lock size={16} strokeWidth={STROKE} aria-hidden="true" className="sk-profile__lock" />
        <Text type="supporting" color="secondary" textWrap="pretty">
          {t('profile.why')}
        </Text>
      </HStack>

      <form id="profile-form" className="sk-profile-form" onSubmit={save}>
        <FormLayout>
          <TextInput
            {...({ id: 'pf-name', maxLength: 60 } as object)}
            label={t('profile.name')}
            value={name}
            size="lg"
            autoComplete="off"
            placeholder={t('profile.namePh')}
            onChange={(v) => setName(v)}
          />

          <Field
            label={t('profile.age')}
            description={t('profile.babyHint')}
            inputID="pf-age"
            labelID="pf-age-label"
            descriptionID="pf-age-hint"
            isGroupLabel
          >
            <VStack gap={2} {...({ role: 'group', 'aria-labelledby': 'pf-age-label', 'aria-describedby': 'pf-age-hint' } as object)}>
              <ToggleButtonGroup
                label={t('profile.unit')}
                size="lg"
                value={unit}
                onChange={(v) => typeof v === 'string' && switchUnit(v as Unit)}
                className="sk-toggles"
              >
                <ToggleButton value="years" label={t('profile.years')}>
                  {t('profile.years')}
                </ToggleButton>
                <ToggleButton value="months" label={t('profile.months')}>
                  {t('profile.months')}
                </ToggleButton>
              </ToggleButtonGroup>

              <div className="sk-age">
                <IconButton
                  label={t('profile.less')}
                  variant="secondary"
                  size="lg"
                  className="sk-age__btn"
                  isDisabled={ageN === 0}
                  icon={<Minus size={26} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => step(-1)}
                />
                <label className="sk-age__value">
                  <span className="sr-only">{unitLabel}</span>
                  <input
                    id="pf-age"
                    className="sk-age__input"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX[unit]}
                    value={ageN ?? ''}
                    placeholder="–"
                    onChange={(e) => {
                      const typed = wholeNumber(e.target.value);
                      setAgeN(typed === '' ? null : clamp(Number(typed)));
                    }}
                  />
                  <Text type="supporting" color="secondary" weight="semibold" {...({ 'aria-hidden': true } as object)}>
                    {unitLabel}
                  </Text>
                </label>
                <IconButton
                  label={t('profile.more')}
                  variant="secondary"
                  size="lg"
                  className="sk-age__btn"
                  isDisabled={ageN === MAX[unit]}
                  icon={<Plus size={26} strokeWidth={2} aria-hidden="true" />}
                  onClick={() => step(1)}
                />
              </div>

              {ageN !== null && (
                <HStack hAlign="end">
                  <Button label={t('profile.ageUnknown')} variant="ghost" size="md" icon={<CircleHelp {...glyph} />} onClick={() => setAgeN(null)} />
                </HStack>
              )}
            </VStack>
          </Field>

          <Field label={t('profile.sex')} inputID="pf-sex" labelID="pf-sex-label" isGroupLabel>
            <ToggleButtonGroup
              {...({ id: 'pf-sex' } as object)}
              label={t('profile.sex')}
              size="lg"
              value={sex ?? null}
              onChange={(v) => setSex(typeof v === 'string' ? (v as Sex) : undefined)}
              className="sk-toggles"
            >
              <ToggleButton value="f" label={t('sex.f')}>
                {t('sex.f')}
              </ToggleButton>
              <ToggleButton value="m" label={t('sex.m')}>
                {t('sex.m')}
              </ToggleButton>
              <ToggleButton value="x" label={t('sex.x')}>
                {t('sex.x')}
              </ToggleButton>
            </ToggleButtonGroup>
          </Field>

          <TextInput
            {...({ id: 'pf-place', maxLength: 60, list: places.length ? 'pf-places' : undefined } as object)}
            label={t('profile.place')}
            value={place}
            size="lg"
            autoComplete="off"
            placeholder={t('profile.placePh')}
            onChange={(v) => setPlace(v)}
          />
        </FormLayout>
        {places.length > 0 && (
          <datalist id="pf-places">
            {places.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        )}
      </form>
    </Screen>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { navigate } from '../core/router';
import { useSettings } from '../core/settings';
import { getCurrent, newPerson, startScreening, updatePerson, useCurrent, useRegister } from '../core/store';
import type { Person } from '../core/types';
import { useT } from '../i18n';
import { Button, Screen } from '../ui';
import { Icon, Segmented } from './parts';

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

  return (
    <Screen
      title={t('profile.title')}
      back="/"
      footer={
        <>
          <Button block type="submit" form="profile-form" icon={<Icon name="check" />}>
            {t('profile.save')}
          </Button>
          {settings.chw && (
            <Button
              variant="secondary"
              block
              icon={<Icon name="plus" />}
              onClick={next}
            >
              {t('profile.newPerson')}
            </Button>
          )}
        </>
      }
    >
      <p className="sk-muted">
        <Icon name="lock" size={18} className="sk-inline-icon" /> {t('profile.why')}
      </p>
      <form id="profile-form" className="sk-form" onSubmit={save}>
        <div className="sk-field">
          <label htmlFor="pf-name" className="sk-label">
            {t('profile.name')}
          </label>
          <input
            id="pf-name"
            className="sk-input"
            value={name}
            maxLength={60}
            autoComplete="off"
            placeholder={t('profile.namePh')}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <fieldset className="sk-field sk-fieldset">
          <legend className="sk-label">{t('profile.age')}</legend>
          <Segmented<Unit>
            label={t('profile.unit')}
            value={unit}
            onChange={switchUnit}
            options={[
              { value: 'years', label: t('profile.years') },
              { value: 'months', label: t('profile.months') },
            ]}
          />
          <div className="sk-stepper">
            <button
              type="button"
              className="sk-stepper__btn"
              aria-label={t('profile.less')}
              disabled={ageN === 0}
              onClick={() => step(-1)}
            >
              <Icon name="minus" size={28} />
            </button>
            <label className="sk-stepper__value">
              <span className="sr-only">{t(unit === 'years' ? 'profile.years' : 'profile.months')}</span>
              <input
                className="sk-stepper__input"
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX[unit]}
                value={ageN ?? ''}
                placeholder="–"
                onChange={(e) => setAgeN(e.target.value === '' ? null : clamp(Number(e.target.value)))}
              />
              <span className="sk-stepper__unit" aria-hidden="true">
                {t(unit === 'years' ? 'profile.years' : 'profile.months')}
              </span>
            </label>
            <button
              type="button"
              className="sk-stepper__btn"
              aria-label={t('profile.more')}
              disabled={ageN === MAX[unit]}
              onClick={() => step(1)}
            >
              <Icon name="plus" size={28} />
            </button>
          </div>
          <div className="sk-field__foot">
            <span className="sk-hint">{t('profile.babyHint')}</span>
            {ageN !== null && (
              <button type="button" className="sk-linkbtn" onClick={() => setAgeN(null)}>
                {t('profile.ageUnknown')}
              </button>
            )}
          </div>
        </fieldset>

        <fieldset className="sk-field sk-fieldset">
          <legend className="sk-label">{t('profile.sex')}</legend>
          <Segmented<NonNullable<Person['sex']>>
            label={t('profile.sex')}
            value={sex}
            onChange={(v) => setSex(v === sex ? undefined : v)}
            options={[
              { value: 'f', label: t('sex.f') },
              { value: 'm', label: t('sex.m') },
              { value: 'x', label: t('sex.x') },
            ]}
          />
        </fieldset>

        <div className="sk-field">
          <label htmlFor="pf-place" className="sk-label">
            {t('profile.place')}
          </label>
          <input
            id="pf-place"
            className="sk-input"
            value={place}
            maxLength={60}
            autoComplete="off"
            list={places.length ? 'pf-places' : undefined}
            placeholder={t('profile.placePh')}
            onChange={(e) => setPlace(e.target.value)}
          />
          {places.length > 0 && (
            <datalist id="pf-places">
              {places.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          )}
        </div>
      </form>
    </Screen>
  );
}

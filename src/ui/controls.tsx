import { useId, type ComponentProps, type ReactNode } from 'react';
import { Icon } from './icon';

type ButtonProps = ComponentProps<'button'> & { kind?: 'primary' | 'normal' | 'text' };

export function Button({ kind = 'normal', ...rest }: ButtonProps) {
  return <button type="button" className={`ui-button is-${kind}`} {...rest} />;
}

type Labelled = { label: string; error?: string };

function Field({ id, label, error, hint, wide, children }: Labelled & { id: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`ui-field ${wide ? 'is-wide' : ''}`}>
      <label className="ui-field-label" htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="ui-muted ui-small" id={`${id}-hint`}>{hint}</span>}
      {error && <span className="ui-field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

/** The ids of the texts under a field, for screen readers. */
const describedBy = (id: string, hint?: string, error?: string) => [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

export function TextField({ label, error, hint, ...rest }: Labelled & { hint?: string } & ComponentProps<'input'>) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input id={id} className="ui-input" aria-invalid={!!error} aria-describedby={describedBy(id, hint, error)} {...rest} />
    </Field>
  );
}

/** Longer text, across the whole form. */
export function TextArea({ label, error, hint, ...rest }: Labelled & { hint?: string } & ComponentProps<'textarea'>) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} wide>
      <textarea id={id} className="ui-input" rows={3} aria-invalid={!!error} aria-describedby={describedBy(id, hint, error)} {...rest} />
    </Field>
  );
}

/** An amount from 0 to `max`. `text` says beside its name what it means. */
export function RangeField({ label, hint, text, ...rest }: { label: string; hint?: string; text: string } & ComponentProps<'input'>) {
  const id = useId();
  return (
    <div className="ui-field">
      <div className="ui-bar-head"><label className="ui-title" htmlFor={id}>{label}</label><span>{text}</span></div>
      {hint && <span className="ui-muted ui-small" id={`${id}-hint`}>{hint}</span>}
      <input id={id} type="range" min={0} className="ui-range" aria-valuetext={text} aria-describedby={describedBy(id, hint)} {...rest} />
    </div>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="ui-check-field">
      <input type="checkbox" className="ui-check" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/**
 * A date as exact as the user remembers. Gives '2025', '2025-06' or '2025-06-14', and '' when nothing is filled in.
 * Half-filled dates come through as they are, so check them with `isDate` from `src/core/dates.ts`.
 */
export function DateField({ label, error, value, onChange }: Labelled & { value: string; onChange: (value: string) => void }) {
  const id = useId();
  const [year = '', month = '', day = ''] = value.split('-');
  // A day means nothing without its month.
  const set = (y: string, m: string, d: string) => onChange([y, m, m && d].join('-').replace(/-+$/, ''));
  return (
    <fieldset className="ui-field" aria-describedby={error && `${id}-error`}>
      <legend className="ui-field-label">{label}</legend>
      <div className="ui-date">
        <select className="ui-input" aria-label="Month" value={month} onChange={(e) => set(year, e.target.value, day)}>
          <option value="">Month</option>
          {MONTHS.map((name, i) => <option key={name} value={two(i + 1)}>{name}</option>)}
        </select>
        <select className="ui-input" aria-label="Day" disabled={!month} value={day} onChange={(e) => set(year, month, e.target.value)}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => <option key={i} value={two(i + 1)}>{i + 1}</option>)}
        </select>
        <input
          className="ui-input" aria-label="Year" placeholder="Year" inputMode="numeric" maxLength={4} aria-invalid={!!error}
          value={year} onChange={(e) => set(e.target.value.replace(/\D/g, ''), month, day)}
        />
      </div>
      {error && <span className="ui-field-error" id={`${id}-error`}>{error}</span>}
    </fieldset>
  );
}

type Option<T extends string = string> ={ value: T; label: string };

export function SelectField({ label, error, options, ...rest }: Labelled & { options: Option[] } & ComponentProps<'select'>) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error}>
      <select id={id} className="ui-input" aria-invalid={!!error} aria-describedby={error && `${id}-error`} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

type PickProps<T extends string> = {
  label: string;
  hideLabel?: boolean;
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
};

/** One choice from two to four short options. */
export function Segments<T extends string>({ label, hideLabel, value, onChange, disabled, options }: PickProps<T> & { options: Option<T>[] }) {
  const name = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className={hideLabel ? 'ui-hidden' : 'ui-field-label'}>{label}</legend>
      <div className="ui-segments">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Choice = { value: string; label: ReactNode; tone?: 'good' | 'bad'; note?: string };

/** One choice from full-sentence options, such as a question's answers. Lettered from A, or with `letters`. */
export function Choices({ label, hideLabel, value, onChange, disabled, options, letters = 'ABCDEFGHIJ' }: PickProps<string> & { options: Choice[]; letters?: string }) {
  const name = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className={hideLabel ? 'ui-hidden' : 'ui-field-label'}>{label}</legend>
      {options.map((o, i) => (
        <label key={o.value} className={`ui-choice ${o.tone ? `is-${o.tone}` : ''}`}>
          <input type="radio" className="ui-check" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="ui-choice-letter">{letters[i]}.</span>
          <span>{o.label}</span>
          {o.note && <span className="ui-choice-note">{o.tone && <Icon tone={o.tone} />}{o.note}</span>}
        </label>
      ))}
    </fieldset>
  );
}

import { useId, type ComponentProps, type ReactNode } from 'react';
import { Icon } from './icon';

type ButtonProps = ComponentProps<'button'> & { kind?: 'primary' | 'normal' | 'text' };

export function Button({ kind = 'normal', ...rest }: ButtonProps) {
  return <button type="button" className={`ui-button is-${kind}`} {...rest} />;
}

type Labelled = { label: string; error?: string };

function Field({ id, label, error, children }: Labelled & { id: string; children: ReactNode }) {
  return (
    <div className="ui-field">
      <label className="ui-field-label" htmlFor={id}>{label}</label>
      {children}
      {error && <span className="ui-field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

export function TextField({ label, error, ...rest }: Labelled & ComponentProps<'input'>) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error}>
      <input id={id} className="ui-input" aria-invalid={!!error} aria-describedby={error && `${id}-error`} {...rest} />
    </Field>
  );
}

type Option<T extends string = string> = { value: T; label: string };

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

type Choice = Option & { tone?: 'good' | 'bad'; note?: string };

/** One choice from full-sentence options, such as a question's answers. Lettered from A. */
export function Choices({ label, hideLabel, value, onChange, disabled, options }: PickProps<string> & { options: Choice[] }) {
  const name = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className={hideLabel ? 'ui-hidden' : 'ui-field-label'}>{label}</legend>
      {options.map((o, i) => (
        <label key={o.value} className={`ui-choice ${o.tone ? `is-${o.tone}` : ''}`}>
          <input type="radio" className="ui-check" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="ui-choice-letter">{String.fromCharCode(65 + i)}.</span>
          <span>{o.label}</span>
          {o.note && <span className="ui-choice-note">{o.tone && <Icon tone={o.tone} />}{o.note}</span>}
        </label>
      ))}
    </fieldset>
  );
}

import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { Button } from './controls';
import { Message } from './layout';

export const hasProblem = (problems: Record<string, string | undefined>) => Object.values(problems).some(Boolean);

type FormProps = {
  submit: () => Promise<void> | void;
  action: string;
  onCancel?: () => void;
  /** The form opened with entries from before that were never saved. */
  restored?: boolean;
  /** More buttons after the main one. */
  more?: ReactNode;
  children: ReactNode;
};

/** Saves once at a time, and keeps what was typed when saving fails. After a refusal, the keyboard goes to what is wrong. */
export function Form({ submit, action, onCancel, restored, more, children }: FormProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tries, setTries] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const failure = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tries) (failure.current ?? form.current?.querySelector<HTMLElement>('[aria-invalid="true"]'))?.focus();
  }, [tries]);
  const run = async (e: SubmitEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await submit();
    } catch (reason) {
      setError(String(reason));
    }
    setBusy(false);
    setTries((n) => n + 1);
  };
  return (
    <form ref={form} className="ui-form" noValidate onSubmit={run}>
      {restored && <p className="ui-field is-wide ui-muted ui-small">You started this before, and it is not saved yet.{onCancel && ' Cancel throws it away.'}</p>}
      {children}
      <div className="ui-form-actions">
        {/* Not `disabled`, which would take the keyboard away from it. */}
        <Button kind="primary" type="submit" aria-disabled={busy}>{action}</Button>
        {more}
        {onCancel && <Button kind="text" onClick={onCancel}>Cancel</Button>}
      </div>
      {error && <div className="ui-form-actions" ref={failure} tabIndex={-1}><Message tone="bad" title="This was not saved">{error} What you typed is still here. Try again.</Message></div>}
    </form>
  );
}

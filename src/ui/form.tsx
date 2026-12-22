import { useState, type ReactNode, type SubmitEvent } from 'react';
import { Button } from './controls';
import { Message } from './layout';

export const hasProblem = (problems: Record<string, string | undefined>) => Object.values(problems).some(Boolean);

/** Saves once at a time, and keeps what was typed when saving fails. */
export function Form({ submit, action, onCancel, children }: { submit: () => Promise<void> | void; action: string; onCancel?: () => void; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
  };
  return (
    <form className="ui-form" noValidate onSubmit={run}>
      {children}
      <div className="ui-form-actions">
        <Button kind="primary" type="submit" disabled={busy}>{action}</Button>
        {onCancel && <Button kind="text" onClick={onCancel}>Cancel</Button>}
      </div>
      {error && <div className="ui-form-actions"><Message tone="bad" title="This was not saved">{error} What you typed is still here. Try again.</Message></div>}
    </form>
  );
}

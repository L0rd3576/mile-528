import type { ReactNode } from 'react';
import type { DataStatus } from '../core/data';
import { Message } from '../ui';

/** Without an action, the backups are on the same screen. */
export function DataProblem({ problem, status, action }: { problem: string; status: DataStatus | null; action?: ReactNode }) {
  const hasBackups = !!status?.backups.length;
  return (
    <Message tone="bad" title="Your data could not be opened" action={hasBackups && action}>
      {problem} Nothing was deleted. {hasBackups ? `Restart the app, or restore a backup ${action ? 'in Settings' : 'below'}.` : 'Restart the app to try again.'}
    </Message>
  );
}

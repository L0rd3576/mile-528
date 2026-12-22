import { useState } from 'react';
import { exportData, restoreData, type BackupFile, type DataStatus } from '../core/data';
import { APP_NAME } from '../core/name';
import { Button, Message, Section, Table } from '../ui';

const KINDS: Record<BackupFile['kind'], string> = {
  daily: 'First of the day',
  latest: 'Latest of the day',
  'before-update': 'Before an app update',
  'before-restore': 'Before a restore',
};
const FEW = 5;
export const when = (b: BackupFile) => new Date(b.madeAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

type Result = { tone: 'good' | 'bad'; title: string; text: string };

/** Backups, export and restore. `onRestored` must make every screen read its data again. */
export function YourData({ status, onRestored }: { status: DataStatus; onRestored: () => void }) {
  const [asking, setAsking] = useState<BackupFile | 'file' | null>(null);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const run = async (work: () => Promise<boolean>, done: Result, failed: string) => {
    setBusy(true);
    setResult(null);
    try {
      if (await work()) setResult(done);
    } catch (e) {
      setResult({ tone: 'bad', title: failed, text: String(e) });
    }
    setBusy(false);
    setAsking(null);
  };
  const save = () => run(
    () => exportData(`${APP_NAME} ${new Date().toLocaleDateString('sv')}.db`),
    { tone: 'good', title: 'Copy saved', text: 'Keep it somewhere other than this computer. It holds everything you have entered.' },
    'The copy was not saved',
  );
  const restore = (from: BackupFile | 'file') => run(
    async () => {
      const done = await restoreData(from === 'file' ? undefined : from.name);
      if (done) onRestored();
      return done;
    },
    { tone: 'good', title: 'Data restored', text: 'The data it replaced was kept in the backup folder.' },
    'Nothing was restored',
  );
  const ask = (from: BackupFile | 'file') => {
    setResult(null);
    setAsking(from);
  };

  return (
    <Section
      title="Your data"
      note={`Everything is saved on this computer. Changes are backed up while the app is open and when you close it, and each day keeps its first and its latest backup. Backups are in ${status.backupFolder}`}
      action={!status.problem && <Button disabled={busy} onClick={save}>Save a copy</Button>}
    >
      {status.backupProblem && (
        <Message tone="bad" title="Backups are not working">
          {status.backupProblem} Save a copy somewhere safe, and check that the disk is not full.
        </Message>
      )}
      {result && <Message tone={result.tone} title={result.title}>{result.text}</Message>}
      {asking && (
        <Message
          title={asking === 'file' ? 'Restore from a file?' : `Restore the backup from ${when(asking)}?`}
          action={
            <div className="ui-form-actions">
              <Button kind="primary" autoFocus disabled={busy} onClick={() => restore(asking)}>{asking === 'file' ? 'Choose a file' : 'Restore'}</Button>
              <Button kind="text" disabled={busy} onClick={() => setAsking(null)}>Cancel</Button>
            </div>
          }
        >
          This replaces everything in the app. What is there now is kept in the backup folder first.
        </Message>
      )}
      {status.backups.length > 0 && (
        <Table
          label="Backups" rows={all ? status.backups : status.backups.slice(0, FEW)} rowKey={(b) => b.name}
          columns={[
            { head: 'Backup', cell: (b) => <span className="ui-title">{when(b)}</span> },
            { head: 'Reason', cell: (b) => KINDS[b.kind] },
            { head: 'Restore', kind: 'number', cell: (b) => <Button kind="text" aria-label={`Restore ${when(b)}`} disabled={busy} onClick={() => ask(b)}>Restore</Button> },
          ]}
        />
      )}
      <div className="ui-form-actions">
        {!all && status.backups.length > FEW && <Button kind="text" onClick={() => setAll(true)}>Show all {status.backups.length} backups</Button>}
        <Button kind="text" disabled={busy} onClick={() => ask('file')}>Restore from a file</Button>
      </div>
    </Section>
  );
}

import { useEffect, useState } from 'react';
import { restoreData, type BackupFile, type DataStatus, type SecondFolder } from '../core/data';
import type { ListedModule } from '../core/module';
import { go } from '../core/navigation';
import { Button, Guard, Message, Page } from '../ui';
import { DataProblem } from './DataProblem';
import { PartNotDrawn } from './NotDrawn';
import { when } from './YourData';

const settingsButton = (text: string) => <Button onClick={() => go('settings')}>{text}</Button>;

type Props = {
  modules: ListedModule[];
  status: DataStatus | null;
  /** Why nothing can be read, if so. */
  problem?: string | null;
  second: SecondFolder | null;
  onRestored: () => void;
};

export function Home({ modules, status, problem, second, onRestored }: Props) {
  return (
    <Page title="Home">
      {problem && <DataProblem problem={problem} status={status} action={settingsButton('See backups')} />}
      {status?.offer && <Offer backup={status.offer} onRestored={onRestored} />}
      {status?.backupProblem && (
        <Message tone="bad" title="Backups are not working" action={settingsButton('Open settings')}>{status.backupProblem}</Message>
      )}
      {second?.problem && (
        <Message title="The second backup folder is not getting copies" action={settingsButton('Open settings')}>
          {second.problem} Everything else works as usual.
        </Message>
      )}
      {status && !problem && <Cards modules={modules} />}
    </Page>
  );
}

/** For an app that is empty although it once was not. */
function Offer({ backup, onRestored }: { backup: BackupFile; onRestored: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const restore = async () => {
    setBusy(true);
    setError('');
    try {
      await restoreData(backup.name);
      onRestored();
    } catch (e) {
      setError(String(e));
    }
    setBusy(false);
  };
  return (
    <>
      <Message
        title="The app is empty, but there is a backup"
        action={
          <div className="ui-form-actions">
            <Button kind="primary" disabled={busy} onClick={restore}>Restore this backup</Button>
            <Button kind="text" onClick={() => go('settings')}>See all backups</Button>
          </div>
        }
      >
        The newest backup with entries in it is from {when(backup)}. To start fresh instead, just start entering things.
      </Message>
      {error && <Message tone="bad" title="Nothing was restored">{error} Try another backup in Settings.</Message>}
    </>
  );
}

function Cards({ modules }: { modules: ListedModule[] }) {
  const [filled, setFilled] = useState<ListedModule[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  useEffect(() => {
    const failed: string[] = [];
    const ask = async (m: ListedModule) => {
      try {
        return await m.hasData();
      } catch (e) {
        failed.push(`${m.name}: ${String(e)}`);
        return false;
      }
    };
    void Promise.all(modules.map(ask)).then((has) => {
      setErrors(failed);
      setFilled(modules.filter((_, i) => has[i]));
    });
  }, [modules]);

  if (!filled) return null;
  if (errors.length) {
    // Not the welcome: something was entered, or nobody can tell.
    return (
      <>
        <Message tone="bad" title="Some of your data could not be read">{errors.join(' ')} Restart the app to try again.</Message>
        <CardList modules={filled} />
      </>
    );
  }
  if (filled.length) return <CardList modules={filled} />;
  if (!modules.length) {
    return (
      <Message title="Nothing to fill in yet" action={settingsButton('Open settings')}>
        This early version has no places for entries. For now, pick how the app looks and where a second copy of your backups goes.
      </Message>
    );
  }
  return modules.map((m) => (
    <Message key={m.id} title={m.start.title} action={<Button onClick={() => go(m.id)}>{m.start.action}</Button>}>{m.start.text}</Message>
  ));
}

function CardList({ modules }: { modules: ListedModule[] }) {
  return modules.flatMap((m) => m.cards?.map((Card, i) => <Guard key={`${m.id}.${i}`} instead={(e) => <PartNotDrawn name={m.name} error={e} />}><Card /></Guard>) ?? []);
}

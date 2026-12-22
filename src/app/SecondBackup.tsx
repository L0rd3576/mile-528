import { useState } from 'react';
import { chooseSecondFolder, secondFolder, stopSecondFolder, type SecondFolder } from '../core/data';
import { Button, Message, Section } from '../ui';

const WHY = 'Your data and its backups are on the same disk. Pick a folder on another drive, or one that syncs to another device, and every backup is copied there too. Copies are not encrypted, so anyone who can open that folder can read them.';

/** `second` is null until the folder has been checked, which can take a while on a slow drive. */
export function SecondBackup({ second, onChange }: { second: SecondFolder | null; onChange: (second: SecondFolder) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (work: () => Promise<SecondFolder | null>) => {
    setBusy(true);
    setError('');
    try {
      const next = await work();
      if (next) onChange(next);
    } catch (e) {
      setError(String(e));
    }
    setBusy(false);
  };
  const folder = second?.folder;
  const chosen = second?.problem ? `The chosen folder is ${folder}` : `Every backup is also copied to ${folder}`;
  const note = !second ? 'Checking the folder.' : folder ? chosen : WHY;

  return (
    <Section title="Second backup folder" note={note}>
      {second?.problem && (
        <Message title="Copies are not being made" action={<Button disabled={busy} onClick={() => run(secondFolder)}>Try again</Button>}>
          {second.problem} Connect the drive, or choose another folder. Your data and its first backups are not affected.
        </Message>
      )}
      {error && <Message tone="bad" title="The folder was not changed">{error}</Message>}
      {second && (
        <div className="ui-form-actions">
          <Button disabled={busy} onClick={() => run(chooseSecondFolder)}>{folder ? 'Choose another folder' : 'Choose a folder'}</Button>
          {folder && <Button kind="text" disabled={busy} onClick={() => run(stopSecondFolder)}>Stop copying</Button>}
        </div>
      )}
    </Section>
  );
}

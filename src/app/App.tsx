import { useEffect, useState } from 'react';
import { dataStatus, type DataStatus } from '../core/data';
import { Message, Page } from '../ui';
import { YourData } from './YourData';

export function App() {
  const [status, setStatus] = useState<DataStatus | null>(null);
  const [error, setError] = useState('');
  const load = () => dataStatus().then(setStatus, (e) => setError(String(e)));
  useEffect(() => { void load(); }, []);
  const problem = error || status?.problem;

  return (
    <Page title="Premed App">
      {problem && (
        <Message tone="bad" title="Your data could not be opened">
          {problem} Nothing was deleted. {status?.backups.length ? 'Restart the app, or restore a backup below.' : 'Restart the app to try again.'}
        </Message>
      )}
      {status && <YourData status={status} onRestored={load} />}
    </Page>
  );
}

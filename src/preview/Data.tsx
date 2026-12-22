import { YourData } from '../app/YourData';
import type { BackupFile, DataStatus } from '../core/data';
import { Message, Page } from '../ui';

const backup = (madeAt: string, kind: BackupFile['kind'] = 'daily'): BackupFile => ({ name: madeAt, madeAt, kind });
const status: DataStatus = {
  problem: null,
  backupProblem: null,
  backupFolder: 'C:\\Users\\sample\\AppData\\Roaming\\app.premed.backups',
  backups: [
    backup('2026-12-20T15:02:00Z'), backup('2026-12-19T22:40:00Z', 'before-restore'), backup('2026-12-19T14:11:00Z'),
    backup('2026-12-17T01:30:00Z', 'before-update'), backup('2026-12-16T16:05:00Z'), backup('2026-11-30T18:20:00Z'),
  ],
};

/** The real data screen with sample backups. Its buttons only work in the app. */
export function Data({ broken = false }: { broken?: boolean }) {
  return (
    <Page title="Premed App">
      {broken && <Message tone="bad" title="Your data could not be opened">The file is damaged (sample). Nothing was deleted. Restart the app, or restore a backup below.</Message>}
      <YourData
        status={broken ? { ...status, problem: 'sample', backupProblem: 'The disk is full (sample).' } : status}
        onRestored={() => {}}
      />
    </Page>
  );
}

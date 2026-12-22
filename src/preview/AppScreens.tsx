import { Home } from '../app/Home';
import { Settings } from '../app/Settings';
import type { BackupFile, DataStatus, SecondFolder } from '../core/data';
import type { ListedModule } from '../core/module';
import experiences, { CardView } from '../modules/experiences';
import timeline, { CardView as TimelineCard } from '../modules/timeline';
import { Section, Stats } from '../ui';
import { actions, sampleLog } from './Experiences';
import { sampleTimeline } from './Timeline';

const backup = (madeAt: string, kind: BackupFile['kind'] = 'daily'): BackupFile => ({ name: madeAt, madeAt, kind });
const offer = backup('2026-12-19T14:11:00Z');
const good: DataStatus = {
  problem: null,
  backupProblem: null,
  backupFolder: 'C:\\Users\\sample\\AppData\\Roaming\\app.premed.backups',
  backups: [
    backup('2026-12-20T23:10:00Z', 'latest'), backup('2026-12-20T15:02:00Z'),backup('2026-12-19T22:40:00Z', 'before-restore'), offer,
    backup('2026-12-17T01:30:00Z', 'before-update'), backup('2026-12-16T16:05:00Z'), backup('2026-11-30T18:20:00Z'),
  ],
  offer: null,
};
const noFolder: SecondFolder = { folder: null, problem: null };
const missing: SecondFolder = { folder: 'E:\\Backups', problem: 'E:\\Backups cannot be found.' };

const modules = (hasData: boolean, open?: string):ListedModule[] => [
  {
    id: 'experiences', name: 'Experiences', Page: () => null, hasData: async () => hasData,
    start: experiences.start,
    cards: [() => <CardView log={sampleLog} actions={actions} open={open} />],
  },
  {
    id: 'timeline', name: 'Timeline', Page: () => null, hasData: async () => hasData,
    start: timeline.start,
    cards: [() => <TimelineCard data={sampleTimeline} />],
  },
  {
    id: 'mcat', name: 'MCAT', Page: () => null, hasData: async () => hasData,
    start: { title: 'Set your exam date', text: 'Your study plan counts back from it. You can change it later.', action: 'Open MCAT' },
    cards: [() => <Section title="MCAT"><Stats items={[{ label: 'days left', value: 131 }, { label: 'reviews due', value: 24 }]} /></Section>],
  },
];
const SAMPLES = {
  filled: { modules: modules(true), status: good, second: noFolder },
  log: { modules: modules(true, 'scribe'), status: good, second: noFolder },
  start: { modules: modules(false), status: good, second: noFolder },
  none: { modules: [], status: good, second: noFolder },
  lost: { modules: modules(false), status: { ...good, offer }, second: missing },
};

const nothing = () => {};

/** The app's own home screen with sample modules and backups. Buttons that reach saved data only work in the app. */
export const HomeSample = ({ sample }: { sample: keyof typeof SAMPLES }) => <Home {...SAMPLES[sample]} onRestored={nothing} />;

export function SettingsSample({ broken = false }: { broken?: boolean }) {
  const problem = broken ? 'The file is damaged (sample).' : null;
  return (
    <Settings
      status={broken ? { ...good, problem, backupProblem: 'The disk is full (sample).' } : good}
      problem={problem} second={broken ? missing : noFolder} onSecond={nothing} onRestored={nothing}
    />
  );
}

import { useState, type ReactNode } from 'react';
import type { DataStatus, SecondFolder } from '../core/data';
import { useSetting } from '../core/settings';
import { styles } from '../themes';
import { EFFECTS, type Effects } from '../themes/style';
import { Message, Page, Section, Segments, SelectField } from '../ui';
import { DataProblem } from './DataProblem';
import { SecondBackup } from './SecondBackup';
import { YourData } from './YourData';

/** The saved look. A style that no longer exists counts as none, which follows the computer. */
export function useLook() {
  const [savedStyle, setStyle] = useSetting<string | null>('style', null);
  const [savedEffects, setEffects] = useSetting<Effects>('effects', 'full');
  const style = styles.find((s) => s.id === savedStyle && !s.draft)?.id;
  const effects = EFFECTS.find((e) => e === savedEffects) ?? 'full';
  return { style, setStyle, effects, setEffects };
}

function Look() {
  const { style, setStyle, effects, setEffects } = useLook();
  const [error, setError] = useState('');
  const keep = (saving: Promise<void>) => saving.then(() => setError(''), (e) => setError(String(e)));
  return (
    <Section title="Look" note="Calm holds the background and animations still. Off removes them. If this computer is set to reduce motion, nothing moves either way.">
      <div className="ui-form">
        <SelectField
          label="Style" value={style ?? ''} onChange={(e) => keep(setStyle(e.target.value || null))}
          options={[{ value: '', label: 'Match this computer' }, ...styles.filter((s) => !s.draft).map((s) => ({ value: s.id, label: s.name }))]}
        />
        <Segments
          label="Effects" value={effects} onChange={(e) => keep(setEffects(e))}
          options={[{ value: 'full', label: 'Full' }, { value: 'calm', label: 'Calm' }, { value: 'off', label: 'Off' }]}
        />
      </div>
      {error && <Message tone="bad" title="This choice was not saved">{error} It lasts until the app closes. Pick it again to retry.</Message>}
    </Section>
  );
}

type Props = {
  status: DataStatus | null;
  problem?: string | null;
  second: SecondFolder | null;
  onSecond: (second: SecondFolder) => void;
  onRestored: () => void;
  /** The modules' own settings. */
  children?: ReactNode;
};

export function Settings({ status, problem, second, onSecond, onRestored, children }: Props) {
  return (
    <Page title="Settings">
      {problem && <DataProblem problem={problem} status={status} />}
      <Look />
      {!problem && children}
      {status && <YourData status={status} onRestored={onRestored} />}
      <SecondBackup second={second} onChange={onSecond} />
    </Page>
  );
}

import { useState } from 'react';
import { today } from '../../core/dates';
import type { Module } from '../../core/module';
import { go } from '../../core/navigation';
import { Button, Message, Page, Section, Stats } from '../../ui';
import { Brainstorm } from './Brainstorm';
import { Detail } from './Detail';
import { ExperienceForm } from './forms';
import { List } from './List';
import { showHours, totals, type Log } from './log';
import { QuickLog, WeeklySetting, WeekPrompt } from './QuickLog';
import { hasData, readDated, useLog, type Actions } from './store';
import { Week } from './Week';

/** Addresses: nothing for the list, `new`, `week`, an id, an id with `edit`, and an id with `brainstorm` and a session. */
function Experiences({ path: [id, part, session] }: { path: string[] }) {
  const { log, error, load, removed, undo, actions } = useLog();
  const [undoError, setUndoError] = useState('');

  if (error) {
    return (
      <Page title="Experiences">
        <Message tone="bad" title="Your experiences could not be read" action={<Button onClick={() => void load()}>Try again</Button>}>{error} Nothing was deleted.</Message>
      </Page>
    );
  }
  if (!log) return <Page title="Experiences" />;

  const bringBack = () => undo().then(() => setUndoError(''), (e) => setUndoError(String(e)));
  const notice = removed && (
    <Message key={removed.id} tone="good" title={`${removed.before ? 'Changed' : 'Deleted'} ${removed.what}`} action={<Button autoFocus onClick={bringBack}>Undo</Button>}>
      {undoError ? `This could not be undone (${undoError}). Try again.` : 'Undo works until you change something else or leave Experiences.'}
    </Message>
  );
  const open = log.experiences.find((e) => e.id === id);
  const show = (to: string) => go('experiences', to);

  if (id === 'new') {
    return (
      <Page title="New experience" summary="Only a type and a name are needed. Everything else can wait.">
        <ExperienceForm log={log} saveAll={actions.saveAll} onDone={show} onCancel={() => go('experiences')} />
      </Page>
    );
  }
  if (id === 'week') return <Week log={log} actions={actions} />;
  if (open && part === 'edit') {
    return (
      <Page title={`Edit ${open.title}`}>
        <ExperienceForm key={open.id} log={log} experience={open} saveAll={actions.saveAll} onDone={show} onCancel={() => show(open.id)} />
      </Page>
    );
  }
  const running = open && part === 'brainstorm' && log.sessions.find((s) => s.id === session && s.experience_id === open.id);
  if (running) return <Brainstorm log={log} experience={open} session={running} actions={actions} />;
  if (open) return <Detail key={open.id} log={log} experience={open} actions={actions} notice={notice} />;
  // After a delete the address still names what was deleted, so undo returns to it.
  if (!id || removed?.id === id) return <List log={log} notice={notice} />;
  return (
    <Page title="Experiences">
      <Message title="This experience is not here" action={<Button onClick={() => go('experiences')}>See all experiences</Button>}>It may have been deleted, or a restore replaced it.</Message>
    </Page>
  );
}

/** On home: the weekly question, the quick log and the numbers. `open` is the experience whose form shows at first. */
export function CardView({ log, actions, open }: { log: Log; actions: Actions; open?: string }) {
  const { done, planned } = totals(log.hours, today());
  return (
    <>
      <WeekPrompt log={log} />
      <QuickLog log={log} actions={actions} open={open} />
      <Section title="Experiences" action={<Button onClick={() => go('experiences')}>Open experiences</Button>}>
        <Stats
          items={[
            { label: 'hours completed', value: showHours(done) },
            { label: 'more hours planned', value: showHours(planned) },
            { label: 'current experiences', value: log.experiences.filter((e) => e.status === 'current').length },
          ]}
        />
      </Section>
    </>
  );
}

function Card() {
  const { log, error, actions } = useLog();
  if (error) return <Message tone="bad" title="Your experiences could not be read">{error} Restart the app to try again.</Message>;
  return log && <CardView log={log} actions={actions} />;
}

const module: Module = {
  name: 'Experiences',
  Page: Experiences,
  cards: [Card],
  Settings: WeeklySetting,
  start: {
    title: 'Add your first experience',
    text: 'Volunteering, work, shadowing, research, clubs or awards. A type and a name are enough, and rough dates are fine.',
    action: 'Open experiences',
  },
  hasData,
  dated: readDated,
};
export default module;

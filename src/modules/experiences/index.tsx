import { useState } from 'react';
import { today } from '../../core/dates';
import type { Module } from '../../core/module';
import { go } from '../../core/navigation';
import { Button, Message, Page, Section, Stats } from '../../ui';
import { Detail } from './Detail';
import { ExperienceForm } from './forms';
import { List } from './List';
import { showHours, totals, type Log } from './log';
import { hasData, useLog } from './store';

/** Addresses: nothing for the list, `new`, an id, and an id with `edit`. */
function Experiences({ path: [id, part] }: { path: string[] }) {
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
    <Message key={removed.id} tone="good" title={`Deleted ${removed.what}`} action={<Button autoFocus onClick={bringBack}>Undo</Button>}>
      {undoError ? `It could not be brought back (${undoError}). Try again.` : 'Undo works until you change something else or leave Experiences.'}
    </Message>
  );
  const open = log.experiences.find((e) => e.id === id);
  const show = (to: string) => go('experiences', to);

  if (id === 'new') {
    return (
      <Page title="New experience" summary="Only a type and a name are needed. Everything else can wait.">
        <ExperienceForm log={log} save={actions.save} onDone={show} onCancel={() => go('experiences')} />
      </Page>
    );
  }
  if (open && part === 'edit') {
    return (
      <Page title={`Edit ${open.title}`}>
        <ExperienceForm key={open.id} log={log} experience={open} save={actions.save} onDone={show} onCancel={() => show(open.id)} />
      </Page>
    );
  }
  if (open) return <Detail key={open.id} log={log} experience={open} actions={actions} notice={notice} />;
  // After a delete the address still names what was deleted, so undo returns to it.
  if (!id || removed?.id === id) return <List log={log} notice={notice} />;
  return (
    <Page title="Experiences">
      <Message title="This experience is not here" action={<Button onClick={() => go('experiences')}>See all experiences</Button>}>It may have been deleted, or a restore replaced it.</Message>
    </Page>
  );
}

/** Home shows the numbers only. */
export function CardView({ log }: { log: Log }) {
  const { done, planned } = totals(log.hours, today());
  return (
    <Section title="Experiences" action={<Button onClick={() => go('experiences')}>Open experiences</Button>}>
      <Stats
        items={[
          { label: 'hours completed', value: showHours(done) },
          { label: 'more hours planned', value: showHours(planned) },
          { label: 'current experiences', value: log.experiences.filter((e) => e.status === 'current').length },
        ]}
      />
    </Section>
  );
}

function Card() {
  const { log, error } = useLog();
  if (error) return <Message tone="bad" title="Your experiences could not be read">{error} Restart the app to try again.</Message>;
  return log && <CardView log={log} />;
}

const module: Module = {
  name: 'Experiences',
  Page: Experiences,
  cards: [Card],
  start: {
    title: 'Add your first experience',
    text: 'Volunteering, work, shadowing, research, clubs or awards. A type and a name are enough, and rough dates are fine.',
    action: 'Open experiences',
  },
  hasData,
};
export default module;

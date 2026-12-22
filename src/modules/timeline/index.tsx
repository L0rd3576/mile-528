import { useEffect, useState } from 'react';
import { today } from '../../core/dates';
import type { DatedGroup, Module } from '../../core/module';
import { go } from '../../core/navigation';
import { Button, Facts, Message, Page, Section } from '../../ui';
import { EventForm, SetupForm } from './forms';
import { isPast, milestones } from './plan';
import { hasData, useTimeline, type Data } from './store';
import { View, when } from './View';

const NEXT = 3;

/** Addresses: nothing for the timeline, `setup`, `new`, and the id of an event or suggestion to change it. */
const Timeline: Module['Page'] = ({ path: [id], dated }) => {
  const { data, error, load, last, undo, actions } = useTimeline();
  const [groups, setGroups] = useState<DatedGroup[]>([]);
  const [groupsError, setGroupsError] = useState('');
  const [undoError, setUndoError] = useState('');
  useEffect(() => { dated().then(setGroups, (e) => setGroupsError(String(e))); }, [dated]);

  if (error) {
    return (
      <Page title="Timeline">
        <Message tone="bad" title="Your timeline could not be read" action={<Button onClick={() => void load()}>Try again</Button>}>{error} Nothing was deleted.</Message>
      </Page>
    );
  }
  if (!data) return <Page title="Timeline" />;
  const { plan, events } = data;
  const back = () => go('timeline');

  if (!plan || id === 'setup') {
    return (
      <Page title={plan ? 'Change setup' : 'Set up your timeline'} summary={plan ? 'Suggestions move with it. Anything you changed yourself stays as it is.' : 'A few questions, then you get suggested dates you can move or remove. Guesses are fine.'}>
        <SetupForm plan={plan} save={actions.savePlan} onDone={back} onCancel={plan ? back : undefined} />
      </Page>
    );
  }
  if (id === 'new') {
    return (
      <Page title="New event" summary="A name and a year are enough.">
        <EventForm save={actions.saveEvent} onDone={back} onCancel={back} />
      </Page>
    );
  }
  const open = milestones(plan, events, today()).shown.find((m) => m.id === id);
  if (open) {
    return (
      <Page title={`Change ${open.title}`} summary={open.suggestion && 'Your version replaces the suggestion, and changes to your setup will not move it.'}>
        <EventForm key={open.id} milestone={open} save={actions.saveEvent} onDone={back} onCancel={back} />
      </Page>
    );
  }
  if (id) {
    return (
      <Page title="Timeline">
        <Message title="This event is not here" action={<Button onClick={back}>See the timeline</Button>}>It may have been removed, or a restore replaced it.</Message>
      </Page>
    );
  }

  const takeBack = () => undo().then(() => setUndoError(''), (e) => setUndoError(String(e)));
  const notice = (
    <>
      {last && (
        <Message key={last.title} tone="good" title={last.title} action={<Button autoFocus onClick={takeBack}>Undo</Button>}>
          {undoError ? `It could not be brought back (${undoError}). Try again.` : 'Undo works until you change something else or leave the timeline.'}
        </Message>
      )}
      {groupsError && <Message tone="bad" title="Some entries are missing here">Your experiences could not be read ({groupsError}). Restart the app to try again.</Message>}
    </>
  );
  return <View plan={plan} events={events} groups={groups} actions={actions} notice={notice} />;
};

/** On home: what comes next. */
export function CardView({ data: { plan, events } }: { data: Data }) {
  if (!plan) return null;
  const now = today();
  const next = milestones(plan, events, now).shown.filter((m) => !isPast(m, now)).slice(0, NEXT);
  return (
    <Section title="Next dates" action={<Button onClick={() => go('timeline')}>Open timeline</Button>}>
      {next.length ? <Facts items={next.map((m) => ({ label: when(m), value: m.title }))} /> : <p className="ui-muted">Nothing ahead. Add an event, or change your setup.</p>}
    </Section>
  );
}

function Card() {
  const { data, error } = useTimeline();
  if (error) return <Message tone="bad" title="Your timeline could not be read">{error} Restart the app to try again.</Message>;
  return data && <CardView data={data} />;
}

const module: Module = {
  name: 'Timeline',
  Page: Timeline,
  cards: [Card],
  start: {
    title: 'Set up your timeline',
    text: 'Say when you graduate and whether you plan gap years. You get suggested MCAT and application dates that you can change.',
    action: 'Open timeline',
  },
  hasData,
};
export default module;

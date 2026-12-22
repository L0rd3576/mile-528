import { dated } from '../modules/experiences/log';
import { EventForm, SetupForm } from '../modules/timeline/forms';
import { milestones, type Event, type EventFields, type Plan } from '../modules/timeline/plan';
import type { Actions, Data } from '../modules/timeline/store';
import { View } from '../modules/timeline/View';
import { Button, Message, Page } from '../ui';
import { sampleLog } from './Experiences';
import { TODAY } from './sample';

const stamps = { created_at: '2026-12-01T18:00:00Z', updated_at: '2026-12-01T18:00:00Z', deleted_at: null };
const none = { calendar: null, current_term: null, graduation_term: null, gap_years: null, graduated_on: null, entry_year: null };
const student: Plan = { ...stamps, ...none, id: 'plan', graduated: 0, calendar: 'semester', current_term: '2026-fall', graduation_term: '2028-spring', gap_years: 1 };
const graduate: Plan = { ...stamps, ...none, id: 'plan', graduated: 1, graduated_on: '2024', entry_year: 2028 };
const event = (id: string, title: string, more: Partial<EventFields>): Event => ({ ...stamps, id, title, kind: 'other', start_on: null, end_on: null, note: null, hidden: 0, ...more });

const events = [
  event('mcat-late', 'MCAT', { kind: 'mcat', start_on: '2028-03-11', note: 'Registered at the test center near campus.' }),
  event('abroad', 'Semester in Lisbon', { kind: 'school', start_on: '2027-08', end_on: '2027-12' }),
  event('move', 'Move closer to family', { start_on: '2028' }),
  event('letters', 'Ask for recommendation letters', { kind: 'application', hidden: 1 }),
];
const old = [event('old-mcat', 'First MCAT', { kind: 'mcat', start_on: '2024-09-07' })];

/** Saving only works in the app. */
const refuse = () => Promise.reject(new Error('Samples cannot be saved.'));
const actions: Actions = { savePlan: refuse, saveEvent: refuse, remove: refuse, reset: refuse, bringBack: refuse };
const nothing = () => {};
const groups = [{ name: 'Experiences', items: dated(sampleLog) }];
const undo = <Message tone="good" title="Removed Ask for recommendation letters" action={<Button>Undo</Button>}>Undo works until you change something else or leave the timeline.</Message>;

export const sampleTimeline: Data = { plan: student, events };
/** The app's own timeline screens with sample entries. */
export const TIMELINE = {
  timeline: <View plan={student} events={events} groups={groups} actions={actions} notice={undo} />,
  'timeline-graduated': <View plan={graduate} events={old} groups={groups} actions={actions} />,
  'timeline-setup': (
    <Page title="Set up your timeline" summary="A few questions, then you get suggested dates you can move or remove. Guesses are fine.">
      <SetupForm plan={{ ...student, graduation_term: '2027-fall', gap_years: 0 }} save={refuse} onDone={nothing} />
    </Page>
  ),
  'timeline-edit': (
    <Page title="Change MCAT">
      <EventForm milestone={milestones(student, events, TODAY).shown.find((m) => m.id === 'mcat-late')} save={refuse} onDone={nothing} onCancel={nothing} />
    </Page>
  ),
};

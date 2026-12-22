import { lastWeek, today } from '../core/dates';
import { Brainstorm } from '../modules/experiences/Brainstorm';
import { Detail } from '../modules/experiences/Detail';
import { ExperienceForm } from '../modules/experiences/forms';
import { List } from '../modules/experiences/List';
import type { Answer, Experience, ExperienceFields, Hours, HoursFields, Log, Period, Session } from '../modules/experiences/log';
import { answerFields, questionsFor } from '../modules/experiences/questions';
import type { Actions } from '../modules/experiences/store';
import { Week } from '../modules/experiences/Week';
import { Button, Form, Message, Page, TextField } from '../ui';

const stamps = { created_at: '2026-12-01T18:00:00Z', updated_at: '2026-12-01T18:00:00Z', deleted_at: null };
const blank = { organization: null, status: 'finished', location: null, contact_name: null, contact_details: null, issuer: null, received_on: null, expires_on: null, notes: null } as const;
const e = (id: string, type: string, title: string, more: Partial<ExperienceFields> = {}): Experience => ({ ...stamps, ...blank, id, type, title, ...more });
const p = (experience_id: string, start_on: string | null, end_on: string | null = null): Period => ({ ...stamps, id: `${experience_id}.${start_on}`, experience_id, start_on, end_on });
const h = (experience_id: string, hours: number, start_on: string | null, more: Partial<HoursFields> = {}): Hours =>
  ({ ...stamps, id: `${experience_id}.${hours}.${start_on}`, experience_id, kind: 'done', hours, estimated: 0, start_on, end_on: null, note: null, ...more });
const session = (id: string, experience_id: string, question_id: string, done: number): Session => ({ ...stamps, id, experience_id, depth: 'quick', question_id, done });
const spring = session('spring', 'scribe', 'want-medicine', 1);
const winter = session('winter', 'scribe', 'mistake', 0);
const a = (from: Session, question: string, answer: string, day: string): Answer =>
  ({ ...stamps, ...answerFields(from, questionsFor('clinical-work', 'deep').find((q) => q.id === question)!, answer), created_at: `${day}T18:00:00Z` });

const log: Log = {
  experiences: [
    e('scribe', 'clinical-work', 'Medical scribe', {
      organization: 'Lakeside Family Clinic', status: 'current', location: 'Lakeside', contact_name: 'Priya Raman, clinic manager', contact_details: 'priya.raman@lakeside-family-clinic.example',
      notes: 'Write visit notes for two physicians.\nLearned to ask before assuming why someone missed a visit.',
    }),
    e('lab', 'research', 'Research assistant', { organization: 'Okafor Lab, cell biology', status: 'current' }),
    e('ed', 'clinical-volunteering', 'Emergency department volunteer', { organization: 'Mercy Hospital', status: 'current' }),
    e('coordinator', 'leadership', 'Volunteer coordinator', { organization: 'Mercy Hospital', status: 'planned' }),
    e('hospital-lab', 'clinical-work', 'Hospital lab assistant', { organization: 'Mercy Hospital' }),
    e('emt', 'certification', 'EMT certification', { organization: 'City College', issuer: 'State EMS office', received_on: '2025-05', expires_on: '2027-05-31' }),
    e('shadow', 'shadowing', 'Cardiology shadowing', { organization: 'Dr. Lena Ortiz' }),
    e('award', 'award', 'Dean’s list', { received_on: '2026' }),
  ],
  periods: [
    p('scribe', '2025-06', '2025-08'), p('scribe', '2026-06-08'), p('lab', '2026-01'), p('ed', '2025-09-13'),
    p('hospital-lab', '2025'), p('emt', '2025-01', '2025-05'), p('shadow', '2026-05', '2026-07'),
  ],
  hours: [
    h('scribe', 8, '2026-12-19'), h('scribe', 7.5, '2026-12-16', { note: 'First day with the new physician. Slower notes, better questions.' }),
    h('scribe', 296, '2025-06', { end_on: '2026-11', estimated: 1 }), h('scribe', 200, null, { kind: 'planned', estimated: 1 }), h('scribe', 24, null, { kind: 'planned', estimated: 1, end_on: '2026-11' }),
    h('lab', 264, '2026-01', { end_on: '2026-12' }), h('lab', 180, null, { kind: 'planned', estimated: 1 }), h('ed', 148, null, { estimated: 1 }),
    h('hospital-lab', 40, '2025', { estimated: 1 }), h('emt', 150, '2025-01', { end_on: '2025-05' }), h('shadow', 32, '2026-05', { end_on: '2026-07' }),
  ],
  sessions: [spring, winter],
  answers: [
    a(spring, 'usual-day', 'I typed the notes while the doctor talked, about 20 visits a day.', '2026-07-02'),
    a(spring, 'patient', 'A man who had missed three visits. The bus route had been cut and nobody had asked him.', '2026-07-02'),
    a(spring, 'changed-mind', 'I thought people who miss visits do not care. Then I saw how many could not get there.', '2026-07-02'),
    a(winter, 'usual-day', 'Now I also set up the rooms and train the new scribe.', '2026-12-19'),
    a(winter, 'mistake', 'I wrote the left knee instead of the right.', '2026-12-19'),
  ],
};

/** Saving only works in the app. */
const refuse = () => Promise.reject(new Error('Samples cannot be saved.'));
export const actions: Actions = { save: refuse, saveAll: refuse, change: refuse, remove: refuse };
const nothing = () => {};
/** Some of last week is logged, and one longer total may include it. */
const week = lastWeek(today());
const weekLog: Log = {
  ...log,
  hours: [...log.hours, h('scribe', 6, week.start), h('ed', 20, null, { end_on: week.end.slice(0, 7) })].map((x) => (x.hours === 20 ? { ...x, updated_at: new Date().toISOString() } : x)),
};
const scribe = log.experiences[0]!;
const emt = log.experiences.find((x) => x.id === 'emt')!;
const award = log.experiences.find((x) => x.id === 'award')!;

/** The app's own experience screens with sample entries. */
export const EXPERIENCES = {
  experiences: <List log={log} notice={<Message tone="good" title="Deleted Barista" action={<Button>Undo</Button>}>Undo works until you change something else or leave Experiences.</Message>} />,
  'experiences-empty': <List log={{ experiences: [], periods: [], hours: [], sessions: [], answers: [] }} />,
  'experiences-new': (
    <Page title="New experience" summary="Only a type and a name are needed. Everything else can wait.">
      <ExperienceForm log={log} saveAll={refuse} onDone={nothing} onCancel={nothing} />
    </Page>
  ),
  'experiences-restored': (
    <Page title="Change a stretch of time">
      <Form submit={refuse} action="Save dates" restored onCancel={nothing}>
        <TextField label="Year it started" defaultValue="2024" />
      </Form>
    </Page>
  ),
  'experiences-week': <Week log={weekLog} actions={actions} />,
  'experiences-edit': (
    <Page title="Edit EMT certification">
      <ExperienceForm log={log} experience={emt} saveAll={refuse} onDone={nothing} onCancel={nothing} />
    </Page>
  ),
  'experiences-detail': <Detail log={log} experience={scribe} actions={actions} />,
  'experiences-brainstorm': <Brainstorm log={log} experience={award} session={session('first', 'award', 'award-for', 0)} actions={actions} />,
  'experiences-brainstorm-middle': <Brainstorm log={log} experience={scribe} session={winter} actions={actions} />,
  'experiences-brainstorm-done': <Brainstorm log={log} experience={scribe} session={spring} actions={actions} />,
  'experiences-answer': <Detail log={log} experience={scribe} actions={actions} open={{ form: 'answer', answer: log.answers[1]! }} />,
  'experiences-certification': <Detail log={log} experience={emt} actions={actions} />,
  'experiences-log': <Detail log={log} experience={scribe} actions={actions} open={{ form: 'hours', entry: log.hours[2] }} />,
};
export const sampleLog = log;

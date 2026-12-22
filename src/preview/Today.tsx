import type { ReactNode } from 'react';
import { Bars, Button, LineChart, Message, Page, Section, Segments, Split, Stats, Table } from '../ui';
import type { Confidence } from './sample';

type Filter = Confidence | 'all';

/** Everything an arrangement of the MCAT screen can show and do. */
export type TodayData = {
  examOn: string;
  daysLeft: number;
  latest: number;
  target: number;
  tests: { label: string; value: number }[];
  sections: { name: string; score: number; change: number }[];
  calibration: { label: string; value: number; text: string; note: string }[];
  tasks: { id: string; title: string; why: string; minutes: number; opens?: boolean; done: boolean }[];
  minutesLeft: number;
  misses: { id: string; topic: string; lesson: string; felt: string; source: string; date: string }[];
  filters: { value: Filter; label: string }[];
  filter: Filter;
  /** The open form for logging a miss, if any. An arrangement only decides where it goes. */
  form: ReactNode;
  setFilter: (filter: Filter) => void;
  openForm: () => void;
  startQuestion: () => void;
  toggleTask: (id: string) => void;
};

declare module '../themes/style' {
  interface ScreenData { 'mcat-today': TodayData }
}

/** The shared arrangement, used by every style without its own. */
export function Today({ data: d }: { data: TodayData }) {
  return (
    <Page title="MCAT" summary={`Exam on ${d.examOn}`} action={<Button onClick={d.openForm}>Log a missed question</Button>}>
      {d.form}
      <Stats
        items={[
          { label: 'days left', value: d.daysLeft },
          { label: 'latest practice test', value: d.latest },
          { label: 'points to target', value: d.target - d.latest },
        ]}
      />
      <Split
        aside={
          <>
            <Section title="Practice tests">
              <LineChart label="Practice test scores by date" points={d.tests} target={d.target} min={494} max={516} />
              <Table
                label="Latest score by section" rows={d.sections} rowKey={(s) => s.name} stack={false}
                columns={[
                  { head: 'Section', cell: (s) => s.name },
                  { head: 'Score', kind: 'number', cell: (s) => <span className="ui-title">{s.score}</span> },
                  { head: 'Change', kind: 'number', cell: (s) => (s.change ? `+${s.change}` : 'Same') },
                ]}
              />
            </Section>
            <Section title="How well you judge yourself" note="How often you were right at each level of confidence.">
              <Bars track max={100} items={d.calibration} />
            </Section>
          </>
        }
      >
        <Section title="Today" action={<span className="ui-muted">{d.minutesLeft ? `${d.minutesLeft} minutes left` : 'All done'}</span>}>
          <ul className="pv-tasks">
            {d.tasks.map((t) => (
              <li key={t.id} className={t.done ? 'is-done' : undefined}>
                <label>
                  <input type="checkbox" className="ui-check" checked={t.done} onChange={() => d.toggleTask(t.id)} />
                  <span>
                    <span className="ui-title">{t.title}</span>
                    <span className="pv-why">{t.why}</span>
                  </span>
                </label>
                {t.opens && !t.done && <Button kind="primary" onClick={d.startQuestion}>Start</Button>}
                <span className="pv-minutes">{t.minutes} min</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section
          title="Missed questions"
          note="Confident misses come first, because you would not think to review them."
          action={<Segments label="Show misses by confidence" hideLabel options={d.filters} value={d.filter} onChange={d.setFilter} />}
        >
          {d.misses.length ? (
            <Table
              label="Missed questions" rows={d.misses} rowKey={(m) => m.id}
              columns={[
                { head: 'Topic and mistake', cell: (m) => <><div className="ui-title">{m.topic}</div><div className="ui-muted">{m.lesson}</div></> },
                { head: 'You felt', kind: 'nowrap', stackLabel: 'You felt', cell: (m) => m.felt },
                { head: 'From', kind: 'nowrap', stackLabel: 'From', cell: (m) => <>{m.source}<span className="ui-muted">, {m.date}</span></> },
              ]}
            />
          ) : (
            <Message title="No misses at this level">Choose All to see the rest.</Message>
          )}
        </Section>
      </Split>
    </Page>
  );
}

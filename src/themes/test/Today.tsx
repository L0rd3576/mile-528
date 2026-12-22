import { Bars, Button, LineChart, Message, Page, Section, Segments, Stats, Table } from '../../ui';
import type { Arrangement } from '../style';

/** Missed questions first as cards, then the plan, then charts side by side. */
export const Today: Arrangement<'mcat-today'> = ({ data: d }) => (
  <Page title={`${d.daysLeft} days`} summary={`MCAT on ${d.examOn}`} action={<Button kind="primary" onClick={d.openForm}>Log a missed question</Button>}>
    {d.form}
    <Section title="Missed questions" action={<Segments label="Show misses by confidence" hideLabel options={d.filters} value={d.filter} onChange={d.setFilter} />}>
      {d.misses.length ? (
        <ul className="test-cards" aria-label="Missed questions">
          {d.misses.map((m) => (
            <li key={m.id}>
              <h3>{m.topic}</h3>
              <span>{m.lesson}</span>
              <span className="ui-small">{m.felt}, {m.source}, {m.date}</span>
            </li>
          ))}
        </ul>
      ) : <Message title="No misses at this level">Choose All to see the rest.</Message>}
    </Section>
    <Section title="Today" action={<span>{d.minutesLeft ? `${d.minutesLeft} minutes left` : 'All done'}</span>}>
      <ul className="test-cards">
        {d.tasks.map((t) => (
          <li key={t.id} className={t.done ? 'is-done' : undefined}>
            <label>
              <input type="checkbox" className="ui-check" checked={t.done} onChange={() => d.toggleTask(t.id)} />
              <span className="ui-title">{t.title}</span>
            </label>
            <span>{t.why} {t.minutes} min</span>
            {t.opens && !t.done && <Button kind="primary" onClick={d.startQuestion}>Start</Button>}
          </li>
        ))}
      </ul>
    </Section>
    <div className="test-pair">
      <Section title="Practice tests">
        <Stats items={[{ label: 'latest practice test', value: d.latest }, { label: 'points to target', value: d.target - d.latest }]} />
        <LineChart label="Practice test scores by date" points={d.tests} target={d.target} min={494} max={516} />
      </Section>
      <Section title="How well you judge yourself">
        <Bars track max={100} items={d.calibration} />
        <Table
          label="Latest score by section" rows={d.sections} rowKey={(s) => s.name} stack={false}
          columns={[
            { head: 'Section', cell: (s) => s.name },
            { head: 'Score', kind: 'number', cell: (s) => s.score },
            { head: 'Change', kind: 'number', cell: (s) => (s.change ? `+${s.change}` : 'Same') },
          ]}
        />
      </Section>
    </div>
  </Page>
);

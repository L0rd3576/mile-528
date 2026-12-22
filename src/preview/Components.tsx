import { useState } from 'react';
import { Bars, Button, Choices, Message, Page, Section, Segments, SelectField, TextField } from '../ui';

/** Every control state in one place, including ones the sample screens rarely show. */
export function Components() {
  const [size, setSize] = useState<'day' | 'week'>('day');
  const [answer, setAnswer] = useState('b');
  const [presses, setPresses] = useState(0);
  const press = () => setPresses((n) => n + 1);
  return (
    <Page title="Components" summary="Each shared part and its states.">
      <Section title="Buttons" note={`Pressed ${presses} times.`}>
        <div className="ui-form-actions">
          <Button kind="primary" onClick={press}>Primary</Button>
          <Button onClick={press}>Normal</Button>
          <Button kind="text" onClick={press}>Text</Button>
          <Button disabled>Unavailable</Button>
        </div>
      </Section>
      <Section title="Fields">
        <div className="ui-form">
          <TextField label="Place" defaultValue="Mercy Hospital" />
          <TextField label="Hours" defaultValue="40" error="Enter hours between 0 and 24." />
          <SelectField label="Type" options={[{ value: 'r', label: 'Research' }, { value: 's', label: 'Shadowing' }]} />
          <Segments label="Plan by" options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} value={size} onChange={setSize} />
        </div>
        <Choices
          label="Choices" value={answer} onChange={setAnswer}
          options={[{ value: 'a', label: 'First answer' }, { value: 'b', label: 'Second answer' }]}
        />
      </Section>
      <Section title="Bars">
        <Bars max={100} items={[{ label: 'Research', value: 55, extra: 30, text: '55', note: '30 more planned' }, { label: 'Shadowing', value: 20, text: '20' }]} />
      </Section>
      <Section title="Messages">
        <div className="pv-stack">
          <Message title="No missed questions yet" action={<Button onClick={press}>Log a missed question</Button>}>
            Log questions you miss anywhere, such as UWorld or AAMC. They decide what you study next.
          </Message>
          <Message tone="bad" title="Your hours were not saved" action={<Button onClick={press}>Try again</Button>}>
            The file is in use by another program. Close it, then try again. Nothing you typed is lost.
          </Message>
          <Message tone="good" title="Correct">X competes with the substrate, so Vmax does not change.</Message>
        </div>
      </Section>
    </Page>
  );
}

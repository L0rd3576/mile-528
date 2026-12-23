import { useEffect, useState } from 'react';
import { useDraft } from '../../../core/drafts';
import { go } from '../../../core/navigation';
import { Button, CheckField, Form, Message, Page, RangeField, Section, SelectField, TextField } from '../../../ui';
import { outline, topics } from '../library';
import type { Activities } from './activity';
import { sectionOf, type Which } from './content';
import { LENGTHS, lengthText, MOST, needed, percent, shares, THINKING, timeText, weightOf, WHICH, type NamedRecipe, type Recipe } from './mix';
import { advise, gather, type Advice, type Person } from './pool';

/** What a recipe leaves, for the message about it. */
export type Fit = { count: number; needed: number; advice: Advice[] };
export async function fitOf(recipe: Recipe, activities: Activities, person: Person): Promise<Fit> {
  const [{ count }, wanted] = [await gather(recipe, activities, person), needed(recipe, activities)];
  // Without a length, only nothing is too few.
  const least = wanted === Infinity ? 1 : wanted;
  return { count, needed: least, advice: count < least ? await advise(recipe, count, activities, person) : [] };
}

/** Buttons that loosen one choice each. */
export const Loosen = ({ advice, use }: { advice: Advice[]; use: (recipe: Recipe) => void }) => advice.map((a) => (
  <Button key={a.label} onClick={() => use(a.recipe)}>{a.label} (about {a.count})</Button>
));

/** Says plainly when the choices leave little, and what would help. */
export function FitMessage({ fit: { count, needed: least, advice }, use }: { fit: Fit; use: (recipe: Recipe) => void }) {
  if (count >= least) return null;
  return (
    <Message
      title={count ? `Only about ${count} ${count === 1 ? 'item fits' : 'items fit'} these choices` : 'Nothing fits these choices right now'}
      action={advice.length > 0 && <div className="ui-form-actions ui-wrap"><Loosen advice={advice} use={use} /></div>}
    >
      {count > 0 && `This length needs about ${least}, so the session would end early. `}
      {advice.length ? 'You can get more by loosening a choice:' : count ? 'That is all the library has for now.' : 'The library has nothing to practice yet.'}
    </Message>
  );
}

const lengthId = (l: Recipe['length']) => `${l.unit} ${l.amount}`;
const toggled = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));

type Props = {
  /** What it opens with. */
  recipe: Recipe;
  /** The user's own mix or a shipped recipe that is being changed. */
  from?: NamedRecipe;
  mine: boolean;
  activities: Activities;
  person: Person;
  begin: (recipe: Recipe) => void;
  save: (name: string, recipe: Recipe) => Promise<void>;
  remove: () => Promise<void>;
};

/** Every choice of a session. It can be started as it is, or saved under a name. */
export function Mixer({ recipe, from, mine, activities, person, begin, save, remove }: Props) {
  const { styles, choices, length } = recipe;
  const { values, set, clear, restored } = useDraft(`mcat/mix/${from?.id ?? 'new'}`, 'Your mix', { name: mine ? from!.name : '', styles, choices, length }, true);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const [fit, setFit] = useState<Fit | null>(null);
  const now: Recipe = { styles: values.styles, choices: values.choices, length: values.length };
  const share = shares(now.styles, activities);
  const empty = !Object.values(share).some(Boolean);
  const kinds = new Set(Object.keys(activities).filter((id) => share[id]).map((id) => activities[id]!.thinking));
  const deeper = Object.entries(activities).filter(([, a]) => a.thinking !== 'recognise').map(([, a]) => a.name);
  const choose = (change: Partial<Recipe['choices']>) => set({ choices: { ...values.choices, ...change } });

  const asked = JSON.stringify(now);
  useEffect(() => {
    let current = true;
    void fitOf(JSON.parse(asked) as Recipe, activities, person).then((f) => { if (current) setFit(f); }, () => { if (current) setFit(null); });
    return () => { current = false; };
  }, [asked, activities, person]);

  const start = () => {
    // A mix without a name is remembered as the last one used, so it is not unsaved work.
    if (!from) clear();
    begin(now);
  };
  const lengths = LENGTHS.some((l) => lengthId(l) === lengthId(now.length)) ? LENGTHS : [now.length, ...LENGTHS];
  const offered = outline.sections.map((s) => ({ ...s, topics: topics.filter((t) => sectionOf(t.id) === s.id) })).filter((s) => s.topics.length);

  return (
    <Page
      title={from ? `Change ${from.name}` : 'Make your own mix'} summary="Choose how to study and what. Start it as it is, or save it to use again."
      action={<Button kind="text" onClick={() => go('mcat', 'study')}>All ways to practice</Button>}
    >
      {restored && <p className="ui-muted ui-small">You changed this before, and it is not saved yet.</p>}
      <Section title="How to study" note="Each style gets its share of the items. A style at 0 never appears. When a style cannot be used for a concept, the others take its turn.">
        <div className="ui-form">
          {Object.entries(activities).map(([id, a]) => (
            <RangeField
              key={id} label={a.name} text={percent(share[id]!)} hint={`${a.about} ${THINKING[a.thinking]}, ${timeText(a.seconds)}.`}
              max={MOST} value={weightOf(values.styles, id)} onChange={(e) => set({ styles: { ...values.styles, [id]: Number(e.target.value) } })}
            />
          ))}
        </div>
        {kinds.size === 1 && kinds.has('recognise') && deeper.length > 0 && (
          <p className="ui-muted ui-text">This mix only asks you to recognise answers. Recalling and applying teach more, so you could add {deeper.join(' or ')}.</p>
        )}
      </Section>
      <Section title="What to study" note="With no section or topic chosen, everything is included.">
        <div className="ui-form">
          <SelectField
            label="Which concepts" value={values.choices.which} onChange={(e) => choose({ which: e.target.value as Which })}
            options={Object.entries(WHICH).map(([value, label]) => ({ value, label }))}
          />
          <SelectField
            label="How long" value={lengthId(now.length)} onChange={(e) => set({ length: lengths.find((l) => lengthId(l) === e.target.value)! })}
            options={lengths.map((l) => ({ value: lengthId(l), label: lengthText(l) }))}
          />
          <CheckField label="Only what I got wrong or guessed the last time" checked={values.choices.hard} onChange={(hard) => choose({ hard })} />
          {offered.map((s) => (
            <fieldset key={s.id} className="ui-field is-wide">
              <legend className="ui-field-label">{s.name}</legend>
              <CheckField label="The whole section" checked={values.choices.sections.includes(s.id)} onChange={(on) => choose({ sections: toggled(values.choices.sections, s.id, on) })} />
              {s.topics.map((t) => (
                <CheckField key={t.id} label={t.name} checked={values.choices.topics.includes(t.id)} onChange={(on) => choose({ topics: toggled(values.choices.topics, t.id, on) })} />
              ))}
            </fieldset>
          ))}
        </div>
      </Section>
      {empty ? <Message title="No style is chosen">Give at least one style a share above 0.</Message>
        : fit && <FitMessage fit={fit} use={(r) => set({ styles: r.styles, choices: r.choices })} />}
      <div className="ui-form-actions ui-wrap">
        <Button kind="primary" disabled={empty} onClick={start}>Start</Button>
      </div>
      <Section title={mine ? 'Save your changes' : 'Save it to use again'}>
        <Form
          action="Save"
          submit={async () => {
            setTried(true);
            if (!values.name.trim() || empty) return;
            await save(values.name.trim(), now);
            clear();
            go('mcat', 'study');
          }}
          more={mine && <Button kind="text" onClick={() => void remove().catch((e) => setError(String(e)))}>Delete this mix</Button>}
        >
          <TextField
            label="Name" value={values.name} onChange={(e) => set({ name: e.target.value })}
            error={!tried ? undefined : !values.name.trim() ? 'Give it a name.' : empty ? 'Give at least one style a share first.' : undefined}
          />
        </Form>
        {error && <Message tone="bad" title="This mix was not deleted">{error} Try again.</Message>}
      </Section>
    </Page>
  );
}

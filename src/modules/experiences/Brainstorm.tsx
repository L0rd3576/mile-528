import { useState } from 'react';
import { useAutosave } from '../../core/drafts';
import { go } from '../../core/navigation';
import { Button, Form, Message, Page, Section, TextArea } from '../../ui';
import { AnswerList } from './Answers';
import { PRIVACY } from './forms';
import type { Experience, Log, Session } from './log';
import { answerFields, answerId, placeOf, questionsFor, type Question } from './questions';
import type { Actions } from './store';

type Props = { log: Log; experience: Experience; session: Session; actions: Actions };

/** One session: its questions one at a time, then what was written. */
export function Brainstorm({ log, experience: e, session, actions }: Props) {
  const questions = questionsFor(e.type, session.depth);
  const at = placeOf(session, questions, log.answers);
  const question = questions[at]!;
  if (session.done) return <Finished log={log} experience={e} session={session} actions={actions} />;
  return (
    <Page title={`Brainstorm: ${e.title}`} summary={`Question ${at + 1} of ${questions.length}`}>
      <Ask
        key={answerId(session, question)} title={e.title} session={session} question={question} first={at === 0} actions={actions}
        saved={log.answers.find((a) => a.id === answerId(session, question))?.answer ?? ''}
        before={questions[at - 1]} after={questions[at + 1]}
      />
    </Page>
  );
}

type AskProps = { title: string; session: Session; question: Question; saved: string; first: boolean; before?: Question; after?: Question; actions: Actions };

function Ask({ title, session, question, saved, first, before, after, actions }: AskProps) {
  // Not the key of the form that edits an answer, which must not open because of this one.
  const { text, type, flush, error, saved: isSaved } = useAutosave(
    `experiences/${session.experience_id}/brainstorm/${answerId(session, question)}`, `Brainstorm: ${title}`, saved,
    (answer) => actions.save('answers', answerFields(session, question, answer)),
  );
  const [moveError, setMoveError] = useState('');

  /** The answer is saved before anything moves, and a failure stays on this question. */
  const move = async (fields: { question_id: string } | { done: number }) => {
    if (await flush()) await actions.save('sessions', { id: session.id, ...fields });
  };
  const back = (to: Question) => move({ question_id: to.id }).then(() => setMoveError(''), (reason) => setMoveError(String(reason)));
  const stop = async () => {
    if (await flush()) go('experiences', session.experience_id);
  };

  return (
    <Section title={question.ask}>
      <Form
        submit={() => move(after ? { question_id: after.id } : { done: 1 })}
        action={!after ? 'Finish' : text.trim() ? 'Next' : 'Skip'}
        more={
          <>
            {before && <Button onClick={() => void back(before)}>Back</Button>}
            <Button kind="text" onClick={() => void stop()}>Stop for now</Button>
          </>
        }
      >
        <TextArea
          label="Your answer" aria-label={`${question.ask} Your answer`} autoFocus rows={5}
          hint={[question.hint, first && PRIVACY].filter(Boolean).join(' ')}
          value={text} onChange={(ev) => type(ev.target.value)}
        />
        {!error && <p className="ui-field is-wide ui-muted ui-small">{!isSaved ? 'Saving' : text ? 'Saved' : 'Your answer is saved as you type.'}</p>}
        {(error || moveError) && (
          <div className="ui-field is-wide">
            <Message tone="bad" title={error ? 'Your answer is not saved yet' : 'That did not work'}>{error || moveError} What you typed is still here. Try again.</Message>
          </div>
        )}
      </Form>
    </Section>
  );
}

function Finished({ log, experience: e, session, actions }: Props) {
  const [error, setError] = useState('');
  const answers = log.answers.filter((a) => a.session_id === session.id);
  const next = session.depth === 'quick' ? questionsFor(e.type, 'deep').slice(questionsFor(e.type, 'quick').length) : [];
  const deeper = () => actions.save('sessions', { id: session.id, depth: 'deep', question_id: next[0]!.id, done: 0 }).then(() => setError(''), (reason) => setError(String(reason)));
  return (
    <Page title="Brainstorm finished" summary={e.title}>
      {error && <Message tone="bad" title="That did not work">{error} Your answers are saved. Try again.</Message>}
      <Section
        title={answers.length ? 'What you wrote down' : 'Nothing written this time'}
        note={answers.length ? 'These are notes for later, and they are saved with the experience. You can change them there.' : 'That is fine. The questions stay on the experience for when something comes back to you.'}
      >
        <AnswerList answers={answers} />
      </Section>
      <div className="ui-form-actions">
        <Button kind="primary" onClick={() => go('experiences', e.id)}>Back to the experience</Button>
        {next.length > 0 && <Button onClick={() => void deeper()}>Go deeper: {next.length} more questions</Button>}
      </div>
    </Page>
  );
}

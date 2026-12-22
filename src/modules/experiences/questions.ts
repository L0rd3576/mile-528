// The brainstorm's questions, and where a session stands. No screens and no database here.
import type { Answer, AnswerFields, Session } from './log';
import data from './questions.json';

export type Depth = 'quick' | 'deep';
export type Topic = 'fact' | 'moment' | 'learned' | 'matters';
export type Question = { id: string; topic: Topic; ask: string; hint?: string };

/** In the order they are shown. */
export const TOPICS: { value: Topic; label: string }[] = [
  { value: 'fact', label: 'Facts' },
  { value: 'moment', label: 'Moments' },
  { value: 'learned', label: 'What I learned' },
  { value: 'matters', label: 'Why it matters' },
];

const QUESTIONS = data.questions as Record<string, Omit<Question, 'id'>>;
const SETS: Record<string, Record<Depth, string[]>> = data.sets;

/** The questions for a type. Deep is the quick ones and then more, so a quick session can go on as a deep one. */
export function questionsFor(type: string, depth: Depth): Question[] {
  const set = SETS[type] ?? SETS.other!;
  return [...set.quick, ...(depth === 'deep' ? set.deep : [])].map((id) => ({ id, ...QUESTIONS[id]! }));
}

/** The number of the question to continue with, from 0. After the type changed, it is the first one without an answer. */
export function placeOf(session: Session, questions: Question[], answers: Answer[]) {
  const at = questions.findIndex((q) => q.id === session.question_id);
  if (at >= 0) return at;
  const answered = new Set(answers.filter((a) => a.session_id === session.id).map((a) => a.question_id));
  return Math.max(0, questions.findIndex((q) => !answered.has(q.id)));
}

/** A session has one answer to a question, so saving it again never adds a second. */
export const answerId = (session: Session, question: Question) => `${session.id}.${question.id}`;

export const answerFields = (session: Session, question: Question, answer: string): AnswerFields & { id: string } => ({
  id: answerId(session, question), experience_id: session.experience_id, session_id: session.id,
  question_id: question.id, question: question.ask, topic: question.topic, answer,
});

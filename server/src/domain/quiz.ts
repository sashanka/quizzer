export const QUESTION_TYPES = [
  'multiple_choice', 'true_false', 'short_answer', 'long_answer', 'fill_in_blank',
] as const;
export type QuestionType = typeof QUESTION_TYPES[number];
export interface QuizQuestion {
  type: QuestionType;
  question: string;
  options?: string[];
  answer: string;
}
export interface QuizSection {
  title?: string;
  description?: string;
  questions: QuizQuestion[];
}
export interface Quiz {
  title: string;
  description?: string;
  sections: QuizSection[];
}
export interface SkippedQuestion {
  sectionIndex: number;
  questionIndex: number;
  path: string;
  question?: string;
  reasons: string[];
}
export interface QuizValidationResult {
  quiz: Quiz;
  skippedQuestions: SkippedQuestion[];
}

export class QuizValidationError extends Error {
  constructor(path: string, reason: string, public readonly skippedQuestions: SkippedQuestion[] = []) {
    super(`Invalid quiz: ${path} ${reason}`);
    this.name = 'QuizValidationError';
  }
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new QuizValidationError(path, 'must be an object');
  }
  return value as Record<string, unknown>;
}
function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new QuizValidationError(path, 'must be a nonempty string');
  }
  return value;
}
function optionalText(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new QuizValidationError(path, 'must be a string when provided');
  return value;
}
const normalized = (value: string) => value.trim().toLowerCase();

function inspectQuestion(
  value: unknown, sectionIndex: number, questionIndex: number, seen: Set<string>,
): { question?: QuizQuestion; issue?: SkippedQuestion } {
  const path = `sections[${sectionIndex}].questions[${questionIndex}]`;
  const reasons: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { issue: { sectionIndex, questionIndex, path, reasons: ['question must be an object'] } };
  }
  const input = value as Record<string, unknown>;
  const type = typeof input.type === 'string' ? normalized(input.type) : '';
  if (!QUESTION_TYPES.some(candidate => candidate === type)) reasons.push('type is unsupported');
  if (typeof input.question !== 'string' || !input.question.trim()) reasons.push('question text must be nonempty');
  if (typeof input.answer !== 'string' || !input.answer.trim()) reasons.push('answer must be a nonempty string');

  let options: string[] | undefined;
  if (input.options !== undefined) {
    if (!Array.isArray(input.options) ||
        !input.options.every(option => typeof option === 'string' && option.trim())) {
      reasons.push('options must contain nonempty strings');
    } else {
      options = input.options as string[];
    }
  }
  if (type === 'multiple_choice') {
    if (!options || options.length < 2) reasons.push('multiple choice needs at least two options');
    if (options && new Set(options.map(normalized)).size !== options.length) {
      reasons.push('options must be distinct');
    }
    if (options && !options.includes(input.answer as string)) reasons.push('answer must exactly match one option');
  }
  if (type === 'true_false' && input.answer !== 'True' && input.answer !== 'False') {
    reasons.push('true/false answer must be "True" or "False"');
  }
  const question = typeof input.question === 'string' ? input.question : undefined;
  const key = question ? normalized(question) : '';
  if (key && seen.has(key)) reasons.push('question duplicates an earlier valid question');
  if (reasons.length) return { issue: { sectionIndex, questionIndex, path, question, reasons } };

  seen.add(key);
  return {
    question: {
      type: type as QuestionType, question: question!, answer: input.answer as string,
      ...(options ? { options } : {}),
    },
  };
}

// Validate the complete structure before export; question-level problems are
// collected, never silently dropped. The original input is not mutated.
export function parseQuiz(value: unknown): QuizValidationResult {
  const input = object(value, 'quiz');
  const title = text(input.title, 'title');
  const description = optionalText(input.description, 'description');
  if (!Array.isArray(input.sections) || !input.sections.length) {
    throw new QuizValidationError('sections', 'must be a nonempty array');
  }
  const skippedQuestions: SkippedQuestion[] = [];
  const seen = new Set<string>();
  const sections: QuizSection[] = [];
  input.sections.forEach((value, sectionIndex) => {
    const path = `sections[${sectionIndex}]`;
    const section = object(value, path);
    const title = optionalText(section.title, `${path}.title`);
    const description = optionalText(section.description, `${path}.description`);
    if (!Array.isArray(section.questions)) throw new QuizValidationError(`${path}.questions`, 'must be an array');
    const questions: QuizQuestion[] = [];
    section.questions.forEach((value, questionIndex) => {
      const result = inspectQuestion(value, sectionIndex, questionIndex, seen);
      if (result.issue) skippedQuestions.push(result.issue);
      if (result.question) questions.push(result.question);
    });
    // Do not add empty section headers/pages to the Google Form.
    if (questions.length) sections.push({ title, description, questions });
  });
  if (!sections.length) throw new QuizValidationError('questions', 'contains no valid questions', skippedQuestions);
  return { quiz: { title, description, sections }, skippedQuestions };
}

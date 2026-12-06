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

export class QuizValidationError extends Error {
  constructor(path: string, reason: string) {
    super(`Invalid quiz: ${path} ${reason}`);
    this.name = 'QuizValidationError';
  }
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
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
  if (typeof value !== 'string') {
    throw new QuizValidationError(path, 'must be a string when provided');
  }
  return value;
}

function items(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new QuizValidationError(path, 'must be a nonempty array');
  }
  return value;
}

function normalized(value: string): string {
  return value.trim().toLowerCase();
}

function question(value: unknown, path: string): QuizQuestion {
  const input = object(value, path);
  const type = input.type;
  if (typeof type !== 'string' || !QUESTION_TYPES.some(candidate => candidate === type)) {
    throw new QuizValidationError(`${path}.type`, 'is unsupported');
  }

  const result: QuizQuestion = {
    type: type as QuestionType,
    question: text(input.question, `${path}.question`),
    answer: text(input.answer, `${path}.answer`),
  };

  if (input.options !== undefined) {
    result.options = items(input.options, `${path}.options`).map((option, index) =>
      text(option, `${path}.options[${index}]`));
  }

  if (result.type === 'multiple_choice') {
    if (!result.options || result.options.length < 2) {
      throw new QuizValidationError(`${path}.options`, 'must contain at least two choices');
    }
    if (new Set(result.options.map(normalized)).size !== result.options.length) {
      throw new QuizValidationError(`${path}.options`, 'must contain distinct choices');
    }
    if (!result.options.includes(result.answer)) {
      throw new QuizValidationError(`${path}.answer`, 'must exactly match one choice');
    }
  } else if (result.type === 'true_false') {
    if (result.answer !== 'True' && result.answer !== 'False') {
      throw new QuizValidationError(`${path}.answer`, 'must be "True" or "False"');
    }
  }

  return result;
}

// Treat model output and saved JSON as untrusted. Build an explicit, typed
// contract so validation happens before any Google Forms side effects.
export function parseQuiz(value: unknown): Quiz {
  const input = object(value, 'quiz');
  const seenQuestions = new Set<string>();
  const sections = items(input.sections, 'sections').map((value, sectionIndex) => {
    const path = `sections[${sectionIndex}]`;
    const section = object(value, path);
    const questions = items(section.questions, `${path}.questions`).map((value, index) => {
      const questionPath = `${path}.questions[${index}]`;
      const parsed = question(value, questionPath);
      const key = normalized(parsed.question);
      if (seenQuestions.has(key)) {
        throw new QuizValidationError(`${questionPath}.question`, 'duplicates an earlier question');
      }
      seenQuestions.add(key);
      return parsed;
    });
    return {
      title: optionalText(section.title, `${path}.title`),
      description: optionalText(section.description, `${path}.description`),
      questions,
    };
  });

  return {
    title: text(input.title, 'title'),
    description: optionalText(input.description, 'description'),
    sections,
  };
}

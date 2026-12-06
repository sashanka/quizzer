import { parseQuiz, QuizValidationError, QUESTION_TYPES } from './quiz';

const multipleChoice = () => ({
  type: 'multiple_choice',
  question: 'Which color is named here?',
  options: ['Blue', 'Red'],
  answer: 'Blue',
});

const quiz = (question: unknown = multipleChoice()) => ({
  title: 'Synthetic quiz',
  sections: [{ title: 'Section', questions: [question] }],
});

describe('quiz validation', () => {
  it('preserves exact answer/option text and accepts valid multiple choice', () => {
    const input = quiz();
    expect(parseQuiz(input)).toEqual(input);
  });

  it.each(QUESTION_TYPES.filter(type => type !== 'multiple_choice'))(
    'accepts the supported %s type',
    type => {
      const answer = type === 'true_false' ? 'True' : 'A synthetic answer';
      expect(parseQuiz(quiz({ type, question: 'A synthetic question?', answer }))
        .sections[0].questions[0].answer).toBe(answer);
    },
  );

  it.each([null, [], {}, { title: 'Missing sections' }, { title: 'Empty', sections: [] }])(
    'rejects incomplete quiz input %#',
    input => expect(() => parseQuiz(input)).toThrow(QuizValidationError),
  );

  it.each([
    { ...multipleChoice(), options: undefined },
    { ...multipleChoice(), options: ['Blue'] },
    { ...multipleChoice(), options: ['Blue', ' blue '] },
    { ...multipleChoice(), options: ['Blue', ''] },
    { ...multipleChoice(), options: ['Blue', 42] },
    { ...multipleChoice(), answer: 'blue' },
    { ...multipleChoice(), answer: '' },
    { ...multipleChoice(), question: ' ' },
    { ...multipleChoice(), type: 'unsupported' },
    { type: 'true_false', question: 'A question?', answer: true },
    { type: 'true_false', question: 'A question?', answer: 'true' },
  ])('rejects semantically invalid question %#', input => {
    expect(() => parseQuiz(quiz(input))).toThrow(QuizValidationError);
  });

  it('rejects empty sections and invalid optional fields', () => {
    expect(() => parseQuiz({ title: 'Quiz', sections: [{ questions: [] }] }))
      .toThrow('sections[0].questions');
    expect(() => parseQuiz({ ...quiz(), description: 42 })).toThrow('description');
  });

  it('rejects duplicate question text across sections', () => {
    const input = quiz();
    input.sections.push({
      title: 'Another section',
      questions: [{ ...multipleChoice(), question: ' which color is named here? ' }],
    });
    expect(() => parseQuiz(input)).toThrow('duplicates an earlier question');
  });

  it('reports a field path without including private input values', () => {
    const input = quiz({ ...multipleChoice(), answer: 'PRIVATE_MARKER' });
    expect(() => parseQuiz(input)).toThrow('sections[0].questions[0].answer');
    try {
      parseQuiz(input);
    } catch (error) {
      expect(String(error)).not.toContain('PRIVATE_MARKER');
    }
  });
});

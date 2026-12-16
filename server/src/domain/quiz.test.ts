import { parseQuiz, QuizValidationError, QUESTION_TYPES } from './quiz';
const choice = () => ({
  type: 'multiple_choice', question: 'Choose a color.', options: ['Blue', 'Red'], answer: 'Blue',
});
const quiz = (questions: unknown[] = [choice()]) => ({
  title: 'Synthetic quiz', sections: [{ title: 'Section', questions }],
});
describe('quiz validation', () => {
  it('normalizes types without mutating input or answer text', () => {
    const input = quiz([{ ...choice(), type: ' MULTIPLE_CHOICE ' }]);
    const original = JSON.stringify(input);
    const result = parseQuiz(input);
    expect(result.quiz.sections[0].questions[0]).toEqual(choice());
    expect(result.skippedQuestions).toEqual([]);
    expect(JSON.stringify(input)).toBe(original);
  });
  it.each(QUESTION_TYPES.filter(t => t !== 'multiple_choice'))('accepts %s', type => {
    const result = parseQuiz(quiz([{ type: type.toUpperCase(), question: 'Q?', answer: type === 'true_false' ? 'True' : 'Answer' }]));
    expect(result.quiz.sections[0].questions[0].type).toBe(type);
  });
  it.each([null, [], {}, { title: 'Quiz' }, { title: 'Quiz', sections: [] },
    { title: ' ', sections: [{ questions: [choice()] }] },
    { title: 'Quiz', sections: [{ questions: 'wrong shape' }] },
  ])('rejects structural problems %#', input => expect(() => parseQuiz(input)).toThrow(QuizValidationError));
  it('collects every per-question problem and retains good questions', () => {
    const result = parseQuiz(quiz([
      choice(),
      { type: 'unknown', question: '', answer: '' },
      { ...choice(), question: 'Different?', options: ['Blue', ' blue '], answer: 'Z' },
      { ...choice(), question: ' choose a color. ' },
      { type: 'short_answer', question: 'Final?', answer: 'Good' },
    ]));
    expect(result.quiz.sections[0].questions).toHaveLength(2);
    expect(result.skippedQuestions.map(s => s.questionIndex)).toEqual([1, 2, 3]);
    expect(result.skippedQuestions[0].reasons).toHaveLength(3);
    expect(result.skippedQuestions[1].reasons).toHaveLength(2);
    expect(result.skippedQuestions[2].reasons[0]).toMatch(/duplicates/);
  });
  it('keeps 65 good questions from a 66-question quiz with one blank answer', () => {
    const questions = Array.from({ length: 66 }, (_, i) => ({
      type: 'short_answer', question: `Question ${i}?`, answer: i === 10 ? '' : 'Answer',
    }));
    const result = parseQuiz(quiz(questions));
    expect(result.quiz.sections[0].questions).toHaveLength(65);
    expect(result.skippedQuestions[0].path).toBe('sections[0].questions[10]');
  });
  it('keeps 89 questions from a 90-question quiz with one duplicate', () => {
    const questions = Array.from({ length: 90 }, (_, i) => ({
      type: 'short_answer', question: `Question ${i === 89 ? 0 : i}?`, answer: 'Answer',
    }));
    const result = parseQuiz(quiz(questions));
    expect(result.quiz.sections[0].questions).toHaveLength(89);
    expect(result.skippedQuestions).toHaveLength(1);
  });
  it('removes empty sections and reports original positions', () => {
    const result = parseQuiz({ title: 'Quiz', sections: [
      { title: 'Bad', questions: [{ ...choice(), answer: 'Z' }] },
      { title: 'Good', questions: [choice()] },
    ] });
    expect(result.quiz.sections).toHaveLength(1);
    expect(result.quiz.sections[0].title).toBe('Good');
    expect(result.skippedQuestions[0].sectionIndex).toBe(0);
  });
  it('does not let a rejected question suppress a valid later version', () => {
    expect(parseQuiz(quiz([{ ...choice(), answer: '' }, choice()])).quiz.sections[0].questions).toEqual([choice()]);
  });
  it.each([null, { ...choice(), options: undefined }, { ...choice(), options: ['Blue'] },
    { ...choice(), options: ['Blue', 42] }, { ...choice(), answer: 'blue' },
    { type: 'true_false', question: 'Q?', answer: true },
  ])('reports unusable questions when none remain %#', input => {
    try {
      parseQuiz(quiz([input]));
      throw new Error('Expected validation failure');
    } catch (error) {
      expect(error).toBeInstanceOf(QuizValidationError);
      expect((error as QuizValidationError).skippedQuestions).toHaveLength(1);
    }
  });
  it('rejects all-empty sections', () => expect(() => parseQuiz(quiz([]))).toThrow('no valid questions'));
});

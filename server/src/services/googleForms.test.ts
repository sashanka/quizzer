import { createGoogleForm } from './googleForms';
import { google } from 'googleapis';

// jest.mock is hoisted, so this import resolves to the mock below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockForms = () => (google.forms as any)().forms;


jest.mock('googleapis', () => {
  const mockForms = {
    forms: {
      create: jest.fn().mockResolvedValue({
        data: { formId: 'test-form-id', responderUri: 'http://test-form' }
      }),
      batchUpdate: jest.fn().mockResolvedValue({})
    }
  };
  return {
    google: {
      auth: {
        GoogleAuth: jest.fn()
      },
      forms: jest.fn().mockReturnValue(mockForms)
    }
  };
});

describe('Google Forms Service', () => {
  it('should create a form and return the URL', async () => {
    const quizJson = {
      title: 'Test Quiz',
      sections: [{
        questions: [{
          type: 'multiple_choice',
          question: 'Q1',
          options: ['A', 'B'],
          answer: 'A'
        }]
      }]
    };

    const url = await createGoogleForm(quizJson);
    expect(url).toBe('http://test-form');
  });
});

describe('Google Forms Service - failure surfacing', () => {
  const quizJson = {
    title: 'Test Quiz',
    sections: [{
      questions: [{ type: 'multiple_choice', question: 'Q1', options: ['A', 'B'], answer: 'A' }]
    }]
  };

  afterEach(() => {
    mockForms().create.mockResolvedValue({
      data: { formId: 'test-form-id', responderUri: 'http://test-form' }
    });
  });

  it('throws instead of returning a mock URL when form creation fails', async () => {
    mockForms().create.mockRejectedValueOnce(new Error('boom'));

    await expect(createGoogleForm(quizJson)).rejects.toThrow('boom');
  });

  it('throws a re-authorization message when the refresh token is invalid', async () => {
    const authError: Error & { response?: unknown } = new Error('invalid_grant');
    authError.response = { data: { error: 'invalid_grant' } };
    mockForms().create.mockRejectedValueOnce(authError);

    await expect(createGoogleForm(quizJson)).rejects.toThrow(/\/api\/auth\/google/);
  });
});

describe('Google Forms Service - question type casing', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const itemsFrom = (batchUpdate: any) => {
    const call = batchUpdate.mock.calls.find(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (c: any) => c[0]?.requestBody?.requests?.some((r: any) => r.createItem)
    );
    return call ? call[0].requestBody.requests : [];
  };

  beforeEach(() => {
    mockForms().batchUpdate.mockClear();
  });

  it('treats an uppercase MULTIPLE_CHOICE type as multiple choice', async () => {
    await createGoogleForm({
      title: 'Casing Quiz',
      sections: [{
        questions: [{
          type: 'MULTIPLE_CHOICE',
          question: 'Pick one',
          options: ['Right', 'Wrong'],
          answer: 'Right',
        }]
      }]
    });

    const items = itemsFrom(mockForms().batchUpdate);
    expect(items).toHaveLength(1);
    const question = items[0].createItem.item.questionItem.question;
    expect(question.choiceQuestion).toEqual({
      type: 'RADIO',
      options: [{ value: 'Right' }, { value: 'Wrong' }],
    });
    expect(question.textQuestion).toBeUndefined();
  });

  it('treats an uppercase TRUE_FALSE type as a true/false choice', async () => {
    await createGoogleForm({
      title: 'Casing Quiz',
      sections: [{
        questions: [{ type: 'TRUE_FALSE', question: 'Is it true?', answer: 'True' }]
      }]
    });

    const items = itemsFrom(mockForms().batchUpdate);
    const question = items[0].createItem.item.questionItem.question;
    expect(question.choiceQuestion).toEqual({
      type: 'RADIO',
      options: [{ value: 'True' }, { value: 'False' }],
    });
  });

  it('still validates answers against options when the type is uppercase', async () => {
    await createGoogleForm({
      title: 'Casing Quiz',
      sections: [{
        questions: [{
          type: 'MULTIPLE_CHOICE',
          question: 'Answer is not among the options',
          options: ['A', 'B'],
          answer: 'Z',
        }]
      }]
    });

    expect(itemsFrom(mockForms().batchUpdate)).toHaveLength(0);
  });
});

import { createGoogleForm } from './googleForms';
import { google } from 'googleapis';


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
    formsMock().create.mockResolvedValue({
      data: { formId: 'test-form-id', responderUri: 'http://test-form' }
    });
  });

  it('throws instead of returning a mock URL when form creation fails', async () => {
    formsMock().create.mockRejectedValueOnce(new Error('boom'));

    await expect(createGoogleForm(quizJson)).rejects.toThrow('boom');
  });

  it('throws a re-authorization message when the refresh token is invalid', async () => {
    const authError: Error & { response?: unknown } = new Error('invalid_grant');
    authError.response = { data: { error: 'invalid_grant' } };
    formsMock().create.mockRejectedValueOnce(authError);

    await expect(createGoogleForm(quizJson)).rejects.toThrow(/\/api\/auth\/google/);
  });
});

function formsMock() {
  return jest.mocked(google.forms).mock.results[0].value.forms as {
    create: jest.Mock;
    batchUpdate: jest.Mock;
  };
}

describe('Google Forms validation boundary', () => {
  beforeEach(() => {
    formsMock().create.mockClear();
    formsMock().batchUpdate.mockClear();
  });

  it.each([
    { title: 'No sections' },
    { title: 'Empty sections', sections: [] },
    { title: 'Wrong key', sections: [{ questions: [{
      type: 'multiple_choice', question: 'Choose A.', options: ['A', 'B'], answer: 'C',
    }] }] },
  ])('rejects invalid input before creating or updating a form %#', async input => {
    await expect(createGoogleForm(input)).rejects.toThrow('Invalid quiz:');
    expect(formsMock().create).not.toHaveBeenCalled();
    expect(formsMock().batchUpdate).not.toHaveBeenCalled();
  });
});

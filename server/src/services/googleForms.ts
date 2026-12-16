import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { GoogleAuth } from 'google-auth-library';

// Authenticate with Google
// Note: For a real app, we'd need a proper auth flow or a service account.
// For this demo, we'll assume we have a way to get the auth client or use ADC.
// However, creating forms requires user context often.
// To keep this simple and "agentic", we will use a key file or default credentials if available,
// but standard OAuth2 is complex to automate without user interaction.
// We will attempt to use GoogleAuth with a keyFile if present, or just error out cleanly if not.

// ACTUALLY: The best way for a "server" to do this is a Service Account, 
// BUT Google Forms API often requires delegation.
// Given the constraints, I'll write the code assuming a standard OAuth2 client 
// where the user might need to provide a refresh token or we use ADC.

// Auth initialization
let authClient: OAuth2Client | GoogleAuth;

if (process.env.GOOGLE_REFRESH_TOKEN) {
  console.log('Using OAuth2 User Credentials (Refresh Token)');
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
  oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  authClient = oauth2Client;
} else {
  console.log('Using Service Account / Default Credentials');
  authClient = new google.auth.GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/forms.body', 'https://www.googleapis.com/auth/drive.file'],
  });
}

const forms = google.forms({
  version: 'v1',
  auth: authClient,
});

interface QuizJson {
  title: string;
  description?: string;
  sections?: {
    title?: string;
    description?: string;
    questions: {
      type: string;
      question: string;
      options?: string[];
      answer: string | boolean;
    }[];
  }[];
}

export const createGoogleForm = async (quizJson: QuizJson) => {
  try {
    // 1. Create a new form
    const createResponse = await forms.forms.create({
      requestBody: {
        info: {
          title: quizJson.title || 'Generated Quiz',
          documentTitle: quizJson.title || 'Generated Quiz',
        },
      },
    });

    const formId = createResponse.data.formId;
    if (!formId) throw new Error('Failed to create form ID');

    // 2. CONVERT TO QUIZ (Critical step before adding graded questions)
    await forms.forms.batchUpdate({
      formId,
      requestBody: {
        requests: [
          {
            updateSettings: {
              settings: {
                quizSettings: {
                  isQuiz: true,
                },
              },
              updateMask: 'quizSettings.isQuiz',
            },
          },
        ],
      },
    });

    // 3. Batch update to add items
    const requests = [];
    let index = 0;

    // quizJson.sections is an array. We need to iterate over ALL sections.
    const sections = quizJson.sections || [];

    for (const section of sections) {
      // Add a Section Header to visually separate sections
      if (section.title) {
        if (index === 0) {
          // For the first section, use a Text Item (Title/Description) on the first page
          requests.push({
            createItem: {
              item: {
                title: section.title.toUpperCase(),
                description: section.description,
                textItem: {},
              },
              location: { index: index++ }
            }
          });
        } else {
          // For subsequent sections, use a Page Break to create a new page/section
          requests.push({
            createItem: {
              item: {
                title: section.title.toUpperCase(),
                description: section.description,
                pageBreakItem: {},
              },
              location: { index: index++ }
            }
          });
        }
      }

      const questions = section.questions || [];

      for (const q of questions) {
        const answerStr = String(q.answer);
        // Question types arrive from Gemini and from hand-written JSON, which disagree
        // on casing. Compare case-insensitively so an uppercase MULTIPLE_CHOICE is not
        // silently built as a plain text question with its options discarded.
        const type = String(q.type ?? '').trim().toLowerCase();

        // Validation: Ensure answer matches one of the options for choice-based questions
        if (type === 'multiple_choice' && q.options) {
          if (!q.options.includes(answerStr)) {
            console.warn(`SKIPPING Question: "${q.question}". Reason: Answer "${answerStr}" not found in options: [${q.options.join(', ')}]`);
            continue;
          }
        } else if (type === 'true_false') {
          // Google Forms requires exact match for options
          const validOptions = ['True', 'False'];
          if (!validOptions.includes(answerStr)) {
            console.warn(`SKIPPING Question: "${q.question}". Reason: Answer "${answerStr}" is not "True" or "False".`);
            continue;
          }
        }


        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const item: any = {
          createItem: {
            item: {
              title: q.question,
              questionItem: {
                question: {
                  required: true,
                  grading: {
                    pointValue: 1,
                    correctAnswers: {
                      answers: [{ value: answerStr }] // Use the string we already stringified
                    }
                  }
                },
              },
            },
            location: { index: index++ },
          },
        };

        // Handle different types
        if (type === 'multiple_choice' && q.options) {
          item.createItem.item.questionItem.question.choiceQuestion = {
            type: 'RADIO',
            options: q.options.map((opt: string) => ({ value: opt })),
          };
          // Fix grading for multiple choice
          item.createItem.item.questionItem.question.grading.correctAnswers.answers = [{ value: String(q.answer) }];

        } else if (type === 'true_false') {
          item.createItem.item.questionItem.question.choiceQuestion = {
            type: 'RADIO',
            options: [{ value: 'True' }, { value: 'False' }],
          };
          item.createItem.item.questionItem.question.grading.correctAnswers.answers = [{ value: String(q.answer) }];
        } else {
          // Default to text (short_answer, fill_in_blank)
          // For text answers, we can't easily auto-grade EXACT text matches reliably without user confusion (case sensitivity etc)
          // But we will add the answer key.
          item.createItem.item.questionItem.question.textQuestion = {};
          item.createItem.item.questionItem.question.grading.correctAnswers.answers = [{ value: String(q.answer) }];
        }

        requests.push(item);
      }
    }

    if (requests.length > 0) {
      await forms.forms.batchUpdate({
        formId,
        requestBody: {
          requests,
        },
      });
    }

    return createResponse.data.responderUri;
  } catch (error) {
    console.error('Error creating Google Form:', error);

    // An expired or revoked refresh token surfaces as invalid_grant on the token
    // refresh. Google expires refresh tokens after 7 days while the OAuth consent
    // screen is still in "Testing", so this is the common case - say how to fix it.
    const response = (error as { response?: { data?: { error?: string } } })?.response;
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (response?.data?.error === 'invalid_grant' || errorMessage.includes('invalid_grant')) {
      throw new Error(
        'Google authorization expired (invalid_grant). Re-authorize at ' +
        'http://localhost:3000/api/auth/google, put the new GOOGLE_REFRESH_TOKEN in ' +
        'server/.env, and restart. To stop this recurring every 7 days, publish the ' +
        'OAuth consent screen to "In production".'
      );
    }
    throw error;
  }
};

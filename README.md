# Quizzer

Generate Google Forms quizzes and flashcard study decks from PDF and TXT source
material using Gemini.
The client uses React/TypeScript; the server uses Express/TypeScript.

**Status: experimental.** Intended for trusted local use by one operator.
The application is not ready for public or multi-user hosting. Review generated
questions and answer keys before using them with learners.

## Requirements

- A supported Node.js LTS release compatible with Vite 7 (minimum Node 22.12).
- npm; both applications have committed npm lockfiles.
- A Gemini API key, Google OAuth web credentials, and a Google Cloud project with
  the Google Forms and Google Drive APIs enabled.

Real generation calls external Google services, requires your own credentials,
and may incur API charges. Unit tests use mocks and need no Google credentials.

## Local setup

```sh
git clone https://github.com/sashanka/quizzer.git
cd quizzer
npm --prefix server ci
npm --prefix client ci
cp server/.env.example server/.env
```

Configure `server/.env` without committing credentials:

```ini
PORT=3000
GEMINI_API_KEY=your_gemini_api_key
GOOGLE_CLIENT_ID=your_oauth_client_id
GOOGLE_CLIENT_SECRET=your_oauth_client_secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
GOOGLE_REFRESH_TOKEN=
```

1. Create a Gemini key in [Google AI Studio](https://aistudio.google.com/).
2. In [Google Cloud Console](https://console.cloud.google.com/), enable the
   **Google Forms API** and **Google Drive API**.
3. Configure the OAuth consent screen. Add your Google account as a test user
   if the application is in testing mode.
4. Create an OAuth **Web application** client and register exactly
   `http://localhost:3000/api/auth/google/callback` as its redirect URI.
5. Add the client ID and secret to `server/.env`.
6. Start the server **from its own directory**:

   ```sh
   cd server
   npm run dev
   ```

7. Open `http://localhost:3000/api/auth/google` locally and authorize the requested
   Forms/Drive scopes. Copy the returned token into `GOOGLE_REFRESH_TOKEN` in
   `server/.env` and restart the server.

**Credential limitation:** the current OAuth callback displays and logs the
refresh token. Keep setup local and private. Never attach callback screenshots
or logs to issues. Secure setup is tracked in the [roadmap](ROADMAP.md).

In another terminal, from the repository root:

```sh
cd client
npm run dev
```

Open `http://localhost:5173`, attach a PDF or TXT file, and edit the instructions
to match your material. The quiz prompt is material-agnostic and currently targets
above-average 5th-grade learners. Edit it for a different audience or scope.

## Flashcard decks and publishing

Choose **Flashcards** in the generator to create a deck, then open its preview.
New decks remain pending until you publish that individual deck. The preview
lists pending decks; published decks appear on the public study site.

Publishing rebuilds `docs/index.html` from all published decks, stages `docs/`,
commits changes, and pushes the **current Git branch** to `origin`. The site is
reported live only when publishing from `main`. A topic-branch push is not a
live deployment. Configure Git identity, push access, and GitHub Pages to serve
`main`'s `docs/` directory before publishing from your own clone/fork.

Use a clean Git index before publishing: the commit command can include changes
already staged, and pushing sends other unpushed commits on that branch too.
Published cards contain the source-derived questions and answers; review their
content before making it public. Generating and previewing do not publish.

To retry Forms export without another model call, send a saved quiz filename to
`POST /api/create-form-from-json`. Saved quizzes live under `server/output/`.
The route is currently a trusted local-operator utility; filename confinement
still needs hardening. Do not expose it as a public file-reading API.

## Developer checks

From the repository root, after installing dependencies:

```sh
npm --prefix server run lint
npm --prefix server test -- --runInBand
npm --prefix server run build
npm --prefix client run lint
npm --prefix client run build
```

Server tests mock Gemini and Forms; they do not establish live API compatibility
or question accuracy. There is currently no client test suite or credential-free
interactive demo. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Project layout

| Path | Purpose |
| --- | --- |
| `client/src/components/QuizGenerator.tsx` | Upload and generation UI |
| `server/src/routes.ts` | HTTP routes, uploads, OAuth setup |
| `server/src/services/` | Quiz/deck generation, Forms export, deck state and scheduling |
| `server/src/site/` | Public flashcard site generation |
| `docs/` | GitHub Pages root; generated public study site |
| `server/src/config/` | Instructions, output schema, environment configuration |
| `server/schemas/` | Additional output schema representation |
| `server/output/` | Saved quiz JSON; generated decks under `output/decks/` |

Read [architecture and data handling](ARCHITECTURE.md) before changing the
request flow.

## Known limitations

- The configured Gemini SDK/model needs modernization. Installation and mocked
  unit tests do not verify that the selected model is available.
- Forms failures are surfaced as errors. External failures can still leave a
  partially created form; saved JSON can be replayed after correcting the issue.
- Verify generated forms' publication state and responder access.
- There is no application-level authentication, quota, or explicit upload-size
  limit. Do not expose the server publicly.
- Scanned PDFs may yield no text; OCR is not implemented.
- Generated content is logged and saved locally. Parsing failures can leave
  temporary uploads. Assess the data flow and provider terms before submitting
  confidential or student-identifying material.
- The frontend API address is hardcoded to `localhost:3000`.
- The server start command runs TypeScript through development tooling.
  Production packaging is not provided.

These are planned improvements, not completed safeguards. See the
[roadmap and release acceptance criteria](ROADMAP.md).

## Help and contributions

Search [issues](https://github.com/sashanka/quizzer/issues) and open pull requests
before starting. Include versions, reproduction steps, and sanitized errors.
Exclude credentials and private source documents.

Follow [CONTRIBUTING.md](CONTRIBUTING.md) for changes and [SECURITY.md](SECURITY.md)
for security-sensitive reports.

## License

The software uses the [MIT license](LICENSE). Preserve license and copyright
notices when redistributing it. Google services have separate terms; this
repository does not grant rights to documents you upload.

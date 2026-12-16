# Architecture and data handling

This describes the current default branch, including merged quiz recovery,
case-insensitive question types, deck generation, preview, and per-deck publishing.
Planned safeguards in [ROADMAP.md](ROADMAP.md) are not implied to be implemented.

## HTTP routes

| Route | Purpose |
| --- | --- |
| `GET /api/config` | Default quiz and flashcard instructions |
| `POST /api/generate-quiz` | Upload, extract, generate and save quiz JSON, create a Google Form |
| `POST /api/create-form-from-json` | Retry Forms export from a saved quiz without regenerating |
| `POST /api/generate-deck` | Upload, extract, generate and save flashcard deck JSON |
| `GET /api/decks` | List pending decks for review |
| `POST /api/publish/:id` | Mark a reviewed deck published, rebuild the site, commit and push |
| `GET /api/flashcards` | Legacy built-in American Revolution deck |
| `GET /api/auth/google` and callback | Bootstrap the operator's OAuth refresh token |
| `GET /health` | Basic process health; does not check credentials or Google availability |

## Quiz generation and recovery

The client uploads a PDF/TXT document and editable instructions. Multer writes it
under `uploads/`; paths are relative to the server working directory, so start
the server from `server/`. The route extracts text and deletes the upload on the
successful parsing path. Gemini receives that text plus instructions.

The quiz route parses the response, attempts to save JSON under `output/`, then
calls Google Forms. Saving is currently best-effort. Forms failures propagate to
the caller rather than returning a placeholder success URL. If output was saved,
the local operator can correct and replay it through `create-form-from-json`.

Question type matching in Forms export is case-insensitive. Some invalid answer
keys are still skipped during export without a structured report. Runtime
validation/reporting is proposed in PR #4. Current validation does not prove
factual correctness or curriculum coverage.

Repeating generation can incur another model call and create another form.
External API failures may leave partially created forms; there is no durable job
state or export deduplication. The replay filename path also needs confinement.

## Flashcards and publication

Deck generation uses a separate prompt and response schema. It drops cards with
blank fronts/backs and saves decks under `output/decks/`. Generation does not
publish. Pending decks appear in the preview list. Publishing an individual deck
adds `publishedAt` to its JSON; the site builder includes only published decks.

Publishing rebuilds `docs/index.html` with those decks inline, writes
`docs/.nojekyll`, runs `git add docs`, commits staged changes when present, and
pushes the current branch to `origin`. It reports a live URL only when the
branch is `main`; other branches must reach `main` to update the configured site.
The commit can include pre-existing staged changes, and the push includes other
unpushed commits on that branch. Use a clean index before publishing.

`docs/` is the GitHub Pages document root, not the project-documentation folder.
Keep architecture, roadmap, private source material, and operational files out
of that directory. The generated study page needs no backend or Google API keys.
It uses browser-local storage for learning progress.

## Trust and storage boundaries

| Boundary | Data | Current behavior |
| --- | --- | --- |
| Browser to Express | Documents and instructions | No application authentication or explicit upload limits |
| Express to Gemini | Extracted text and instructions | Shared operator API key |
| Express to Forms | Questions and answer keys | Shared operator credentials |
| Express to disk | Uploads, saved quizzes and decks | Cleanup/retention protections remain incomplete |
| Express to logs | Model output, errors, OAuth setup token | Redaction is incomplete on current main |
| Server to Git/Pages | Approved study content and current-branch commits | Uses operator Git credentials; live only from main |

The source file itself is not sent directly to Forms. Generated assessments/cards
can reproduce source content. Provider handling is separate from local retention.

## Development

Client and server have separate manifests and npm lockfiles. Jest covers service
and route behavior using mocks, including deck/publishing behavior. There is no
routine browser test suite. Response schemas guide model output; they do not
replace runtime checks or educator review.

# Quiz validation

Quizzer validates generated assessments before saving successful generation
output and before making Google Forms API calls. The export boundary validates
again so saved-JSON replay receives the same checks.

The runtime contract is defined in `src/domain/quiz.ts`. Supported question
types are shared with the Gemini response schema.

## Accepted data

- A nonempty title and a nonempty sections array.
- A nonempty questions array in every section.
- A supported type, nonempty question text, and nonempty string answer.
- Multiple-choice questions with at least two nonempty, distinct options.
  Option uniqueness ignores case and surrounding whitespace; the answer must
  still match one option exactly, including case and whitespace.
- True/false answer strings exactly `True` or `False`.
- Optional descriptions and section titles must be strings when supplied.
- Question text must be unique across the assessment, ignoring case and
  surrounding whitespace.

The validator preserves answer and option text rather than silently changing
answer keys. Unknown object properties are not forwarded by the parsed contract.

## Failures and compatibility

Invalid assessments fail as a whole. Export no longer silently skips invalid
questions or creates a partial quiz due to validation errors. Errors identify a
field path without quoting the submitted content.

Previously accepted saved outputs can fail these checks, including quizzes with
duplicate questions or incomplete structure. One committed 90-question sample
contains a duplicate question; it is historical output, not a valid fixture for
the stricter contract. Correct the source JSON or regenerate and review it
before replay. This change does not rewrite existing files or forms.

Validation does not prove factual accuracy, curriculum coverage, or requested
question counts. Review questions and answer keys before using the assessment.
External Google failures can still leave a partially created form; this contract
only prevents invalid local data from triggering form creation.

## Checks

From this directory:

```sh
npm ci
npm run lint
npm test -- --runInBand
npm run build
```

Unit tests use mocked providers and synthetic content; they do not call Google.

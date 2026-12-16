# Security

## Scope and support

Quizzer is experimental, with no stable supported release series or published
security-response service level. Target current `main` unless a maintainer
requests otherwise.

The application is for trusted local use by one operator. It has no application
authentication or quotas; do not expose it to the internet or use it as a shared
service. See [known limitations](README.md#known-limitations).

## Reporting

Do not publish exploit details, secrets, private documents, or sensitive logs in
an issue or PR.

If the repository's **Security** tab offers **Report a vulnerability**, use that
private channel. Availability depends on the maintainer enabling private
vulnerability reporting.

Otherwise, use a contact method explicitly published by the
[maintainer](https://github.com/sashanka). If none is available, open a minimal
issue requesting a private security contact **without vulnerability details**.
A dedicated security mailbox and response targets have not yet been published;
a public issue is not a private channel.

A useful private report includes the affected commit, deployment assumptions,
impact, and reproduction using synthetic data. Coordinate disclosure with the
maintainer.

## Credentials and data

- Never commit `.env`, credential JSON, or refresh tokens. Revoke exposed
  credentials with their provider.
- Extracted document text is sent to Gemini. Generated assessments go to Google
  Forms and can reproduce source content.
- Current code logs model output, logs/displays the OAuth setup refresh token,
  and retains generated JSON locally. Upload cleanup is not guaranteed on failure.
- Publishing a deck writes public site content, commits the staged index, and
  pushes the current branch using the operator's Git credentials. Use a clean
  index and review source-derived cards before publishing.
- The replay route reads saved JSON; path confinement still needs hardening.
- Browser file filters do not replace server validation.

See the [roadmap](ROADMAP.md) for safeguards that remain to be implemented.

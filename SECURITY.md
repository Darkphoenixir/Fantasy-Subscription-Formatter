# Security & Privacy

Fantasy Subscription Formatter is a browser-only metadata organizer. It has no backend, analytics service, account API, or cloud-processing path.

## Sensitive input

The parser recognizes credential-shaped prefixes so it can keep record boundaries, but it discards email addresses, usernames, passwords, license keys, codes, tokens, cookies, sessions, API keys, and account identifiers. These values are not included in parsed result objects, copied summaries, or exports. Unknown fields are ignored rather than preserved.

Never publish real credentials or private subscription data in:

- GitHub issues
- pull requests
- screenshots
- test fixtures
- discussions
- commit messages

Use synthetic placeholders such as `sample@example.test:DEMO-ONLY` when reporting bugs.

## Storage behavior

Raw input and parsed results stay in memory in the current browser tab. The application does not write them to `localStorage`, `sessionStorage`, or IndexedDB. Clear the input when finished, especially on a shared device.

The page loads GSAP and Motion from a public CDN for optional interface animation. No raw input or parsed record data is sent to those libraries.

## Reporting a security issue

If you discover a vulnerability, avoid attaching sensitive data to a public issue. Contact the repository owner through the GitHub profile and provide a minimal, sanitized reproduction.
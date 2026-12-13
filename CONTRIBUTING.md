# Contributing

Thanks for improving Fantasy Subscription Formatter.

## Development

No build step is required. Serve the repository root with any static server, for example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Tests

Run the metadata parser regression suite before opening a pull request:

```bash
npm test
```

## Test data safety

Use fictional metadata and placeholder values only. Never commit real email addresses, usernames, passwords, license keys, tokens, cookies, account identifiers, or private subscription records. Add tests that verify sensitive fields are discarded from parsed results and exports.

## Pull requests

Keep changes focused, preserve the browser-only privacy model, and add or update regression cases when parser, date, or export behavior changes.
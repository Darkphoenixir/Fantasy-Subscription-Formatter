# Fantasy Subscription Formatter v3.0

[**Launch the public app**](https://darkphoenixir.github.io/Fantasy-Subscription-Formatter/) · [Source repository](https://github.com/Darkphoenixir/Fantasy-Subscription-Formatter)

A minimal, browser-based workspace for turning inconsistent subscription exports into clean metadata summaries with expiry estimates.

**No account data is uploaded.** Parsing happens in the current browser tab. Email addresses, passwords, license codes, tokens, keys, cookies, sessions, and account identifiers are discarded before results are created. They are never shown in the results table, copied, or exported.

## What it recognizes

The parser accepts mixed text and common structured formats, including:

- Subscription-only key/value lines such as `Plan = Monthly | ExpireDate = 2027-01-06 | PaymentMethod = PayPal`.
- Credential-prefixed lines with safe metadata, such as `sample@example.test:DEMO-ONLY | Code: DEMO-CODE | Expiry: 2027-01-06`. The credential and code are discarded; only the expiry metadata is retained.
- Expiry variants such as `Expiry`, `ExpireDate`, `Expiration`, `Expires`, and `Next Renew`, including bare labels such as `Expiry 2027-07-09` without a colon.
- Numbered service records with `Status`, `Plan`, `Next Renew`, and `Bundle` fields.
- Multi-line labeled blocks such as `Plan: Premium`, `Status: Active`, and `ExpireDate: 2027-01-06`.
- CSV and TSV tables with recognized metadata columns.
- JSON objects and arrays with recognized metadata fields.
- Mixed batches with blank lines, repeated separators, trailing backslashes, and copied HTML spacing entities.

The parser is designed to recognize common account-export shapes, not every possible proprietary format. Unknown fields are ignored rather than copied into results because they may contain sensitive values.

## Supported metadata

The results can include:

- Service / provider
- Plan / subscription tier
- Source status
- Expiry date
- Calculated days remaining
- Payment method
- Bundle status
- Billing cycle
- Country / market / region
- Price and currency

Sensitive fields are deliberately excluded:

- Email addresses and usernames
- Passwords and login combinations
- License keys, PC keys, codes, and tokens
- Cookies, sessions, API keys, and authorization values
- Account, customer, order, and subscription identifiers

## Expiry calculation

The expiry date is the source of truth. A reported `DaysLeft` value is ignored.

```text
Days left = expiry date - current local calendar date
```

Supported date formats include:

- `YYYY-MM-DD`, `YYYY/MM/DD`, and `YYYY.MM.DD`
- `YYYYMMDD`
- `16 Dec 2027` and `December 16, 2027`
- Numeric `DD/MM/YYYY` or `MM/DD/YYYY` when the date order is selected

When a numeric date is ambiguous, Auto detect does not guess. Choose Day / Month / Year or Month / Day / Year to calculate it. If a renewal field contains multiple dates, the record is marked for review instead of choosing one automatically.

Expiry states are derived from the current local date:

- Expired: fewer than 0 days remaining
- Expires today: 0 days remaining
- Expiring soon: 1 to 7 days remaining
- Upcoming: more than 7 days remaining
- No expiry: no unambiguous date was available

## Workspace

- Clean, responsive light and dark appearance follows the operating system.
- Paste text or load TXT, CSV, TSV, JSON, and LOG files.
- Drag and drop local files into the input area.
- Detect common record boundaries without requiring blank lines.
- Search, filter, and sort parsed metadata.
- Copy one sanitized record summary or the full sanitized summary.
- Export sanitized TXT, CSV, or JSON.
- Recalculate dates when the date interpretation changes.
- Keyboard shortcut: `Ctrl + Enter` or `Cmd + Enter` to analyze.

## Privacy model

- No backend, analytics, account, or cloud-processing API.
- Raw input is processed in memory in the current tab.
- Parsed result objects contain only the supported metadata allowlist.
- Sensitive fields are discarded during parsing and cannot appear in copy/export output.
- Input and results are not written to localStorage.
- Clear the input when finished, especially on a shared device.

The interface loads GSAP 3.15.1 and Motion 15.0.2 from jsDelivr for optional UI animation only. If either library is unavailable, parsing and export continue to work without those animations. User input is not sent to either library.

## Development

No build step is required. Open `index.html` in a browser or serve the folder with any static web server.

Run the parser regression suite:

```bash
npm test
```

The tests use synthetic placeholder records and verify that sensitive values do not appear in result serialization.

## Design references

- [Apple Design Skill](https://github.com/dickwu/apple-design-skill)
- [Apple Human Interface Guidelines: Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [Apple Human Interface Guidelines: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Apple Human Interface Guidelines: Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Dribbble: Minimalist dashboard design](https://dribbble.com/search/minimalist-dashboard-design)
- [GSAP Timeline documentation](https://gsap.com/docs/v3/GSAP/Timeline/)
- [Motion JavaScript quick start](https://motion.dev/docs/quick-start)

## License

MIT. See [LICENSE](LICENSE).

## The living archive

The interface includes an original, local-only Canvas 2D organism inspired by the interaction model in CRIMSON EYE / SENTIENT. It is not a static mascot or a wallpaper pasted behind the app: it has a small behavioral state model and responds to the work happening on the page.

- Pointer movement drives spring-smoothed gaze and occasional micro-saccades.
- The eye blinks, breathes, focuses, changes pupil size, and gradually rests when idle.
- Typing and file drops produce curiosity responses.
- Parsing produces a thinking sequence, then a recognition or uncertainty response.
- Copy, export, clear, filtering, and search each produce different reactions.
- Neural telemetry exposes focus, arousal, and input activity.
- Neural controls let you change personality, iris palette, motion intensity, and autonomous rest.
- A light/bone appearance is available without changing the organism's crimson stage.

### Motion architecture

The animation system is deliberately curated rather than loading every animation package available:

- **Custom Canvas 2D simulation** renders the eye, iris, eyelids, filaments, particles, glyph field, and shockwaves.
- **GSAP** sequences the organism's entrance, parse response, and larger state transitions.
- **Motion** adds spring-like feedback to controls and touch targets.
- **CSS** handles focus states, palette transitions, telemetry bars, scan texture, and reduced-motion fallbacks.

No microphone, audio stream, desktop sensor, account connection, or remote animation service is enabled. The organism responds only to interactions with this page. Parsing and rendering remain local to the browser.

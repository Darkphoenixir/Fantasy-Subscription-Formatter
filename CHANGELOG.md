# Changelog

## 3.1.0 - 2026-12-13

### Living interface
- Added an original Canvas 2D archive organism with spring gaze tracking, micro-saccades, breathing, blinking, pupil response, idle rest, neural filaments, glyph drift, particles, and shockwaves.
- Added distinct organism reactions for typing, file drops, parsing, successful recognition, uncertain input, copying, exporting, clearing, filtering, and search.
- Added live focus/arousal/input telemetry and controls for personality, iris palette, motion intensity, and autonomous rest.
- Added a dark crimson visual system, an optional bone appearance, and a responsive neural-control panel.
- Added GSAP sequencing and Motion interaction feedback while preserving CSS and reduced-motion fallbacks.
- Kept all sensory behavior local to the page; no microphone, audio capture, or desktop sensor is enabled.


## 3.0.0 - 2026-12-13

### Changed
- Rebuilt the interface as a minimal, responsive subscription-metadata workspace.
- Replaced dense account cards and side panels with a focused input area, compact metrics, filters, and a readable results table.
- Added automatic system light/dark appearance, keyboard focus styling, and reduced-motion support.
- Added subtle GSAP page sequencing and Motion row transitions, with graceful fallback if a CDN library is unavailable.
- Updated the documentation and project identity for the metadata-only workflow.

### Parser
- Added independent parsing for subscription-only key/value lines.
- Added support for `Expiry`, `ExpiryDate`, `ExpireDate`, `Expiration`, and `Next Renew` variants.
- Added numbered service records with `Status`, `Plan`, `Next Renew`, and `Bundle` metadata.
- Added multi-line labeled blocks, CSV, TSV, JSON, and mixed text parsing.
- Added safe metadata allowlisting. Email addresses, passwords, codes, license keys, tokens, cookies, sessions, and account identifiers are discarded.
- Added explicit handling for multiple renewal dates and ambiguous numeric dates.
- Kept expiry date as the source of truth; reported `DaysLeft` values are ignored.

### Removed
- Removed credential display, password reveal, credential copying, and credential export.
- Removed raw unknown-field preservation so unrecognized values cannot leak into result output.

### Tests
- Replaced credential-parser tests with synthetic safe-metadata regression tests.

## 2.2.0

- Previous release. See Git history for earlier changes.
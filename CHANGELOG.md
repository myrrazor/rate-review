# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-09

### Added

- Browser app that compares a conversion rate between two periods and shows whether the overall change came from a shift in the mix of groups or from rate changes within groups.
- Chart that splits the change into a mix effect and a rate effect, which add up to the observed difference.
- Fixed-mix estimate that applies the ending period's group rates to the starting period's group shares.
- Grouped CSV import that runs in the browser, with limits of 1 MiB, 10,000 rows, and 250 groups per period.
- Saved review files (version 1 JSON with a SHA-256 digest) holding the two periods' counts, the selected group and chart, and an optional note.
- Count check against a source CSV in the browser, and a command-line verifier (`scripts/verify-review.mjs`) that uses the same input checks and math.
- Copy summary and download report actions for sharing a short account of the chosen periods.
- An offline demo as a single HTML file, with a synthetic checkout sample.

# Changelog

What changed in Invoice Reader, newest first. The layout follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

No version has been tagged yet, so the entries are grouped by the day of the commits.

## [Unreleased]

### Fixed

- "Today" is now the day on the reader's own calendar, not the UTC day. Just after midnight east of Greenwich, a receipt dated today was reported as being in the future and could not skip review.
- An item and its price are no longer read as a date. "2 Martabak 25.000" was read as 2 March 2025, and replaced the real date when that was printed under the items.

### Added

- Tests for the edge of the date check, the wording of a sum that fails, and a receipt with a discount and a service charge.
- `CHANGELOG.md`, `CONTRIBUTING.md` and `SECURITY.md`.

## 2026-12-31

### Changed

- The site has its own look, with a new typeface and new pictures.

## 2026-12-30

### Added

- The reader: fixed rules that find the shop, date, items and totals in the words of a page, and checks of their sums.
- The workspace page, where documents are read, corrected, approved and exported.
- Tests, and workflows that run them, publish the site and repeat the measurement.
- The README, sample documents and documentation.
- The measured result for the 100 test receipts (`results/test.json`, saved on 29 December 2026), shown on the page.
- Documentation pages inside the site, built from the README and `docs/` by `node site/build.mjs`.
- A research paper about the project (`docs/PAPER.md`), linked from the documentation.

### Changed

- What the page claims was corrected to match the measured result.
- The measurement runs on the branch that asks for it.
- The site is published in its own job.
- The site was rebuilt as a tool with its documentation inside.
- The code check is told which pages are generated.

# Contributing

Thank you for helping. This project publishes measured results, so one rule comes first: **the rules in `src/read` are what was measured.** A change to how totals, subtotals, tax or items are read makes the published numbers out of date until the measurement is run again.

## Set up

You need Node.js 22.18 or newer. The tests run on Node.js 24.

```bash
npm ci
```

To see the page while you work, follow "Run it" in the [README](README.md#run-it).

## Checks

The test workflow (`.github/workflows/test.yml`) runs these three. Run them before you open a pull request.

```bash
npm run site -- --check
npm test
npm run build
```

- `npm run site -- --check` fails when the documentation pages in `public/documentation` are out of date. They are built from `README.md` and `docs/`, so after changing those, run `npm run site` and commit the pages with your change.
- `npm test` runs the tests in `test/`. They need no network and no keys.
- `npm run build` checks the types and builds the site.

The code is formatted with Prettier, with the settings in `.prettierrc`:

```bash
npx prettier --check src test measure
```

## Where things are

- `src/read`: the rules. Numbers and dates, lines, labels, the fields of a document and the checks of its sums. Used by both the page and the measurement.
- `src/page`: the page.
- `measure`: the measurement on the CORD receipts. Running it downloads 234 MB, so the tests do not.
- `test`: the tests. `test/page.ts` lays out rows of words as a receipt.
- `site`, `docs`: what the documentation pages are built from.

## Changes

- For a bug, write a test that fails first, then fix it.
- Do not change a number or a claim in the README or `docs/` unless the measurement behind it was run again.
- Write notable changes under "Unreleased" in [CHANGELOG.md](CHANGELOG.md).

## Security

Please do not report a security problem in a public issue. See [SECURITY.md](SECURITY.md).

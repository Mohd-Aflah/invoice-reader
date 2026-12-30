# Invoice Reader

Reads photos, scans and PDFs of receipts and invoices, then checks the sums. When the sums agree, the reading is usually right. When they do not, it shows where to look. Everything runs in the browser, so documents never leave the device.

![A receipt, its fields and the checks](docs/pictures/documents.png)

**Live:** https://invoice.aflah.xyz/ · **Documentation:** https://invoice.aflah.xyz/documentation/ · **Paper:** [docs/PAPER.md](docs/PAPER.md)

| An invoice whose sums do not agree, dark theme | Measured on 100 receipts | Documentation in the site |
|---|---|---|
| ![An invoice whose sums do not agree, dark theme](docs/pictures/documents-dark.png) | ![Measured on 100 receipts](docs/pictures/accuracy.png) | ![Documentation in the site](docs/pictures/documentation.png) |

## Features

- Finds the shop, date, items, subtotal, tax, discount and total, and marks where each one is printed
- Checks that items make the subtotal, that subtotal, tax, service and discount make the total, and that paid minus change is the total
- Says "cannot tell" when a check is not possible, instead of guessing
- Asks a person about possible copies, dates that could be read two ways, and a $ that could be several currencies
- Updates the checks while you correct a value
- Reads the text inside a PDF directly, and uses OCR only for photos and scans
- Adds up approved documents for each currency and exports a CSV that is safe to open in Excel

## Run it

Open the [live demo](https://invoice.aflah.xyz/). It opens with three samples; choose "Add files" for your own.

To run it yourself, you need Node.js 22.18 or newer:

```bash
npm ci
npm run dev
```

Then open http://localhost:5173.

## Results

100 receipts from the CORD test split, read once on GitHub on 29 December 2026, after the rules were fixed. They are phone photos of Indonesian receipts. 95 of them have a labelled total. The range is where the true share probably lies (95%).

| | From the photo | Likely range | Same rules on typed words | Likely range |
|---|---|---|---|---|
| Total is right | 39 of 95 | 32% to 51% | 91 of 95 | 90% to 98% |
| Subtotal is right | 16 of 65 | 16% to 36% | 57 of 65 | 78% to 94% |
| Tax is right | 11 of 41 | 16% to 42% | 39 of 41 | 84% to 99% |
| Item prices found | 144 of 246 | 52% to 65% | 224 of 246 | 87% to 94% |
| Marked as adding up | 28 of 95 | 21% to 39% | 73 of 95 | 67% to 84% |
| **Adds up, but the total is wrong** | **3 of 28** | 4% to 27% | **0 of 73** | 0% to 5% |

- **The sums do sort good readings from bad ones.** When they agreed, the total was right on 25 of 28. When they did not, it was right on 14 of 67.
- **They are not a reason to stop looking, for photos like these.** 3 wrong totals would have slipped through. On two, the tax and total lines could not be read, so the subtotal was taken as the total. On one, the same digit was misread twice.
- **The sums do not find more totals.** Taking the amount with the strongest total label, without any arithmetic, was right on 42 of 95 (35% to 54%). Taking the largest amount was right on 36 of 95 (29% to 48%). These gaps are too small to call a winner.
- **OCR is the weak part, not the rules.** On words that people typed in for the dataset, the same rules got 91 of 95 totals, and none of the 73 that added up was wrong. Better OCR would help far more than better rules.

## Test it

```bash
npm test
```

To repeat the measurement, which downloads 234 MB:

```bash
node measure/run.ts test 0 1
node measure/combine.ts test
```

## How it works

![Architecture of Invoice Reader](docs/architecture.svg)

1. The paper is cut out of the photo, straightened, and cleared of shadows.
2. [Tesseract](https://github.com/tesseract-ocr/tesseract) reads the words and where they are.
3. Words are grouped into lines. Labels such as "Total", "Tax" or "Tunai" say what each amount is.
4. If several amounts could be the total, the one that agrees best with the other sums is kept.
5. The sums are checked. If they do not agree, the page is read once more at another size, and the second reading is kept only if it adds up.

There is no trained model of my own and no language model. The rules are ordinary code in `src/read`, used by both the page and the measurement.

## Limits

- On phone photos like the test receipts, most totals are misread, so a person has to look at about 7 in 10
- About 1 in 10 documents that added up had a wrong total, and the true share could be as high as 27%
- Measured on Indonesian receipts only. Invoices, and receipts from other countries, work in the samples and unit tests but were not measured
- The sums help to choose the total, so a check that passes is strong evidence but not independent proof
- Shop names and dates are blurred in the test receipts, so how well they are read is unknown
- Labels are understood in English and Indonesian only
- Handwriting, and photos turned on their side, are not handled
- Only the first 5 pages of a PDF are read, and only the first page of a scanned PDF
- Documents and corrections are lost when the page is closed. Export first

## Documentation

| Page | What it answers |
|---|---|
| [Overview](https://invoice.aflah.xyz/documentation/overview/) | What it reads, what it checks, and the five steps from a photo to checked fields. |
| [Run it](https://invoice.aflah.xyz/documentation/run/) | Use it here or on your own computer. |
| [Numbers and checks](https://invoice.aflah.xyz/documentation/checks/) | How amounts are understood and what each check compares. |
| [Results](https://invoice.aflah.xyz/documentation/results/) | 100 receipts the rules had never seen, read once. |
| [Privacy and limits](https://invoice.aflah.xyz/documentation/limits/) | What stays on your device, and what the reader gets wrong. |
| [Research paper](https://invoice.aflah.xyz/documentation/paper/) | Question, method, data, results, failures and references. |

The pages are built from this file and [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md) by `node site/build.mjs`, and the tests fail when they are out of date.

## Credits

- Typeface [Public Sans](https://github.com/uswds/public-sans), SIL Open Font Licence, and icons from [Phosphor](https://phosphoricons.com), MIT
- Receipts: [CORD](https://github.com/clovaai/cord) by Seunghyun Park, Seung Shin, Bado Lee, Junyeop Lee, Jaeheung Surh, Minjoon Seo and Hwalsuk Lee, "CORD: A Consolidated Receipt Dataset for Post-OCR Parsing", 2019, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Two training receipts are included as samples, saved in a smaller format. [Version used](https://huggingface.co/datasets/naver-clova-ix/cord-v2/tree/7f0115a4b758a71d6473b8d085751692da2fef98)
- [Tesseract](https://github.com/tesseract-ocr/tesseract) and [Tesseract.js](https://github.com/naptha/tesseract.js), Apache 2.0
- [PDF.js](https://mozilla.github.io/pdf.js/) by Mozilla, Apache 2.0
- [React](https://react.dev) and [hyparquet](https://github.com/hyparam/hyparquet), MIT
- The sample invoice and its company are made up

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.

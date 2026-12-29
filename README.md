# Invoice Reader

Reads photos, scans and PDFs of receipts and invoices, then checks the sums. When the sums agree, a person can move on. When they do not, it shows where to look. Everything runs in the browser, so documents never leave the device.

![Invoice Reader screenshot](docs/screenshot.png)

**Live demo:** https://invoice.aflah.xyz/

## Features

- Finds the shop, date, items, subtotal, tax, discount and total, and marks where each one is printed
- Checks that items make the subtotal, that subtotal, tax, service and discount make the total, and that paid minus change is the total
- Says "cannot tell" when a check is not possible, instead of guessing
- Asks a person about possible copies, dates that could be read two ways, and a $ that could be several currencies
- Updates the checks while you correct a value
- Reads the text inside a PDF directly, and uses OCR only for photos and scans
- Adds up approved documents for each currency and exports a CSV that is safe to open in Excel

## Run it

Open the [live demo](https://invoice.aflah.xyz/) and choose "Try three samples".

To run it yourself, you need Node.js 22.18 or newer:

```bash
npm ci
npm run dev
```

Then open http://localhost:5173.

## Results

The rules are fixed. The 100 test receipts have not been read yet, so there is no accuracy figure to report here.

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

1. The paper is cut out of the photo, straightened, and cleared of shadows.
2. [Tesseract](https://github.com/tesseract-ocr/tesseract) reads the words and where they are.
3. Words are grouped into lines. Labels such as "Total", "Tax" or "Tunai" say what each amount is.
4. If several amounts could be the total, the one that agrees best with the other sums is kept.
5. The sums are checked. If they do not agree, the page is read once more at another size, and the second reading is kept only if it adds up.

There is no trained model of my own and no language model. The rules are ordinary code in `src/read`, used by both the page and the measurement.

More detail is in [docs/DOCUMENTATION.md](docs/DOCUMENTATION.md).

## Limits

- Measured on Indonesian receipts only. Invoices, and receipts from other countries, work in the samples and unit tests but were not measured
- The sums help to choose the total, so a check that passes is strong evidence but not independent proof
- Shop names and dates are blurred in the test receipts, so how well they are read is unknown
- Labels are understood in English and Indonesian only
- Handwriting, and photos turned on their side, are not handled
- Only the first 5 pages of a PDF are read, and only the first page of a scanned PDF
- Documents and corrections are lost when the page is closed. Export first

## Credits

- Receipts: [CORD](https://github.com/clovaai/cord) by Seunghyun Park, Seung Shin, Bado Lee, Junyeop Lee, Jaeheung Surh, Minjoon Seo and Hwalsuk Lee, "CORD: A Consolidated Receipt Dataset for Post-OCR Parsing", 2019, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Two training receipts are included as samples, saved again as JPEG. [Version used](https://huggingface.co/datasets/naver-clova-ix/cord-v2/tree/7f0115a4b758a71d6473b8d085751692da2fef98)
- [Tesseract](https://github.com/tesseract-ocr/tesseract) and [Tesseract.js](https://github.com/naptha/tesseract.js), Apache 2.0
- [PDF.js](https://mozilla.github.io/pdf.js/) by Mozilla, Apache 2.0
- [React](https://react.dev) and [hyparquet](https://github.com/hyparam/hyparquet), MIT
- Typeface: Libre Franklin, SIL Open Font Licence
- The sample invoice and its company are made up

## Support

Questions or bugs: [support@aflah.xyz](mailto:support@aflah.xyz)

## Licence and copyright

Copyright © 2026 Mohammed Aflah ([aflah.xyz](https://aflah.xyz)). Released under the [MIT Licence](LICENSE). Third-party parts keep their own licences.

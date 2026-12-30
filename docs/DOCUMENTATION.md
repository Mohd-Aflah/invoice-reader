# Invoice Reader: documentation

## Files

| File | Purpose |
|---|---|
| `src/read/file.ts` | Checks what a file is and how large, before opening it |
| `src/read/paper.ts`, `picture.ts` | Finds the paper and prepares it for OCR |
| `src/read/lines.ts`, `amounts.ts`, `labels.ts` | Lines, numbers, dates, labels and currencies |
| `src/read/extract.ts` | Turns words into a reading |
| `src/read/checks.ts` | The checks, and when a document may be approved unseen |
| `src/read/read.ts` | The first and second look at a picture |
| `src/read/csv.ts` | The export |
| `src/page/` | The React page |
| `site/` | Menu, address and chapters of the site, and `build.mjs`, which writes the documentation pages |
| `docs/PAPER.md` | The research paper: question, method, data, results, limits and references |
| `measure/` | Reads the CORD receipts and scores the result |
| `results/test.json` | What was found on each test receipt |

## Numbers

Three digits after a full stop or comma mean thousands, and one or two mean a decimal part. So 12.000 is twelve thousand, and both 1,234.56 and 1.234,56 are read the same way. Anything else, such as 99,9999, is not used. A reading only contains numbers that were seen on the page. A wrong number is never repaired to make a sum work.

## The checks

| Check | Agrees when |
|---|---|
| Items | The items add up to the subtotal |
| Total | Subtotal, or the items when there is none, plus tax, service and rounding, minus discount, is the total |
| Paid | Paid minus change is the total |
| Date | The date exists, is not in the future and is under 20 years old |
| Currency | The document shows a mark that belongs to one currency |
| Copy | No other open document has the same date and total |

A document "adds up" when the total or paid check agrees and no sum disagrees. If the total only fits when a printed tax or discount is ignored, the answer is "cannot tell". Large whole amounts may be 1 out, and amounts with cents 0.01 out, because shops round.

## How it was measured

The rules were written with the training receipts of CORD only: the labels of all 800, and up to 100 pictures from one of its files. The 100 test receipts were not opened until the rules were fixed. They were then read once, on GitHub, in three parts, and no rule was changed afterwards. The measuring workflow only starts by hand.

Two simple methods are measured beside it. One takes the amount with the strongest total label and never looks at the sums. The other takes the largest amount. The same rules were also run on the words that people typed in for the dataset, which shows how much is lost to OCR. Those typed words leave out headers and small print, so they are easier than a perfect OCR would be.

Ranges are 95% Wilson ranges.

## Privacy and safety

The published page has a content policy that lets it load only from its own address. The OCR engine, language file, PDF reader and typeface are all part of the site. Files are recognised by their content, not their name. Anything over 20 MB is refused, and so is a picture whose header claims over 60 million pixels, before it is opened. Text that a spreadsheet would run as a formula gets a quote mark in front in the CSV.

## Support

support@aflah.xyz

Copyright © 2026 Mohammed Aflah

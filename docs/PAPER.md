# When may a receipt go through unseen? Arithmetic checks on OCR readings, measured on 100 photos

Mohammed Aflah, 2026. Technical report, not peer reviewed.

## Abstract

Programs that read receipts make mistakes, and most of them give no useful sign of when they do. A receipt carries its own test: the items make the subtotal, the subtotal and tax make the total, and the money paid minus the change is the total again. This report measures how well such sums separate good readings from bad ones. A reader made of fixed rules on top of the Tesseract OCR engine was written with training receipts only. It was then run once on the 100 test receipts of the CORD dataset, of which 95 have a labelled total. From the photos it got 39 of 95 totals right. When the sums agreed, the total was right in 25 of 28 cases; when they did not, in 14 of 67. So the sums sort readings well, but three wrong totals still passed. On words typed in by people, the same rules got 91 of 95 totals right, and none of the 73 that added up was wrong. The weak part is the OCR. The sums did not find more totals than a plain label rule. The work is an application of known parts with a careful measurement.

## Introduction

Someone who enters receipts wants to know which readings can be trusted without a second look. The average accuracy of a reader does not answer that. What matters is a signal for each document, and how often that signal is wrong.

This project uses arithmetic as the signal. It asks:

1. How often is the total right when the printed sums agree, and how often when they do not?
2. Does arithmetic also help to find the total, compared with two simple methods?
3. How much of the error comes from the OCR and how much from the rules?

The idea of checking sums is old bookkeeping practice. The contribution here is the measurement: the false pass rate is reported with its range, on test receipts that were not opened until the rules were fixed, next to two simple methods and next to the same rules on perfect words. All rows are published.

## Related work

CORD is a set of Indonesian receipts with labelled fields [1]. The ICDAR 2019 competition on scanned receipts set tasks for text finding, reading and extraction of key fields [2]. FUNSD is a similar set for forms [3].

Current methods learn the fields from data. LayoutLM adds the place of each word on the page to a language model [4], graph networks link neighbouring text boxes [5], and Donut goes from the picture to the fields without a separate OCR step [6]. These need training and a much larger program. The reader here has no trained model of its own. It takes the words from Tesseract [7] and applies ordinary rules, which fit in a web page.

Letting a program answer only when it is sure enough is called selective classification [8]. It is judged by the error among accepted cases and by the share of cases accepted. The same two numbers are reported here, with the sums in place of a learned confidence.

## Data

| | Value |
|---|---|
| Set | CORD v2, phone photos of Indonesian receipts |
| Licence | CC BY 4.0 |
| Used to write the rules | Labels of the 800 training receipts and up to 100 of their pictures |
| Test | The 100 receipts of the test split |
| With a labelled total | 95 |
| With a labelled subtotal | 65 |
| With a labelled tax | 41 |
| Labelled item prices | 246 |

Shop names and dates are blurred in this dataset, so nothing can be said about reading them. The version of the dataset is fixed by its revision, and each file is checked by its SHA-256 hash.

The printed amounts are turned into numbers by a separate, simpler function than the one under test, so that one mistake cannot hide in both.

## Method

**Picture.** The sheet of paper is found with a brightness threshold by Otsu's method [9] on a coarse grid. It is cut out, resized to a long side of 2,000 pixels (enlarged at most 2.5 times), and divided by the brightness nearby so that shadows fade.

**Words to lines.** The slope of the print is estimated by trying 65 slopes and keeping the one where the words fall most sharply into rows. A word joins the line whose last word is level with it.

**Numbers.** Three digits after a point or comma mean thousands, and one or two mean decimals. Letters that look like digits are repaired only in words that are mostly digits. An amount that is not clear is not used. A number is never changed to make a sum work.

**Labels.** Words such as "total", "tax", "tunai" and "kembali" give each line one of ten roles, in English and Indonesian. One wrong letter is allowed in words of five letters or more.

**The checks.**

```
items:  sum of items = subtotal
total:  subtotal (or items) + tax + service + rounding - discount = total
paid:   paid - change = total
```

Each check gives pass, fail or unknown. Large whole amounts may differ by 1, other amounts by 0.01. If the total fits only when a printed tax or discount is left out, the answer is unknown.

**Choosing the total.** Every printed candidate for the total is tried with every candidate for the subtotal, the tax and the payment:

```
points = strength of the total's label (0 to 3)
       + 0.5 if the subtotal has a subtotal label
       + 2 for each check that passes
       - 1 for each check that fails
```

The set with the most points is kept.

**Adds up.** A document adds up when the total check or the paid check passes and none of the three fails.

**Second look.** If the first reading does not add up, the page is straightened, resized to 1,250 pixels and read again. The second reading is kept only when it adds up.

## Experiments

The test receipts were read once, on 29 December 2026, by a GitHub workflow that starts only by hand. No rule was changed afterwards.

An amount is right when it equals the label to within 0.005. Ranges are 95% Wilson ranges [10].

Two simple methods read the same words as the first look:

- **Strongest label.** The amount with the strongest total label wins, and the lower line wins a tie. No arithmetic.
- **Largest amount.** The largest number written like a price.

In a second condition the rules get the words that people typed in for the dataset. This shows what is lost to OCR. Those typed words leave out headers and small print, so this condition is easier than a perfect OCR would be.

## Results

| | From the photo | 95% range | On typed words | 95% range |
|---|---|---|---|---|
| Total right | 39 of 95 | 32 to 51% | 91 of 95 | 90 to 98% |
| Subtotal right | 16 of 65 | 16 to 36% | 57 of 65 | 78 to 94% |
| Tax right | 11 of 41 | 16 to 42% | 39 of 41 | 84 to 99% |
| Item prices found | 144 of 246 | 52 to 65% | 224 of 246 | 87 to 94% |
| Found prices that are printed | 144 of 214 | 61 to 73% | 224 of 243 | 88 to 95% |
| Adds up | 28 of 95 | 21 to 39% | 73 of 95 | 67 to 84% |
| Adds up, but total wrong | 3 of 28 | 4 to 27% | 0 of 73 | 0 to 5% |
| Does not add up, but total right | 14 of 67 | 13 to 32% | 18 of 22 | 61 to 93% |

![Measured on 100 receipts, as the site shows it](pictures/accuracy.png)

**Simple methods, from the photo**

| Method | Total right | 95% range |
|---|---|---|
| This reader | 39 of 95 | 32 to 51% |
| Strongest label | 42 of 95 | 35 to 54% |
| Largest amount | 36 of 95 | 29 to 48% |

The reader was right alone on 3 receipts where the label rule was wrong, and the label rule was right alone on 6. The gaps are too small to call a winner.

**The three wrong totals that passed**

| Receipt | Printed total | Read total | Cause |
|---|---|---|---|
| 27 | 61,600 | 56,000 | Tax and total lines not read, so the subtotal was taken as the total |
| 33 | 148,127 | 117,500 | The same |
| 65 | 13,000 | 13,600 | The same digit misread in the item and in the total |

**Second look.** 80 of the 100 receipts were read twice. Among the 95 with a labelled total, the second look made 9 readings add up, and 2 of those totals were wrong. In 32 of 95 photos no total was found at all. The median time was one second for a receipt.

## Discussion

The sums work as a signal. A total is right about nine times in ten when they agree and about two times in ten when they do not. On clean words the signal made no mistake in 73 cases.

They do not work as a guarantee. The three false passes show two ways in which the test is blind. When the tax and the total are both unreadable, the items still add up to the subtotal, and the subtotal looks like a total. And when a receipt has one item, the item and the total are the same number, so the same misreading twice is no contradiction. A stricter rule, for example one that wants both the total check and the paid check, would remove some false passes and accept fewer documents. It was not tested, since the test receipts may be used only once.

The sums also take part in choosing the total. A passing check is therefore strong evidence but not independent proof.

The gap between 39 and 91 of 95 shows where the effort should go. Better rules could win at most a few totals; better OCR could win about fifty.

## Limits

- Only Indonesian receipts were measured. Invoices and receipts from other countries work in the samples and unit tests but were not measured.
- 28 accepted readings are few. The true share of wrong totals among them could be as low as 4% or as high as 27%.
- No learned method was run for comparison.
- The rules know labels in English and Indonesian only.
- Handwriting, and photos turned on their side, are not handled.
- The reading of shop names and dates is not measured, because the dataset hides them.
- The effect of each rule, and of the second look, was not measured apart from the counts above.

## Ethics and safe use

Receipts can show where a person was, what they bought and part of a card number. The page therefore reads documents on the visitor's own device and sends nothing away. Its content policy lets it load only from its own address.

The reader should not be used to pay or book amounts without a person looking. On photos like the test receipts, a person has to look at about seven in ten documents, and about one in ten of the rest will still be wrong. The page shows which check failed and with which numbers, so that a person can correct them.

The receipts are from a public dataset in which names are blurred. The sample invoice and its company are made up.

## Reproducing this work

There is no training step. With Node.js 22.18 or newer:

```
npm ci
npm test
node measure/run.ts test 0 1
node measure/combine.ts test
```

The measurement downloads 234 MB and writes `results/test.json`, which holds the printed values and the findings for every receipt. The versions of Tesseract.js, its language file and the parquet reader are pinned. The training receipts can be read in the same way with `train` in place of `test`. That result is not stored in the repository.

## References

1. S. Park, S. Shin, B. Lee, J. Lee, J. Surh, M. Seo, H. Lee. CORD: A Consolidated Receipt Dataset for Post-OCR Parsing. Document Intelligence Workshop at NeurIPS, 2019. https://openreview.net/forum?id=SJl3z659UH
2. Z. Huang, K. Chen, J. He, X. Bai, D. Karatzas, S. Lu, C. V. Jawahar. ICDAR2019 Competition on Scanned Receipt OCR and Information Extraction. ICDAR 2019, 1516-1520. https://doi.org/10.1109/ICDAR.2019.00244
3. G. Jaume, H. K. Ekenel, J.-P. Thiran. FUNSD: A Dataset for Form Understanding in Noisy Scanned Documents. 2019. https://arxiv.org/abs/1905.13538
4. Y. Xu, M. Li, L. Cui, S. Huang, F. Wei, M. Zhou. LayoutLM: Pre-training of Text and Layout for Document Image Understanding. KDD 2020, 1192-1200. https://doi.org/10.1145/3394486.3403172
5. X. Liu, F. Gao, Q. Zhang, H. Zhao. Graph Convolution for Multimodal Information Extraction from Visually Rich Documents. 2019. https://arxiv.org/abs/1903.11279
6. G. Kim, T. Hong, M. Yim et al. OCR-free Document Understanding Transformer. 2021. https://arxiv.org/abs/2111.15664
7. R. Smith. An Overview of the Tesseract OCR Engine. ICDAR 2007, 629-633. https://doi.org/10.1109/ICDAR.2007.4376991
8. Y. Geifman, R. El-Yaniv. Selective Classification for Deep Neural Networks. 2017. https://arxiv.org/abs/1705.08500
9. N. Otsu. A Threshold Selection Method from Gray-Level Histograms. IEEE Transactions on Systems, Man, and Cybernetics 9(1), 62-66, 1979. https://doi.org/10.1109/TSMC.1979.4310076
10. E. B. Wilson. Probable Inference, the Law of Succession, and Statistical Inference. Journal of the American Statistical Association 22(158), 209-212, 1927. https://doi.org/10.1080/01621459.1927.10502953

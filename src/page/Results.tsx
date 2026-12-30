import type { Report, Row, Summary } from '../../measure/score.ts';
import type { Share } from '../../measure/stats.ts';
import test from '../../results/test.json';

const { summary, rows } = test as unknown as { summary: Summary; rows: Row[] };
const percent = (part: number) => `${Math.round(part * 100)}%`;
const range = ({ range: [low, high] }: Share) => `${percent(low)} to ${percent(high)}`;

/** One square for each receipt, so the few mistakes can be seen and counted. */
function Tally({ title, some }: { title: string; some: Row[] }) {
  const right = some.filter((row) => row.photo.total === row.truth.total).length;
  return (
    <div className="panel">
      <h2>
        {title}: {some.length}
      </h2>
      <div className="squares" aria-hidden="true">
        {some.map((row, i) => (
          <i key={row.id} className={i < right ? 'right' : 'wrong'} />
        ))}
      </div>
      <p>
        Total right on {right}, wrong or missing on {some.length - right}
      </p>
    </div>
  );
}

const LINES: [string, (report: Report) => Share][] = [
  ['Total is right', (r) => r.total],
  ['Subtotal is right', (r) => r.subtotal],
  ['Tax is right', (r) => r.tax],
  ['Item prices found', (r) => r.pricesFound],
  ['Marked as adding up', (r) => r.addsUp],
  ['Adds up, but the total is wrong', (r) => r.addsUpButWrong],
];

const Cell = ({ share }: { share: Share }) => (
  <td>
    {share.count} of {share.of} <small>{range(share)}</small>
  </td>
);

export function Results() {
  const { photo, typed, label, largest, withTotal } = summary;
  const known = rows.filter((row) => row.truth.total !== null);
  return (
    <section data-view="accuracy" className="stack">
      <header className="head">
        <h1>How far can you trust the sums?</h1>
        <p>
          They help, but a person should still look. The rules were fixed, then {summary.receipts} Indonesian receipts
          they had never seen were read once from phone photos. {withTotal} have a known total. The sums agreed on{' '}
          {photo.addsUp.count} of those, and {photo.addsUpButWrong.count} of the {photo.addsUp.count} still had a wrong
          total. With so few receipts, the true share of wrong ones could be anywhere from {range(photo.addsUpButWrong)}
          .
        </p>
      </header>
      <div className="cols">
        <Tally title="Adds up" some={known.filter((row) => row.photo.addsUp)} />
        <Tally title="Needs a look" some={known.filter((row) => !row.photo.addsUp)} />
      </div>
      <div className="panel scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Measured</th>
              <th scope="col">From the photo</th>
              <th scope="col">Same rules on typed words</th>
            </tr>
          </thead>
          <tbody>
            {LINES.map(([name, pick]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <Cell share={pick(photo)} />
                <Cell share={pick(typed)} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text">
        The sums sort good readings from bad ones, but they do not find more totals. Without them, taking the amount
        with the strongest total label is right on {label.count} of {label.of} ({range(label)}), and taking the largest
        amount on {largest.count} ({range(largest)}). On typed words the same rules do well, so better OCR would help
        most.
      </p>
      <p className="text quiet small">
        The second figure in each cell is the likely range (95%). Typed words come with the dataset and have no reading
        mistakes, so the gap between the columns shows what OCR loses. Invoices and other countries were not measured.
      </p>
    </section>
  );
}

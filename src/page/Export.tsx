import { showAmount } from '../read/checks.ts';
import { toCsv } from '../read/csv.ts';
import { totalsByCurrency, type Doc } from './state.ts';

function save(docs: Doc[]) {
  const rows = docs.flatMap(({ name, reading, approved }) => (approved && reading ? [{ file: name, reading }] : []));
  const address = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: address, download: 'approved-documents.csv' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}

export function Export({ docs }: { docs: Doc[] }) {
  const totals = totalsByCurrency(docs);
  return (
    <section data-view="approved" className="stack">
      <header className="head">
        <h1>Approved</h1>
        <p>Documents you have approved, added up for each currency. Nothing is saved when you close this page.</p>
      </header>
      {totals.length ? (
        <div className="panel stack">
          <table>
            <thead>
              <tr>
                <th scope="col">Currency</th>
                <th scope="col">Documents</th>
                <th scope="col">Tax</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {totals.map((line) => (
                <tr key={line.code}>
                  <th scope="row">{line.code || 'Not shown'}</th>
                  <td>{line.documents}</td>
                  <td>{line.code && showAmount(line.tax)}</td>
                  <td className="sum">{line.code ? showAmount(line.total) : 'Fill in the currency'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <button type="button" className="main" onClick={() => save(docs)}>
              Download CSV
            </button>
          </div>
        </div>
      ) : (
        <p className="note">
          Nothing is approved yet. Open a document under <a href="#documents">Documents</a>, look at its checks and
          approve it.
        </p>
      )}
    </section>
  );
}

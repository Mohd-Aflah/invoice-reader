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
    <section className="export" aria-labelledby="approved">
      <h2 id="approved">Approved</h2>
      {totals.length ? (
        <>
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
                  <td className="double">{line.code ? showAmount(line.total) : 'Fill in the currency'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => save(docs)}>
            Download CSV
          </button>
        </>
      ) : (
        <p>Nothing yet. Approved documents are totalled here, one line for each currency.</p>
      )}
      <p className="note">Nothing is saved when you close this page.</p>
    </section>
  );
}

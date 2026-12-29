import { showAmount } from '../read/checks.ts';
import { standingOf, type Doc } from './state.ts';

interface Props {
  docs: Doc[];
  current: number | undefined;
  choose: (id: number) => void;
  remove: (id: number) => void;
}

export function Queue({ docs, current, choose, remove }: Props) {
  return (
    <table className="queue">
      <caption className="hidden">Documents</caption>
      <thead>
        <tr>
          <th scope="col">Document</th>
          <th scope="col">Total</th>
          <th scope="col">
            <span className="hidden">Remove</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {docs.map((doc) => {
          const standing = standingOf(doc, docs);
          return (
            <tr key={doc.id} className={doc.id === current ? 'current' : ''}>
              <td>
                <button
                  type="button"
                  className="open"
                  aria-current={doc.id === current ? 'true' : undefined}
                  onClick={() => choose(doc.id)}
                >
                  {doc.name}
                  <span className={`standing ${standing.toLowerCase().replaceAll(' ', '-')}`}>{standing}</span>
                </button>
              </td>
              <td>{doc.reading?.total ? showAmount(doc.reading.total.value) : ''}</td>
              <td>
                <button
                  type="button"
                  className="remove"
                  aria-label={`Remove ${doc.name}`}
                  onClick={() => remove(doc.id)}
                >
                  ×
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

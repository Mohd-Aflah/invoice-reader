import { parseAmount } from '../read/amounts.ts';
import { showAmount, type Check } from '../read/checks.ts';
import { MONEY_FIELDS, type Item, type Money, type MoneyField, type Reading } from '../read/types.ts';
import { Entry } from './Entry.tsx';
import type { Mark } from './Paper.tsx';

export const LABELS: Record<MoneyField, string> = {
  subtotal: 'Subtotal',
  discount: 'Discount',
  service: 'Service or delivery',
  tax: 'Tax',
  rounding: 'Rounding',
  total: 'Total',
  paid: 'Paid',
  change: 'Change',
};
const OPTIONAL: MoneyField[] = ['discount', 'service', 'rounding', 'paid', 'change'];
const RESULTS = { pass: 'Agrees', fail: 'Does not agree', unknown: 'Cannot tell' };

/** Every value that was read from the picture, with the place it came from. */
export function marksOf(reading: Reading): Mark[] {
  const all: { field: string; label: string; box?: Mark['box'] }[] = [
    { field: 'shop', label: 'Shop', box: reading.shop?.box },
    { field: 'date', label: 'Date', box: reading.date?.box },
    ...reading.items.map((item, i) => ({
      field: `item-${i}`,
      label: item.name || `Item ${i + 1}`,
      box: item.amount.box,
    })),
    ...MONEY_FIELDS.map((field) => ({ field, label: LABELS[field], box: reading[field]?.box })),
  ];
  return all.filter((mark): mark is Mark => mark.box !== undefined);
}

/** The amount that was typed, null when the box was emptied, or undefined when it is not an amount. */
export function typedAmount(text: string): Money | null | undefined {
  if (!text.trim()) return null;
  const value = parseAmount(text);
  return value === null ? undefined : { value };
}

const NOT_AN_AMOUNT = 'Type an amount such as 1,250.00.';

/** What could be decided comes first. The rest is folded away, because it needs no action. */
function Checks({ checks }: { checks: Check[] }) {
  const open = checks.filter((check) => check.result === 'unknown' && !check.ask);
  const decided = checks.filter((check) => !open.includes(check));
  const list = (some: Check[]) => (
    <ul className="checks">
      {some.map((check) => (
        <li key={check.id} className={check.ask ? 'ask' : check.result}>
          <strong>{RESULTS[check.result]}</strong> {check.says}
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <h2>Checks</h2>
      <div aria-live="polite">{decided.length ? list(decided) : <p>Nothing could be checked yet.</p>}</div>
      {open.length > 0 && (
        <details>
          <summary>{open.length} could not be checked</summary>
          {list(open)}
        </details>
      )}
    </>
  );
}

interface Props {
  reading: Reading;
  checks: Check[];
  change: (reading: Reading) => void;
  focus: (field: string) => void;
}

export function Fields({ reading, checks, change, focus }: Props) {
  const shown = MONEY_FIELDS.filter((field) => reading[field] || !OPTIONAL.includes(field));
  const hidden = OPTIONAL.filter((field) => !reading[field]);

  const setItem = (at: number, item: Item) =>
    change({ ...reading, items: reading.items.map((old, i) => (i === at ? item : old)) });
  const saveAmount = (field: MoneyField) => (text: string) => {
    const amount = typedAmount(text);
    if (amount === undefined) return NOT_AN_AMOUNT;
    change({ ...reading, [field]: amount });
    return '';
  };
  const saveDate = (text: string) => {
    const real = /^\d{4}-\d\d-\d\d$/.test(text) && new Date(`${text}T00:00Z`).toJSON()?.startsWith(text);
    if (text && !real) return 'Type a real date as year-month-day, such as 2026-03-15.';
    change({ ...reading, date: text ? { iso: text, unsure: false } : null });
    return '';
  };
  const saveCurrency = (text: string) => {
    const code = text.trim().toUpperCase();
    if (code && !/^[A-Z]{3}$/.test(code)) return 'Type three letters, such as IDR.';
    change({ ...reading, currency: { code, unsure: false } });
    return '';
  };

  return (
    <>
      <Checks checks={checks} />
      <div className="about">
        <Entry
          id="shop"
          label="Shop"
          value={reading.shop?.text ?? ''}
          onFocus={() => focus('shop')}
          save={(text) => {
            change({ ...reading, shop: text.trim() ? { text: text.trim() } : null });
            return '';
          }}
        />
        <Entry id="date" label="Date" value={reading.date?.iso ?? ''} save={saveDate} onFocus={() => focus('date')} />
        <Entry
          id="currency"
          label="Currency"
          value={reading.currency.code}
          save={saveCurrency}
          onFocus={() => focus('')}
        />
      </div>

      <table className="items">
        <caption>Items</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Amount</th>
            <th scope="col">
              <span className="hidden">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {reading.items.map((item, i) => (
            <tr key={i}>
              <td>
                <Entry
                  id={`item-name-${i}`}
                  label={`Name of item ${i + 1}`}
                  hideLabel
                  value={item.name}
                  onFocus={() => focus(`item-${i}`)}
                  save={(name) => {
                    setItem(i, { ...item, name });
                    return '';
                  }}
                />
              </td>
              <td>
                <Entry
                  id={`item-${i}`}
                  label={`Amount of item ${i + 1}`}
                  hideLabel
                  className="amount"
                  value={showAmount(item.amount.value)}
                  onFocus={() => focus(`item-${i}`)}
                  save={(text) => {
                    const amount = typedAmount(text);
                    if (!amount) return NOT_AN_AMOUNT;
                    setItem(i, { ...item, amount });
                    return '';
                  }}
                />
              </td>
              <td>
                <button
                  type="button"
                  className="remove"
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => change({ ...reading, items: reading.items.filter((_, at) => at !== i) })}
                >
                  ×
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="plain"
        onClick={() =>
          change({ ...reading, items: [...reading.items, { name: '', quantity: null, amount: { value: 0 } }] })
        }
      >
        Add an item
      </button>

      <div className="sums">
        {shown.map((field) => (
          <Entry
            key={field}
            id={field}
            label={LABELS[field]}
            className={`amount ${field}`}
            value={reading[field] ? showAmount(reading[field].value) : ''}
            save={saveAmount(field)}
            onFocus={() => focus(field)}
          />
        ))}
        {hidden.length > 0 && (
          <details>
            <summary>More amounts</summary>
            {hidden.map((field) => (
              <Entry
                key={field}
                id={field}
                label={LABELS[field]}
                className="amount"
                value=""
                save={saveAmount(field)}
                onFocus={() => focus(field)}
              />
            ))}
          </details>
        )}
      </div>
    </>
  );
}

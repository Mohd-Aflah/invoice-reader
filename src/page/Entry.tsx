import { useEffect, useState } from 'react';

interface Props {
  id: string;
  label: string;
  value: string;
  /** Returns a message when the text cannot be used, and otherwise saves it. */
  save: (text: string) => string;
  onFocus: () => void;
  className?: string;
  hideLabel?: boolean;
}

/** One line of the ledger. The text is checked and saved on leaving the box or pressing Enter. */
export function Entry({ id, label, value, save, onFocus, className = '', hideLabel }: Props) {
  const [draft, setDraft] = useState(value);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    setDraft(value);
    setProblem('');
  }, [value]);

  const finish = () => {
    if (draft !== value) setProblem(save(draft));
  };
  return (
    <div className={`entry ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'hidden' : ''}>
        {label}
      </label>
      <input
        id={id}
        value={draft}
        autoComplete="off"
        aria-invalid={problem !== ''}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={onFocus}
        onBlur={finish}
        onKeyDown={(event) => event.key === 'Enter' && finish()}
      />
      {problem && (
        <p id={`${id}-problem`} className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import type { Box } from '../read/types.ts';
import type { ReadDoc } from './state.ts';

export interface Mark {
  /** Matches the field beside the picture. */
  field: string;
  label: string;
  box: Box;
}

interface Props {
  doc: ReadDoc;
  marks: Mark[];
  active: string;
  choose: (field: string) => void;
}

/** The document, with a faint line under each word that was read and a frame around each value that was used. */
export function Paper({ doc, marks, active, choose }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const place = ({ x0, y0, x1, y1 }: Box) => ({
    left: `${(x0 / doc.width) * 100}%`,
    top: `${(y0 / doc.height) * 100}%`,
    width: `${((x1 - x0) / doc.width) * 100}%`,
    height: `${((y1 - y0) / doc.height) * 100}%`,
  });

  useEffect(() => {
    const frame = sheet.current;
    const mark = marks.find((m) => m.field === active);
    if (!frame || !mark) return;
    const middle = ((mark.box.y0 + mark.box.y1) / 2 / doc.height) * frame.scrollHeight;
    const seen = middle > frame.scrollTop + 40 && middle < frame.scrollTop + frame.clientHeight - 40;
    if (!seen) frame.scrollTop = middle - frame.clientHeight / 2;
  }, [active, marks, doc.height]);

  return (
    <div className="paper" ref={sheet} tabIndex={0} role="region" aria-label={`Picture of ${doc.name}`}>
      <div className="sheet">
        <img src={doc.picture} alt={`The document ${doc.name}`} />
        {doc.words.map((word, i) => (
          <span key={i} className="word" style={place(word)} />
        ))}
        {marks.map((mark) => (
          <button
            key={mark.field}
            type="button"
            className={mark.field === active ? 'mark active' : 'mark'}
            style={place(mark.box)}
            title={mark.label}
            aria-label={`Go to ${mark.label}`}
            onClick={() => choose(mark.field)}
          />
        ))}
      </div>
    </div>
  );
}

// The workspace: a queue, the document, its fields and what has been approved.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReadError } from '../read/file.ts';
import type { Reading } from '../read/types.ts';
import { Export } from './Export.tsx';
import { Fields, marksOf } from './Fields.tsx';
import { openFile } from './open.ts';
import { Paper } from './Paper.tsx';
import { Queue } from './Queue.tsx';
import { Results } from './Results.tsx';
import { checksFor, isRead, newDoc, standingOf, type Doc, type ReadDoc } from './state.ts';

const SAMPLES = ['bakery.jpg', 'restaurant.webp', 'office-supplies.pdf'];
const MAX_DOCS = 50;

async function sampleFiles(): Promise<File[]> {
  return Promise.all(
    SAMPLES.map(async (name) => {
      const response = await fetch(`./samples/${name}`);
      if (!response.ok) throw new Error('The samples could not be loaded.');
      return new File([await response.blob()], name);
    }),
  );
}

/** Reads the waiting documents one after another, because each reading already uses a whole processor core. */
function useReader(docs: Doc[], update: (id: number, changes: Partial<Doc>) => void) {
  const busy = useRef(false);
  useEffect(() => {
    const next = docs.find((doc) => doc.status === 'waiting');
    if (!next || busy.current) return;
    busy.current = true;
    update(next.id, { status: 'reading' });
    void openFile(next.file)
      .then((opened) => ({ ...opened, status: 'ready' as const }))
      .catch((error: unknown) => ({
        status: 'failed' as const,
        problem: error instanceof ReadError ? error.message : 'Something went wrong while reading this file.',
      }))
      .then((changes) => {
        busy.current = false;
        update(next.id, changes);
      });
  }, [docs, update]);
}

function Review({ doc, docs, update }: { doc: ReadDoc; docs: Doc[]; update: (changes: Partial<Doc>) => void }) {
  const [active, setActive] = useState('total');
  const marks = useMemo(() => marksOf(doc.reading), [doc.reading]);
  const checks = checksFor(doc, docs);
  const choose = (field: string) => {
    setActive(field);
    document.getElementById(field)?.focus();
  };
  const change = (reading: Reading) => update({ reading, approved: false });
  return (
    <>
      <section className="document panel" aria-label="Document">
        <Paper doc={doc} marks={marks} active={active} choose={choose} />
        <p className="hint">{doc.how} Choose a frame to find its field.</p>
      </section>
      <section className="fields panel" aria-label="Fields">
        <Fields reading={doc.reading} checks={checks} change={change} focus={setActive} />
        <button
          type="button"
          className={doc.approved ? '' : 'main'}
          onClick={() => update({ approved: !doc.approved })}
        >
          {doc.approved ? 'Take back approval' : 'Approve'}
        </button>
      </section>
    </>
  );
}

export function App() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [currentId, setCurrentId] = useState<number>();
  const [notice, setNotice] = useState('');
  const lastId = useRef(0);
  const picker = useRef<HTMLInputElement>(null);

  const update = useCallback((id: number, changes: Partial<Doc>) => {
    setDocs((all) => all.map((doc) => (doc.id === id ? { ...doc, ...changes } : doc)));
  }, []);
  useReader(docs, update);

  const add = (files: File[]) => {
    const room = Math.max(0, MAX_DOCS - docs.length);
    const added = files.slice(0, room).map((file) => newDoc(++lastId.current, file));
    setNotice(files.length > room ? `This page holds ${MAX_DOCS} documents. Export some and remove them first.` : '');
    setDocs((all) => [...all, ...added]);
    setCurrentId((id) => id ?? added[0]?.id);
  };
  const remove = (id: number) => {
    const doc = docs.find((d) => d.id === id);
    if (doc?.picture) URL.revokeObjectURL(doc.picture);
    const rest = docs.filter((d) => d.id !== id);
    setDocs(rest);
    if (id === currentId) setCurrentId(rest[0]?.id);
  };
  const clear = () => {
    for (const doc of docs) if (doc.picture) URL.revokeObjectURL(doc.picture);
    setDocs([]);
    setCurrentId(undefined);
  };
  const trySamples = () => {
    sampleFiles().then(add, (error: Error) => setNotice(error.message));
  };
  // The page opens with the samples, so a visitor sees the reader work at once.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    trySamples();
  });

  const current = docs.find((doc) => doc.id === currentId);
  const certain = docs.filter((doc) => standingOf(doc, docs) === 'Adds up');
  const approveAll = () =>
    setDocs((all) => all.map((doc) => (certain.some((c) => c.id === doc.id) ? { ...doc, approved: true } : doc)));

  return (
    <div
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        add([...event.dataTransfer.files]);
      }}
    >
      <section data-view="documents">
        <div className="top">
          <header className="head">
            <h1>Documents</h1>
            <p>
              Reads receipts and invoices, then checks the sums. When they agree, the reading is usually right. When
              they do not, it shows you where to look.
            </p>
          </header>
          <div>
            <div className="row">
              <button type="button" className="main" onClick={() => picker.current?.click()}>
                Add files
              </button>
              {!docs.length && (
                <button type="button" onClick={trySamples}>
                  Try three samples
                </button>
              )}
              {docs.length > 0 && (
                <button type="button" onClick={clear}>
                  Remove all
                </button>
              )}
            </div>
            <p className="hint">JPEG, PNG, WebP or PDF, up to 20 MB each. You can also drop files on this page.</p>
          </div>
        </div>
        <input
          ref={picker}
          className="hidden"
          type="file"
          aria-label="Add photos, scans or PDFs"
          tabIndex={-1}
          multiple
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(event) => {
            add([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
        {notice && (
          <p className="problem" role="alert">
            {notice}
          </p>
        )}
        {docs.length > 0 && (
          <div className="desk">
            <section className="tray panel" aria-label="Documents">
              <Queue docs={docs} current={currentId} choose={setCurrentId} remove={remove} />
              {certain.length > 0 && (
                <button type="button" onClick={approveAll}>
                  Approve the {certain.length} that {certain.length === 1 ? 'adds' : 'add'} up
                </button>
              )}
            </section>
            {current && isRead(current) && (
              <Review key={current.id} doc={current} docs={docs} update={(changes) => update(current.id, changes)} />
            )}
            {current && !isRead(current) && (
              <p className={current.status === 'failed' ? 'wait note bad' : 'wait note'} role="status">
                {current.problem || `Reading ${current.name}. The first one takes longer, while the text reader loads.`}
              </p>
            )}
          </div>
        )}
        {!docs.length && <p className="note">No documents. Add your own or try the samples.</p>}
        <p className="hint">
          The two sample receipts are from <a href="https://github.com/clovaai/cord">CORD</a> by Park et al., 2019,
          under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, saved in a smaller format. The
          sample invoice is made up, with one wrong sum.
        </p>
      </section>
      <Export docs={docs} />
      <Results />
    </div>
  );
}

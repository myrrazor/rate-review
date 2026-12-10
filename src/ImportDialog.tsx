import { useEffect, useRef, useState } from "react";
import {
  fields,
  fromCsv,
  guessMapping,
  parseCsv,
  type CsvTable,
  type Field,
  type Mapping,
} from "./csv.ts";
import { limits, type Dataset } from "./analysis.ts";
import { openReviewFile, type OpenedReview } from "./reviewFile.ts";
import { period } from "./format.ts";
import sampleCsv from "../examples/checkout.csv";
const labels: Record<Field, string> = {
  period: "Period",
  segment: "Segment",
  events: "Completed events",
  total: "Opportunities",
};
export function ImportDialog({
  onClose,
  onLoad,
  onRestore,
}: {
  onClose: () => void;
  onLoad: (data: Dataset) => void;
  onRestore: (file: OpenedReview, name: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    sequence = useRef(0);
  const [table, setTable] = useState<CsvTable | null>(null),
    [mapping, setMapping] = useState<Mapping>({
      period: -1,
      segment: -1,
      events: -1,
      total: -1,
    });
  const [saved, setSaved] = useState<OpenedReview | null>(null);
  const [filename, setFilename] = useState(""),
    [title, setTitle] = useState("Conversion rate"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => {
      d.close();
      sequence.current++;
    };
  }, []);
  async function pick(file: File | undefined) {
    if (!file) return;
    const id = ++sequence.current;
    setError("");
    setBusy(true);
    setTable(null);
    setSaved(null);
    try {
      if (file.size > limits.bytes)
        throw new Error("Choose a file of 1 MiB or less.");
      const text = await file.text();
      if (id !== sequence.current) return;
      if (file.name.toLowerCase().endsWith(".json")) {
        const review = await openReviewFile(text);
        if (id !== sequence.current) return;
        setSaved(review);
      } else {
        const t = parseCsv(text);
        setTable(t);
        setMapping(guessMapping(t.headers));
      }
      setFilename(file.name);
    } catch (e) {
      if (id === sequence.current) setError((e as Error).message);
    } finally {
      if (id === sequence.current) setBusy(false);
    }
  }
  function load() {
    if (saved) {
      onRestore(saved, filename);
      return;
    }
    if (!table) return;
    try {
      onLoad(fromCsv(table, mapping, title, filename));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <dialog ref={dialog} aria-labelledby="import-title" onCancel={onClose}>
      <div className="dialog-head">
        <div>
          <h2 id="import-title">Open data or a saved review</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Close file picker"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <p>
        Choose a grouped CSV or a saved review file. Both open in this browser.
      </p>
      <label className="file-label">
        Choose file{" "}
        <input
          aria-label="Choose file"
          type="file"
          accept=".csv,.json,text/csv,application/json"
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </label>
      <div className="micro">
        {busy ? "Reading…" : "1 MiB maximum"} ·{" "}
        <a
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(sampleCsv)}
          download="checkout.csv"
        >
          Example CSV
        </a>
      </div>
      {saved && (
        <div className="file-preview">
          <strong>{saved.data.title}</strong>
          <p>
            {period(saved.before)} to {period(saved.after)} ·{" "}
            {saved.data.dimension}
          </p>
          <p>
            Counts: {saved.data.eventsLabel} / {saved.data.totalLabel}
          </p>
          <p>
            Checksum verified. The rates will be calculated from the saved
            counts.
          </p>
          {saved.note && (
            <p>
              <b>Reviewer note</b>
              <br />
              {saved.note}
            </p>
          )}
        </div>
      )}
      {table && (
        <>
          <label className="field">
            Metric title
            <input
              value={title}
              maxLength={80}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <div className="mapping">
            {fields.map((f) => (
              <label className="field" key={f}>
                {labels[f]}
                <select
                  value={mapping[f]}
                  onChange={(e) =>
                    setMapping({ ...mapping, [f]: Number(e.target.value) })
                  }
                >
                  <option value={-1}>Choose column</option>
                  {table.headers.map((h, i) => (
                    <option value={i} key={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p className="micro">
            {table.rows.length.toLocaleString()} grouped rows. Periods use
            YYYY-MM, YYYY-MM-DD, or a midnight timestamp. Counts must be whole
            numbers of zero or more.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button" onClick={onClose}>
          Cancel
        </button>
        <button
          className="button primary"
          onClick={load}
          disabled={(!table && !saved) || busy}
        >
          {saved ? "Open saved review" : "Review data"}
        </button>
      </div>
    </dialog>
  );
}

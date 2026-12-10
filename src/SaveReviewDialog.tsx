import { useEffect, useRef, useState } from "react";
import { type Dataset } from "./analysis.ts";
import { period } from "./format.ts";
import { noteLimit, saveReviewFile, type ReviewView } from "./reviewFile.ts";
import { saveDownload } from "./saveDownload.ts";
export function SaveReviewDialog({
  data,
  view,
  onClose,
  onSaved,
}: {
  data: Dataset;
  view: ReviewView;
  onClose: () => void;
  onSaved: (note: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    active = useRef(true);
  const [note, setNote] = useState(view.note),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    active.current = true;
    el.showModal();
    return () => {
      active.current = false;
      el.close();
    };
  }, []);
  async function save() {
    setBusy(true);
    setError("");
    try {
      const text = await saveReviewFile(data, { ...view, note });
      if (!active.current) return;
      saveDownload(
        text,
        "application/json",
        "rate-review-" + view.before + "-to-" + view.after + ".review.json",
      );
      onSaved(note);
    } catch (e) {
      if (active.current) setError((e as Error).message);
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="save-title">
      <div className="dialog-head">
        <h2 id="save-title">Save review</h2>
        <button
          className="icon-button"
          aria-label="Close save review"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <p>
        The file includes grouped counts for <b>{period(view.before)}</b> and{" "}
        <b>{period(view.after)}</b>, plus your current chart and selected group.
        A colleague can open it in Rate Review without the original CSV.
      </p>
      <label className="field">
        Note for the reviewer (optional)
        <textarea
          rows={3}
          maxLength={noteLimit}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <p className="micro">
        The file contains plain text. Other periods are left out.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button" onClick={onClose}>
          Cancel
        </button>
        <button className="button primary" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Download review file"}
        </button>
      </div>
    </dialog>
  );
}

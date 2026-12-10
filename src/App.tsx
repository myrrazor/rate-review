import { useMemo, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { compare, type Dataset, type Driver } from "./analysis.ts";
import { fromCsv, parseCsv, guessMapping } from "./csv.ts";
import {
  pct,
  change,
  count,
  period,
  finding,
  makeBrief,
  largestShareChange,
  sameMixText,
  summary,
} from "./format.ts";
import { Bridge, Shares } from "./Charts.tsx";
import { CopySummary } from "./CopySummary.tsx";
import { SourceCheck } from "./SourceCheck.tsx";
import { SaveReviewDialog } from "./SaveReviewDialog.tsx";
import { saveDownload } from "./saveDownload.ts";
import type { OpenedReview } from "./reviewFile.ts";
import { ImportDialog } from "./ImportDialog.tsx";
import raw from "../examples/checkout.csv";
import "./style.css";

const table = parseCsv(raw);
const demo = {
  ...fromCsv(
    table,
    guessMapping(table.headers),
    "Checkout conversion",
    "checkout.csv",
  ),
  sample: true,
};
function initial(data: Dataset) {
  return {
    data,
    before: data.periods.at(-2)!,
    after: data.periods.at(-1)!,
    selected: "",
    mode: "bridge" as "bridge" | "share",
    limit: 8,
    note: "",
    opened: null as { name: string; sha256: string } | null,
  };
}
type State = ReturnType<typeof initial>;
type Action =
  | { type: "load"; data: Dataset }
  | { type: "restore"; file: OpenedReview; name: string }
  | { type: "note"; value: string }
  | { type: "before" | "after" | "select"; value: string }
  | { type: "mode"; value: "bridge" | "share" }
  | { type: "more" };
function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "load":
      return initial(a.data);
    case "restore": {
      const f = a.file;
      const result = compare(f.data, f.before, f.after);
      return {
        ...initial(f.data),
        before: f.before,
        after: f.after,
        selected: f.selected,
        mode: f.mode,
        note: f.note,
        limit: Math.max(
          8,
          result.drivers.findIndex((d) => d.segment === f.selected) + 1,
        ),
        opened: { name: a.name, sha256: f.sha256 },
      };
    }
    case "note":
      return {
        ...s,
        note: a.value,
        opened: a.value === s.note ? s.opened : null,
      };
    case "before":
      return {
        ...s,
        before: a.value,
        selected: "",
        limit: 8,
        note: "",
        opened: null,
      };
    case "after":
      return {
        ...s,
        after: a.value,
        selected: "",
        limit: 8,
        note: "",
        opened: null,
      };
    case "select":
      return { ...s, selected: a.value };
    case "mode":
      return { ...s, mode: a.value };
    case "more":
      return { ...s, limit: s.limit + 16 };
  }
}
function Detail({
  driver: d,
  before,
  after,
  data,
}: {
  data: Dataset;
  driver: Driver;
  before: string;
  after: string;
}) {
  return (
    <aside className="detail panel" aria-label="Selected segment">
      <h3>{d.segment}</h3>
      <table className="inspection">
        <caption className="sr-only">Counts for {d.segment}</caption>
        <thead>
          <tr>
            <th></th>
            <th>{period(before)}</th>
            <th>{period(after)}</th>
          </tr>
        </thead>
        <tbody>
          {[
            [
              data.sample ? "Checkouts" : data.eventsLabel,
              count(d.previous.events),
              count(d.current.events),
            ],
            [
              data.sample ? "Visits" : data.totalLabel,
              count(d.previous.total),
              count(d.current.total),
            ],
            ["Rate", pct(d.rate0), pct(d.rate1)],
            [
              data.sample ? "Share of visits" : "Group share",
              pct(d.share0, 1),
              pct(d.share1, 1),
            ],
          ].map(([label, a, b]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(d.rate0 === null || d.rate1 === null) && (
        <p className="micro">
          A period has no opportunities. Its rate is unknown. The change is
          assigned to audience mix.
        </p>
      )}
    </aside>
  );
}
function App() {
  const [state, dispatch] = useReducer(reducer, demo, initial),
    [dialog, setDialog] = useState<"open" | "save" | null>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  function closeDialog() {
    const opener = dialog === "save" ? saveButton : importButton;
    setDialog(null);
    requestAnimationFrame(() => opener.current?.focus());
  }
  const { data, before, after, mode } = state;
  const r = useMemo(() => compare(data, before, after), [data, before, after]);
  const selected =
    r.drivers.find((d) => d.segment === state.selected) ?? r.drivers[0];
  const dimension = data.sample ? "Acquisition channel" : data.dimension;
  const noun = data.sample ? "channel" : "group";
  const copyText = summary(data, r);
  function download() {
    const text =
      makeBrief(data, r) +
      (state.note ? "\nReview note\n" + state.note + "\n" : "");
    saveDownload(
      text,
      "text/plain;charset=utf-8",
      "rate-review-" + before + "-to-" + after + ".txt",
    );
  }
  return (
    <>
      <header className="top">
        <div className="top-inner">
          <span className="brand">Rate Review</span>
          <div className="top-actions">
            {(!data.sample || state.opened || data.periods.length === 2) && (
              <button
                className="text-button"
                onClick={() => dispatch({ type: "load", data: demo })}
              >
                Load sample
              </button>
            )}
            <button
              ref={importButton}
              className="button"
              onClick={() => setDialog("open")}
            >
              Open file
            </button>
            <button
              ref={saveButton}
              className="button primary"
              onClick={() => setDialog("save")}
            >
              Save review
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="title-row">
          <div>
            <h1>{data.title}</h1>
            <p>
              {data.sample ? "Sample checkout data" : data.source} ·{" "}
              {r.drivers.length} {noun}
              {r.drivers.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="period-group">
            <span>Compare</span>
            <select
              aria-label="Starting period"
              value={before}
              onChange={(e) =>
                dispatch({ type: "before", value: e.target.value })
              }
            >
              {data.periods
                .filter((p) => p < after)
                .map((p) => (
                  <option key={p} value={p}>
                    {period(p)}
                  </option>
                ))}
            </select>
            <span aria-hidden="true">→</span>
            <select
              aria-label="Ending period"
              value={after}
              onChange={(e) =>
                dispatch({ type: "after", value: e.target.value })
              }
            >
              {data.periods
                .filter((p) => p > before)
                .map((p) => (
                  <option key={p} value={p}>
                    {period(p)}
                  </option>
                ))}
            </select>
          </div>
        </div>
        {(state.opened || state.note) && (
          <section className="saved-review" aria-label="Review file details">
            {state.note && (
              <div>
                <strong>Reviewer note</strong>
                <p>{state.note}</p>
              </div>
            )}
            {state.opened && (
              <details>
                <summary>Opened {state.opened.name}</summary>
                <p>
                  Rate Review checked the file and recalculated the rates from
                  its counts. Source: {data.source}.
                </p>
                <p>
                  File SHA-256 <code>{state.opened.sha256}</code>
                </p>
                <SourceCheck key={state.opened.sha256} data={data} />
              </details>
            )}
          </section>
        )}
        <section className="overview" aria-label="Review overview">
          <div className="chart-card">
            <div className="chart-top">
              <h2>Overall rate</h2>
              <div className="switch" aria-label="Chart view">
                <button
                  aria-pressed={mode === "bridge"}
                  onClick={() => dispatch({ type: "mode", value: "bridge" })}
                >
                  Rate change
                </button>
                <button
                  aria-pressed={mode === "share"}
                  onClick={() => dispatch({ type: "mode", value: "share" })}
                >
                  Group shares
                </button>
              </div>
            </div>
            <div className="kpi-line">
              <strong>{pct(r.rate1)}</strong>
              <span className="delta">{change(r.delta)}</span>
            </div>
            <p className="kpi-note">
              {period(after)} · {count(r.current.events)} of{" "}
              {count(r.current.total)}{" "}
              {data.sample ? "visits" : "opportunities"}
            </p>
            {mode === "bridge" ? (
              <Bridge review={r} noun={noun} />
            ) : (
              <Shares
                review={r}
                onSelect={(value) => dispatch({ type: "select", value })}
              />
            )}
          </div>
          <aside className="finding panel">
            <h2>{finding(r, noun)}</h2>
            <div className="effect">
              <div>
                <i className="chip mix" />
                Change in {noun} mix
              </div>
              <strong>{change(r.mix)}</strong>
            </div>
            <div className="effect">
              <div>
                <i className="chip within" />
                Change in {noun} rates
              </div>
              <strong>{change(r.within)}</strong>
            </div>
            <p>
              {largestShareChange(data, r)} {sameMixText(r, noun)}
            </p>
            <div className="report-actions">
              <CopySummary key={copyText} text={copyText} />
              <button className="text-button" onClick={download}>
                Download report
              </button>
            </div>
          </aside>
        </section>
        <section className="breakdown" aria-label="Segment breakdown">
          <div className="drivers panel">
            <div className="panel-head">
              <h2>{data.sample ? "Channel breakdown" : "Group breakdown"}</h2>
              <p>One percentage point (pp) is the gap between 10% and 11%.</p>
            </div>
            <div className="table-wrap">
              <table className="drivers-table">
                <thead>
                  <tr>
                    <th>{dimension}</th>
                    <th>Mix</th>
                    <th>Rates</th>
                    <th>Total effect</th>
                  </tr>
                </thead>
                <tbody>
                  {r.drivers.slice(0, state.limit).map((d) => (
                    <tr
                      key={d.segment}
                      className={d === selected ? "active" : ""}
                      onClick={() =>
                        dispatch({ type: "select", value: d.segment })
                      }
                    >
                      <th>
                        <button
                          aria-pressed={d === selected}
                          onClick={() =>
                            dispatch({ type: "select", value: d.segment })
                          }
                        >
                          {d.segment}
                        </button>
                      </th>
                      <td>{change(d.mix)}</td>
                      <td>{change(d.within)}</td>
                      <td className="net">{change(d.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {state.limit < r.drivers.length && (
              <button
                className="more"
                onClick={() => dispatch({ type: "more" })}
              >
                Show more segments
              </button>
            )}
          </div>
          <Detail data={data} driver={selected} before={before} after={after} />
        </section>
        <footer>
          <details>
            <summary>How the math works</summary>
            <p>
              Mix changes when a group gains or loses a share of the total. We
              multiply each change in share by the group's average rate. For
              rates, we multiply each change in rate by the group's average
              share. Add both parts to get the overall change before rounding.
              Groups with data in only one period count toward mix.
            </p>
          </details>
        </footer>
      </main>
      {dialog === "open" && (
        <ImportDialog
          onClose={closeDialog}
          onRestore={(file, name) => {
            dispatch({ type: "restore", file, name });
            closeDialog();
          }}
          onLoad={(dataset) => {
            dispatch({ type: "load", data: dataset });
            closeDialog();
          }}
        />
      )}
      {dialog === "save" && (
        <SaveReviewDialog
          data={data}
          view={{
            before,
            after,
            mode,
            selected: selected.segment,
            note: state.note,
          }}
          onClose={closeDialog}
          onSaved={(note) => {
            dispatch({ type: "note", value: note });
            closeDialog();
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

import type { Review } from "./analysis.ts";
import { change, pct, period } from "./format.ts";

export function Bridge({ review: r, noun }: { review: Review; noun: string }) {
  const middle = r.rate0 + r.mix;
  const low = Math.min(0, middle),
    high = Math.max(0.01, r.rate0, middle, r.rate1);
  const rawStep = (high - low) / 4;
  const power = 10 ** Math.floor(Math.log10(rawStep));
  const unit =
    [1, 2, 2.5, 5, 10].find((step) => step * power >= rawStep)! * power;
  const min = Math.floor(low / unit) * unit,
    max = Math.ceil(high / unit) * unit;
  const y = (v: number) => 145 - ((v - min) / (max - min)) * 108;
  const ticks = Array.from(
    { length: Math.round((max - min) / unit) + 1 },
    (_, i) => min + i * unit,
  );
  const columns = [
    {
      name: period(r.before),
      start: 0,
      stop: r.rate0,
      color: "#494e89",
      value: pct(r.rate0),
    },
    {
      name: noun === "channel" ? "Channel mix" : "Group mix",
      start: r.rate0,
      stop: middle,
      color: "#ad5136",
      value: change(r.mix),
    },
    {
      name: noun === "channel" ? "Channel rates" : "Group rates",
      start: middle,
      stop: r.rate1,
      color: "#267259",
      value: change(r.within),
    },
    {
      name: period(r.after),
      start: 0,
      stop: r.rate1,
      color: "#494e89",
      value: pct(r.rate1),
    },
  ];
  return (
    <svg
      className="bridge"
      viewBox="0 0 700 180"
      role="img"
      aria-label={
        "Rate change. " + columns.map((c) => c.name + " " + c.value).join(", ")
      }
    >
      {ticks.map((t, i) => (
        <g key={i}>
          <text x="38" y={y(t) + 4} textAnchor="end" className="axis">
            {pct(t, unit < 0.01 ? 1 : 0)}
          </text>
          <line
            x1="52"
            x2="683"
            y1={y(t)}
            y2={y(t)}
            stroke="#d3d5d8"
            strokeDasharray="2 5"
          />
        </g>
      ))}
      {columns.map((c, i) => {
        const x = 80 + i * 155,
          top = Math.min(y(c.start), y(c.stop));
        return (
          <g key={c.name}>
            {i < 3 && (
              <line
                x1={x + 90}
                x2={x + 155}
                y1={y(c.stop)}
                y2={y(c.stop)}
                stroke="#7a7c85"
                strokeDasharray="4 4"
              />
            )}
            <rect
              x={x}
              y={top}
              width="90"
              height={Math.max(1, Math.abs(y(c.start) - y(c.stop)))}
              fill={c.color}
              rx="2"
            />
            <text
              x={x + 45}
              y={top - 9}
              textAnchor="middle"
              className="bar-value"
              fill={c.color}
            >
              {c.value}
            </text>
            <text x={x + 45} y="171" className="bar-label" textAnchor="middle">
              {c.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const colors = [
  "#b5a6ff",
  "#8ad7c1",
  "#f5b090",
  "#f2d797",
  "#95bdea",
  "#dfabd7",
];
export function Shares({
  review: r,
  onSelect,
}: {
  review: Review;
  onSelect: (s: string) => void;
}) {
  // Keep labels and hit targets usable for broad exports.
  const ranked = [...r.drivers].sort(
    (a, b) => b.share0 + b.share1 - a.share0 - a.share1,
  );
  const items = ranked
    .slice(0, 5)
    .map((d) => ({ label: d.segment, a: d.share0, b: d.share1, other: false }));
  if (ranked.length > 5)
    items.push({
      label: "Other segments",
      a: ranked.slice(5).reduce((n, d) => n + d.share0, 0),
      b: ranked.slice(5).reduce((n, d) => n + d.share1, 0),
      other: true,
    });
  return (
    <div className="shares">
      {(["a", "b"] as const).map((p, i) => (
        <div className="share-row" key={p}>
          <div className="share-caption">{period(i ? r.after : r.before)}</div>
          <div className="share-bar">
            {items.map((d, j) => {
              const style = { width: pct(d[p], 5), background: colors[j] },
                label =
                  d.label +
                  " · " +
                  period(i ? r.after : r.before) +
                  " · " +
                  pct(d[p]);
              return d.other || !d[p] ? (
                <span key={j} title={label} style={style} />
              ) : (
                <button
                  key={j}
                  aria-label={label}
                  title={label}
                  style={style}
                  onClick={() => onSelect(d.label)}
                />
              );
            })}
          </div>
        </div>
      ))}
      <div className="share-key">
        {items.map((d, i) =>
          d.other ? (
            <span key={i}>{d.label}</span>
          ) : (
            <button key={i} onClick={() => onSelect(d.label)}>
              <i style={{ background: colors[i] }} />
              {d.label}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

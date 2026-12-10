import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compare, makeDataset, type Observation } from "../src/analysis.ts";
import { parseCsv, fromCsv, guessMapping } from "../src/csv.ts";
import { finding, makeBrief, change, period } from "../src/format.ts";
const metadata = {
  title: "Activation",
  dimension: "channel",
  source: "sample.csv",
  sample: true,
};
const row = (
  period: string,
  segment: string,
  events: number,
  total: number,
): Observation => ({ period, segment, events, total });
const a = "2026-10",
  b = "2026-11";
const records = [row(a, "A", 2, 10), row(b, "A", 4, 10)];
const dataset = (rows: Observation[]) => makeDataset(rows, metadata);
const near = (n: number, want: number) =>
  assert.ok(Math.abs(n - want) < 1e-12, n + " differs from " + want);
const sampleText = readFileSync(
  new URL("../examples/checkout.csv", import.meta.url),
  "utf8",
);
const table = parseCsv(sampleText),
  demo = fromCsv(
    table,
    guessMapping(table.headers),
    "Checkout conversion",
    "checkout.csv",
  );
test("the sample reconciles an aggregate decline with universal segment improvements", () => {
  const r = compare(demo, a, b);
  near(r.rate0, 0.146);
  near(r.rate1, 0.106);
  near(r.sameMixRate!, 0.161);
  near(r.mix, -0.0535);
  near(r.within, 0.0135);
  assert.equal(r.drivers[0].segment, "Direct");
  assert.equal(
    finding(r),
    "The overall rate fell while every group's rate rose.",
  );
  assert.match(makeBrief(demo, r), /1,272 \/ 12,000/);
  assert.match(makeBrief(demo, r), /−5.35 pp/);
});
test("one-period and zero-exposure segments contribute to mix and disclose the missing rate", () => {
  const r = compare(
    dataset([row(a, "A", 1, 4), row(b, "B", 2, 4), row(a, "Zero", 0, 0)]),
    a,
    b,
  );
  assert.equal(r.sameMixRate, null);
  near(r.mix, 0.25);
  near(r.within, 0);
  assert.equal(r.drivers.find((s) => s.segment === "B")?.rate0, null);
  assert.match(makeBrief(demo, r), /Rate: — → 50.00%/);
});
test("conservation and reversal hold across 500 seeded segment distributions", () => {
  let seed = 73;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 500; i++) {
    const rows: Observation[] = [];
    for (const p of [a, b])
      for (let j = 0; j < 12; j++) {
        const total = j === 0 ? 1000 : Math.floor(rand() * 500);
        rows.push(row(p, "group" + j, Math.floor(rand() * (total + 1)), total));
      }
    const data = dataset(rows),
      r = compare(data, a, b),
      back = compare(data, b, a);
    near(r.mix + r.within, r.delta);
    near(r.mix, -back.mix);
    near(r.within, -back.within);
    near(
      r.drivers.reduce((n, s) => n + s.net, 0),
      r.delta,
    );
  }
});
test("input validation rejects ambiguous periods and unsafe counts", () => {
  const invalid = [
    [row("2026-02-30", "x", 1, 1), ...records],
    [row("2026-11-01", "x", 1, 1), ...records],
    [row(b, "A", 1, 1), ...records],
    [row(a, "A", -1, 10), row(b, "A", 1, 1)],
    [row(a, "A", 11, 10), row(b, "A", 1, 1)],
    [row(a, "A", 0, 0), row(b, "A", 1, 1)],
    [
      row(a, "A", 0, Number.MAX_SAFE_INTEGER),
      row(a, "B", 0, 1),
      row(b, "A", 1, 1),
    ],
    [row(a, "A", 1, 9.5), row(b, "A", 1, 1)],
    [row(a, "x\ny", 1, 2), row(b, "A", 1, 2)],
  ];
  for (const r of invalid) assert.throws(() => dataset(r));
  assert.throws(() => compare(dataset(records), b, b));
  assert.throws(() => compare(dataset(records), "unknown", b));
});
test("quoted commas, escaped quotes, embedded newlines, BOM and CRLF parse", () => {
  assert.deepEqual(
    parseCsv(
      '\uFEFFMonth,Channel,Events,Total\r\n2026-11,"Paid, ""social""",4,12\r\n2026-10,"First\nsecond",2,7\r\n',
    ).rows,
    [
      [b, 'Paid, "social"', "4", "12"],
      [a, "First\nsecond", "2", "7"],
    ],
  );
});
test("arbitrary column names can be mapped and special names never become object properties", () => {
  const t = parseCsv("X,Y,Z,W\n10,__proto__,5,2026-10\n8,__proto__,6,2026-11");
  const data = fromCsv(
    t,
    { period: 3, segment: 1, events: 2, total: 0 },
    "Signup rate",
    "data.csv",
  );
  near(compare(data, a, b).delta, 0.25);
  assert.equal(guessMapping(t.headers).total, -1);
  assert.throws(
    () =>
      fromCsv(t, { period: 3, segment: 1, events: 0, total: 0 }, "Title", "x"),
    /different column/,
  );
});
test("bad CSVs report errors without accepting partial data", () => {
  for (const t of [
    'A,B,C,D\n1,"bad,2,3',
    "A,B,C,D\n1,2,3",
    "A,B,B,D\n1,2,3,4",
    'A,B,C,D\n1,"x"y,3,4',
    'A,B,C,D\n1,ab"c,3,4',
    "z".repeat(1024 * 1024 + 1),
  ])
    assert.throws(() => parseCsv(t));
  const t = parseCsv(
    "Period,Channel,Events,Total\n2026-10,A,,10\n2026-11,B,1,5",
  );
  assert.throws(
    () => fromCsv(t, guessMapping(t.headers), "x", "x"),
    /whole counts/,
  );
});
test("formatting works across UTC month boundaries and removes signed display zero", () => {
  assert.equal(change(-0.0000000001), "0.00 pp");
  assert.equal(period("2026-01"), "Jan 2026");
  assert.equal(period("2026-01-01"), "Jan 1, 2026");
});

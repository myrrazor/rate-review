// A repeatable CPU benchmark of the data path. DOM rendering and file I/O are excluded.
import { performance } from "node:perf_hooks";
import { compare } from "../src/analysis.ts";
import { fromCsv, parseCsv, guessMapping } from "../src/csv.ts";
const lines = ["Month,Channel,Events,Total"];
for (let month = 0; month < 50; month++) {
  const date = new Date(Date.UTC(2020, month, 1)).toISOString().slice(0, 7);
  for (let group = 0; group < 200; group++) {
    const total = 200 + (((month + 1) * (group + 3)) % 800);
    const events = Math.floor(total * ((1 + ((group + month) % 30)) / 100));
    lines.push([date, "Channel " + group, events, total].join(","));
  }
}
const csv = lines.join("\n");
function load() {
  const table = parseCsv(csv);
  return fromCsv(
    table,
    guessMapping(table.headers),
    "Benchmark rate",
    "synthetic.csv",
  );
}
const data = load();
function measure(fn, n) {
  for (let i = 0; i < 5; i++) fn();
  const samples = [];
  for (let i = 0; i < n; i++) {
    const begin = performance.now();
    fn();
    samples.push(performance.now() - begin);
  }
  samples.sort((a, b) => a - b);
  return {
    p50: samples[Math.ceil(0.5 * n) - 1].toFixed(2),
    p95: samples[Math.ceil(0.95 * n) - 1].toFixed(2),
    runs: n,
  };
}
console.log(
  JSON.stringify(
    {
      node: process.version,
      rows: lines.length - 1,
      segments: 200,
      periods: 50,
      importMilliseconds: measure(load, 40),
      compareMilliseconds: measure(
        () => compare(data, data.periods.at(-2), data.periods.at(-1)),
        300,
      ),
    },
    null,
    2,
  ),
);

import { limits, makeDataset, type Dataset } from "./analysis.ts";
export type Field = "period" | "segment" | "events" | "total";
export const fields: Field[] = ["period", "segment", "events", "total"];
export type Mapping = Record<Field, number>;
export type CsvTable = { headers: string[]; rows: string[][] };
export function parseCsv(input: string): CsvTable {
  if (new TextEncoder().encode(input).length > limits.bytes)
    throw new Error("Choose a CSV of 1 MiB or less.");
  const text = input.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let record: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  function endCell() {
    record.push(cell.trim());
    if (record.length > 64) throw new Error("Use at most 64 columns.");
    cell = "";
    closed = false;
  }
  function endRow() {
    endCell();
    if (record.length > 1 || record[0] !== "") records.push(record);
    if (records.length > limits.rows + 1)
      throw new Error("Use at most 10,000 grouped rows.");
    record = [];
  }
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (char === ",") endCell();
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else if (closed || (char === '"' && cell !== ""))
      throw new Error("Invalid CSV quoting. Use a fresh unformatted export.");
    else if (char === '"') quoted = true;
    else cell += char;
  }
  if (quoted)
    throw new Error("A quoted CSV field is missing its closing quote.");
  if (cell || record.length || closed) endRow();
  const [headers, ...rows] = records;
  if (!headers || headers.length < 4 || !rows.length)
    throw new Error("Include a header, four columns and grouped data.");
  if (
    headers.some((h) => !h || h.length > 120) ||
    new Set(headers).size !== headers.length
  )
    throw new Error("Give each column a distinct name of 1–120 characters.");
  if (rows.some((row) => row.length !== headers.length))
    throw new Error(
      "Each row must have the same number of columns as the header.",
    );
  return { headers, rows };
}
const aliases: Record<Field, string[]> = {
  period: ["period", "month", "date", "week"],
  segment: ["segment", "channel", "source", "category"],
  events: ["events", "conversions", "successes"],
  total: ["opportunities", "sessions", "total", "visits"],
};
export function guessMapping(headers: string[]): Mapping {
  return Object.fromEntries(
    fields.map((key) => [
      key,
      headers.findIndex(
        (h) =>
          aliases[key].includes(h.toLowerCase()) ||
          (key === "period" && /:\s*(?:day|week|month|quarter|year)$/i.test(h)),
      ),
    ]),
  ) as Mapping;
}
function groupedDate(value: string) {
  // An export may write a date breakout as a midnight timestamp. The printed
  // calendar date names the bucket even when its UTC offset changes with DST.
  const midnight =
    /^(\d{4}-\d{2}-\d{2})[T ]00:00:00(?:\.0{1,9})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))?$/.exec(
      value,
    );
  return midnight?.[1] ?? value;
}
export function fromCsv(
  table: CsvTable,
  map: Mapping,
  title: string,
  source: string,
): Dataset {
  if (
    new Set(Object.values(map)).size !== 4 ||
    fields.some(
      (f) =>
        !Number.isInteger(map[f]) ||
        map[f] < 0 ||
        map[f] >= table.headers.length,
    )
  )
    throw new Error("Select a different column for each field.");
  if (
    !title.trim() ||
    title.trim().length > 80 ||
    /[\u0000-\u001f\u007f]/u.test(title)
  )
    throw new Error("Use a metric title of 1–80 characters on one line.");
  if (
    !source.trim() ||
    source.length > 255 ||
    /[\u0000-\u001f\u007f]/u.test(source)
  )
    throw new Error(
      "Rename the CSV to a single-line file name of 1–255 characters.",
    );
  if (
    [map.period, map.segment, map.events, map.total].some((i) =>
      /[\u0000-\u001f\u007f]/u.test(table.headers[i]),
    )
  )
    throw new Error("Use a single line for each mapped column name.");
  const count = (s: string) => (/^\d+(?:\.0+)?$/.test(s) ? Number(s) : NaN);
  const rows = table.rows.map((r) => ({
    period: groupedDate(r[map.period]),
    segment: r[map.segment],
    events: count(r[map.events]),
    total: count(r[map.total]),
  }));
  return makeDataset(rows, {
    title: title.trim(),
    dimension: table.headers[map.segment],
    periodLabel: table.headers[map.period],
    eventsLabel: table.headers[map.events],
    totalLabel: table.headers[map.total],
    source,
    sample: false,
  });
}

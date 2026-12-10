import {
  limits,
  makeDataset,
  type Dataset,
  type Observation,
} from "./analysis.ts";

export const reviewFileLimit = 1024 * 1024;
export const noteLimit = 1000;
const format = "rate-review";
const version = 1;
export type ReviewView = {
  before: string;
  after: string;
  mode: "bridge" | "share";
  selected: string;
  note: string;
};
export type OpenedReview = ReviewView & { data: Dataset; sha256: string };
type Row = [string, string, number, number];
type Payload = ReviewView & {
  title: string;
  dimension: string;
  eventsLabel: string;
  totalLabel: string;
  periodLabel: string;
  source: string;
  sample: boolean;
  rows: Row[];
};

function record(
  value: unknown,
  keys: string[],
  name: string,
): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new Error("The " + name + " must be an object.");
  const actual = Object.keys(value);
  if (
    actual.length !== keys.length ||
    keys.some((k) => !Object.hasOwn(value, k))
  )
    throw new Error("The " + name + " has missing or unsupported fields.");
  return value as Record<string, unknown>;
}

function label(value: unknown, max: number, name: string) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u001f\u007f]/u.test(value)
  )
    throw new Error(
      "Check the " +
        name +
        " in this file. Use a single line of 1–" +
        max +
        " characters.",
    );
  return value;
}

function noteText(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > noteLimit ||
    /[\u0000-\u0008\u000b-\u001f\u007f]/u.test(value)
  )
    throw new Error(
      "A review note can have up to 1,000 characters. Use plain text and line breaks.",
    );
  return value;
}

// A fixed field order and UTF-16 string ordering make the digest independent
// of indentation, object key order and source row order.
function ordered(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function payloadFrom(data: Dataset, view: ReviewView): Payload {
  const { before, after, mode, selected, note } = view;
  const old = data.byPeriod.get(before),
    current = data.byPeriod.get(after);
  if (!old || !current || before >= after)
    throw new Error("Choose two periods in chronological order.");
  if (mode !== "bridge" && mode !== "share")
    throw new Error("This chart view is unsupported.");
  if (!old.has(selected) && !current.has(selected))
    throw new Error("The selected group is missing from these periods.");
  if (
    new Set([
      data.dimension,
      data.periodLabel,
      data.eventsLabel,
      data.totalLabel,
    ]).size !== 4
  )
    throw new Error("A review needs four different source columns.");
  const rows: Row[] = [];
  for (const date of [before, after]) {
    const groups = data.byPeriod.get(date)!;
    for (const name of [...groups.keys()].sort(ordered)) {
      const { events, total } = groups.get(name)!;
      rows.push([date, name, events, total]);
    }
  }
  return {
    title: label(data.title, 80, "metric title"),
    dimension: label(data.dimension, 120, "group column"),
    periodLabel: label(data.periodLabel, 120, "period column"),
    eventsLabel: label(data.eventsLabel, 120, "event column"),
    totalLabel: label(data.totalLabel, 120, "total column"),
    source: label(data.source, 255, "source name"),
    sample: data.sample,
    before,
    after,
    mode,
    selected,
    note: noteText(note),
    rows,
  };
}

async function digest(payload: Payload) {
  if (!globalThis.crypto?.subtle)
    throw new Error(
      "To use review files, open Rate Review on localhost, HTTPS, or from the downloaded offline demo.",
    );
  const bytes = new TextEncoder().encode(
    JSON.stringify({ format, version, review: payload }),
  );
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(result), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export async function saveReviewFile(
  data: Dataset,
  view: ReviewView,
): Promise<string> {
  const review = payloadFrom(data, view);
  return (
    JSON.stringify(
      { format, version, review, sha256: await digest(review) },
      null,
      2,
    ) + "\n"
  );
}

export async function openReviewFile(text: string): Promise<OpenedReview> {
  if (new TextEncoder().encode(text).length > reviewFileLimit)
    throw new Error("Choose a review file of 1 MiB or less.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(
      "This file is incomplete or is not JSON. Ask for a fresh review file.",
    );
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !("format" in parsed) ||
    parsed.format !== format
  )
    throw new Error("Choose a Rate Review file saved with Save review.");
  if (!("version" in parsed) || parsed.version !== version)
    throw new Error(
      "This review file uses an unsupported version. This app reads version 1.",
    );
  const envelope = record(
    parsed,
    ["format", "version", "review", "sha256"],
    "review file",
  );
  const body = record(
    envelope.review,
    [
      "title",
      "dimension",
      "periodLabel",
      "eventsLabel",
      "totalLabel",
      "source",
      "sample",
      "before",
      "after",
      "mode",
      "selected",
      "note",
      "rows",
    ],
    "review",
  );
  const expected = envelope.sha256;
  if (typeof expected !== "string" || !/^[a-f0-9]{64}$/.test(expected))
    throw new Error("The SHA-256 checksum is missing or incomplete.");
  if (typeof body.sample !== "boolean")
    throw new Error("The sample marker must be true or false.");
  if (body.mode !== "bridge" && body.mode !== "share")
    throw new Error("This chart view is unsupported.");
  const view: ReviewView = {
    before: label(body.before, 10, "starting period"),
    after: label(body.after, 10, "ending period"),
    mode: body.mode,
    selected: label(body.selected, 120, "selected group"),
    note: noteText(body.note),
  };
  if (!Array.isArray(body.rows) || body.rows.length > 2 * limits.segments)
    throw new Error("A review holds at most 250 groups per period.");
  const rows: Observation[] = body.rows.map((value, i) => {
    if (!Array.isArray(value) || value.length !== 4)
      throw new Error("Expected four values in review row " + (i + 1) + ".");
    const [period, segment, events, total] = value;
    if (
      (period !== view.before && period !== view.after) ||
      typeof segment !== "string" ||
      typeof events !== "number" ||
      typeof total !== "number"
    )
      throw new Error(
        "Review row " +
          (i + 1) +
          " needs a selected period, group, event count and total.",
      );
    return { period, segment, events, total };
  });
  const data = makeDataset(rows, {
    title: label(body.title, 80, "metric title"),
    dimension: label(body.dimension, 120, "group column"),
    periodLabel: label(body.periodLabel, 120, "period column"),
    eventsLabel: label(body.eventsLabel, 120, "event column"),
    totalLabel: label(body.totalLabel, 120, "total column"),
    source: label(body.source, 255, "source name"),
    sample: body.sample,
  });
  if ((await digest(payloadFrom(data, view))) !== expected)
    throw new Error(
      "The checksum does not match these counts, settings, or notes. Ask for a fresh review file.",
    );
  return { data, ...view, sha256: expected };
}

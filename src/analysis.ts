export type Count = { events: number; total: number };
export type Observation = Count & { period: string; segment: string };
export type Dataset = {
  title: string;
  dimension: string;
  source: string;
  eventsLabel: string;
  totalLabel: string;
  periodLabel: string;
  sample: boolean;
  periods: string[];
  byPeriod: Map<string, Map<string, Count>>;
};

export const limits = {
  bytes: 1024 * 1024,
  rows: 10000,
  periods: 60,
  segments: 250,
};

function validatePeriod(label: string) {
  if (!/^\d{4}-\d{2}(?:-\d{2})?$/.test(label)) return false;
  const day = label.length === 7 ? label + "-01" : label;
  const date = new Date(day + "T00:00:00Z");
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day + "T")
  );
}

function sumCounts(rows: Iterable<Count>): Count {
  let events = 0;
  let total = 0;
  for (const row of rows) {
    events += row.events;
    total += row.total;
    if (!Number.isSafeInteger(total))
      throw new Error("Period totals exceed the safe count limit.");
  }
  return { events, total };
}

export function makeDataset(
  rows: Observation[],
  metadata: Pick<Dataset, "title" | "dimension" | "source" | "sample"> &
    Partial<Pick<Dataset, "eventsLabel" | "totalLabel" | "periodLabel">>,
): Dataset {
  if (rows.length > limits.rows)
    throw new Error("Use at most 10,000 grouped rows.");
  const byPeriod = new Map<string, Map<string, Count>>();
  for (const [i, row] of rows.entries()) {
    const line = "Data row " + (i + 1);
    if (!validatePeriod(row.period))
      throw new Error(line + " needs a period like 2026-11 or 2026-11-01.");
    if (
      !row.segment.trim() ||
      row.segment.length > 120 ||
      /[\u0000-\u001f\u007f]/u.test(row.segment)
    )
      throw new Error(
        line + " needs a single-line segment name of 1–120 characters.",
      );
    if (
      ![row.events, row.total].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      row.events > row.total
    )
      throw new Error(
        line + " needs whole counts with 0 ≤ events ≤ opportunities.",
      );
    const group = byPeriod.get(row.period) ?? new Map<string, Count>();
    if (group.has(row.segment))
      throw new Error(
        line + " repeats a period and segment. Group the counts first.",
      );
    group.set(row.segment, { events: row.events, total: row.total });
    byPeriod.set(row.period, group);
    if (group.size > limits.segments)
      throw new Error("Use at most 250 segments per period.");
    if (byPeriod.size > limits.periods)
      throw new Error("Use at most 60 periods.");
  }
  const periods = [...byPeriod.keys()].sort();
  if (periods.length < 2)
    throw new Error("Include at least two different periods.");
  if (new Set(periods.map((p) => p.length)).size !== 1)
    throw new Error("Use the same date format for all periods.");
  for (const [period, group] of byPeriod) {
    if (sumCounts(group.values()).total === 0)
      throw new Error(period + " has no opportunities.");
  }
  return {
    periodLabel: "Period",
    eventsLabel: "Events",
    totalLabel: "Opportunities",
    ...metadata,
    periods,
    byPeriod,
  };
}

export type Driver = {
  segment: string;
  previous: Count;
  current: Count;
  rate0: number | null;
  rate1: number | null;
  share0: number;
  share1: number;
  mix: number;
  within: number;
  net: number;
};

export function compare(data: Dataset, before: string, after: string) {
  const old = data.byPeriod.get(before);
  const next = data.byPeriod.get(after);
  if (!old || !next || before === after)
    throw new Error("Select two different periods in the dataset.");
  const previous = sumCounts(old.values()),
    current = sumCounts(next.values());
  const drivers: Driver[] = [];
  const zero = { events: 0, total: 0 };
  for (const segment of new Set([...old.keys(), ...next.keys()])) {
    const a = old.get(segment) ?? zero,
      b = next.get(segment) ?? zero;
    const rate0 = a.total ? a.events / a.total : null;
    const rate1 = b.total ? b.events / b.total : null;
    const share0 = a.total / previous.total,
      share1 = b.total / current.total;
    // A missing rate has no observed movement. Carry the one observed rate
    // for this calculation and leave its missing counterpart null in the UI.
    const r0 = rate0 ?? rate1 ?? 0,
      r1 = rate1 ?? rate0 ?? 0;
    const within = ((r1 - r0) * (share1 + share0)) / 2;
    const mix = ((share1 - share0) * (r1 + r0)) / 2;
    drivers.push({
      segment,
      previous: a,
      current: b,
      rate0,
      rate1,
      share0,
      share1,
      within,
      mix,
      net: within + mix,
    });
  }
  drivers.sort(
    (a, b) =>
      Math.abs(b.net) - Math.abs(a.net) ||
      a.segment.localeCompare(b.segment, "en"),
  );
  const rate0 = previous.events / previous.total,
    rate1 = current.events / current.total;
  return {
    before,
    after,
    previous,
    current,
    rate0,
    rate1,
    delta: rate1 - rate0,
    // Reweight current rates using the starting period's shares. If an original
    // group disappears, its current rate is unknown and the estimate is unavailable.
    sameMixRate: drivers.some((d) => d.share0 > 0 && d.rate1 === null)
      ? null
      : drivers.reduce((rate, d) => rate + d.share0 * (d.rate1 ?? 0), 0),
    drivers,
    mix: drivers.reduce((n, d) => n + d.mix, 0),
    within: drivers.reduce((n, d) => n + d.within, 0),
  };
}
export type Review = ReturnType<typeof compare>;

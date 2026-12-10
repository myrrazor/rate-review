import { type Dataset } from "./analysis.ts";
import { parseCsv, fields, fromCsv, type Mapping } from "./csv.ts";

export function checkSourceCounts(review: Dataset, text: string): number {
  const csv = parseCsv(text);
  const labels = {
    period: review.periodLabel,
    segment: review.dimension,
    events: review.eventsLabel,
    total: review.totalLabel,
  };
  const mapping: Mapping = { period: -1, segment: -1, events: -1, total: -1 };
  for (const field of fields) {
    mapping[field] = csv.headers.indexOf(labels[field]);
    if (mapping[field] < 0)
      throw new Error('The CSV is missing the "' + labels[field] + '" column.');
  }
  const original = fromCsv(csv, mapping, review.title, review.source);
  let matched = 0;
  for (const date of review.periods) {
    const expected = review.byPeriod.get(date)!,
      actual = original.byPeriod.get(date);
    if (!actual) throw new Error("The CSV is missing " + date + ".");
    for (const name of new Set([...expected.keys(), ...actual.keys()])) {
      const saved = expected.get(name),
        current = actual.get(name);
      const row = date + " / " + name;
      if (!saved) throw new Error(row + " appears in the CSV only.");
      if (!current) throw new Error(row + " is missing from the CSV.");
      if (saved.events !== current.events || saved.total !== current.total)
        throw new Error(
          row +
            ": review " +
            saved.events +
            "/" +
            saved.total +
            ", CSV " +
            current.events +
            "/" +
            current.total +
            ".",
        );
      matched++;
    }
  }
  return matched;
}

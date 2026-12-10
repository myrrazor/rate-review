import type { Dataset, Review } from "./analysis.ts";
export const count = (n: number) => n.toLocaleString("en-US");
export const pct = (n: number | null, digits = 2) =>
  n === null ? "—" : (100 * n).toFixed(digits) + "%";
export const change = (n: number, digits = 2) => {
  const magnitude = (Math.abs(n) * 100).toFixed(digits);
  return (Number(magnitude) === 0 ? "" : n < 0 ? "−" : "+") + magnitude + " pp";
};
export const period = (s: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    ...(s.length === 10 ? ({ day: "numeric" } as const) : {}),
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date((s.length === 7 ? s + "-01" : s) + "T00:00:00Z"));
export function finding(d: Review, noun = "group") {
  const allComparable = d.drivers.every(
    (s) => s.rate0 !== null && s.rate1 !== null,
  );
  if (
    allComparable &&
    d.delta < -1e-10 &&
    d.drivers.every((s) => s.rate1! > s.rate0!)
  )
    return "The overall rate fell while every " + noun + "'s rate rose.";
  if (
    allComparable &&
    d.delta > 1e-10 &&
    d.drivers.every((s) => s.rate1! < s.rate0!)
  )
    return "The overall rate rose while every " + noun + "'s rate fell.";
  if (Math.abs(d.delta) < 1e-10) return "The overall rate held steady.";
  const dominant =
    Math.abs(d.mix) >= Math.abs(d.within)
      ? "Changes in the mix"
      : "Changes in " + noun + " rates";
  return dominant + " had the bigger effect.";
}
export function largestShareChange(data: Dataset, d: Review) {
  const group = d.drivers.reduce((chosen, next) =>
    Math.abs(next.share1 - next.share0) >
    Math.abs(chosen.share1 - chosen.share0)
      ? next
      : chosen,
  );
  if (Math.abs(group.share1 - group.share0) < 1e-10) return "";
  const total = data.sample ? "visits" : "opportunities";
  return (
    group.segment +
    " went from " +
    pct(group.share0, 1) +
    " to " +
    pct(group.share1, 1) +
    " of all " +
    total +
    "."
  );
}
export function sameMixText(d: Review, noun: string) {
  if (d.sameMixRate === null)
    return (
      "A starting " +
      noun +
      " had no data in the ending period, so we cannot compare rates at the same mix."
    );
  return (
    "With the same " +
    noun +
    " shares as " +
    period(d.before) +
    ", the " +
    period(d.after) +
    " rate would be " +
    pct(d.sameMixRate) +
    "."
  );
}
export function summary(data: Dataset, d: Review) {
  const noun = data.sample ? "channel" : "group";
  return [
    data.title +
      " went from " +
      pct(d.rate0) +
      " in " +
      period(d.before) +
      " to " +
      pct(d.rate1) +
      " in " +
      period(d.after) +
      " (" +
      change(d.delta).replace(" pp", " percentage points") +
      ").",
    finding(d, noun),
    largestShareChange(data, d),
    sameMixText(d, noun),
  ]
    .filter(Boolean)
    .join(" ");
}
export function makeBrief(data: Dataset, d: Review) {
  // A plain-text download preserves arbitrary labels without interpreting markup.
  const lines = [
    data.title,
    period(d.before) + " → " + period(d.after),
    "Source: " + data.source,
    "Counts: " + data.eventsLabel + " / " + data.totalLabel,
    "",
    summary(data, d),
    "",
    "Starting rate: " +
      pct(d.rate0) +
      " (" +
      count(d.previous.events) +
      " / " +
      count(d.previous.total) +
      ")",
    "Ending rate: " +
      pct(d.rate1) +
      " (" +
      count(d.current.events) +
      " / " +
      count(d.current.total) +
      ")",
    "Overall change: " + change(d.delta),
    "Group mix: " + change(d.mix),
    "Group rates: " + change(d.within),
    "",
    "Groups ranked by size of overall effect",
    "",
  ];
  for (const s of d.drivers)
    lines.push(
      s.segment,
      "  Counts: " +
        s.previous.events +
        "/" +
        s.previous.total +
        " → " +
        s.current.events +
        "/" +
        s.current.total,
      "  Rate: " +
        pct(s.rate0) +
        " → " +
        pct(s.rate1) +
        " | share: " +
        pct(s.share0) +
        " → " +
        pct(s.share1),
      "  Mix: " +
        change(s.mix) +
        " | rate: " +
        change(s.within) +
        " | net: " +
        change(s.net),
      "",
    );
  return [
    ...lines,
    "We split the change using the average shares and rates for the two periods (Kitagawa’s method). A group seen in only one period counts toward mix. One percentage point (pp) is the gap between 10% and 11%. Rounded numbers may differ slightly. The same-mix estimate uses the starting shares and ending rates.",
    "",
  ].join("\n");
}

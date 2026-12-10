import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { checkSourceCounts } from "../src/checkSourceCounts.ts";
import { compare } from "../src/analysis.ts";
import { parseCsv, fromCsv, guessMapping } from "../src/csv.ts";
import {
  saveReviewFile,
  openReviewFile,
  reviewFileLimit,
} from "../src/reviewFile.ts";

const path = new URL(
  "../examples/checkout-oct-nov.review.json",
  import.meta.url,
);
const fixture = await readFile(path, "utf8");
const table = parseCsv(
  await readFile(new URL("../examples/checkout.csv", import.meta.url), "utf8"),
);
const sample = {
  ...fromCsv(
    table,
    guessMapping(table.headers),
    "Checkout conversion",
    "checkout.csv",
  ),
  sample: true,
};
const original = JSON.parse(fixture);

test("v1 fixture matches its independent digest and is reproduced from the three-period CSV", async () => {
  const { format, version, review, sha256 } = original;
  assert.equal(
    createHash("sha256")
      .update(JSON.stringify({ format, version, review }))
      .digest("hex"),
    sha256,
  );
  const opened = await openReviewFile(fixture);
  assert.deepEqual(opened.data.periods, ["2026-10", "2026-11"]);
  assert.deepEqual(
    compare(opened.data, opened.before, opened.after),
    compare(sample, opened.before, opened.after),
  );
  assert.equal(await saveReviewFile(sample, opened), fixture);
  assert.equal(await saveReviewFile(opened.data, opened), fixture);
  assert.equal(opened.mode, "share");
  assert.equal(opened.selected, "Paid social");
  assert.deepEqual(
    [opened.data.eventsLabel, opened.data.totalLabel],
    ["Conversions", "Sessions"],
  );
  assert.equal(original.review.rows.length, 8);
  assert.ok(!fixture.includes("2026-09"));
});
test("validation survives JSON reformatting, key sorting and row reordering", async () => {
  const envelope = JSON.parse(fixture);
  envelope.review.rows.reverse();
  envelope.review = Object.fromEntries(
    Object.entries(envelope.review).reverse(),
  );
  const reopened = await openReviewFile("\uFEFF" + JSON.stringify(envelope));
  assert.equal(reopened.sha256, original.sha256);
});
test("changed counts, labels, source, selected group, chart and note invalidate the digest", async () => {
  const edits = [
    (x: any) => {
      x.rows[0][2]--;
    },
    (x: any) => {
      x.eventsLabel = "Refunds";
    },
    (x: any) => {
      x.note += ".";
    },
    (x: any) => {
      x.source = "other.csv";
    },
    (x: any) => {
      x.mode = "bridge";
    },
    (x: any) => {
      x.selected = "Direct";
    },
  ];
  for (const edit of edits) {
    const envelope = JSON.parse(fixture);
    edit(envelope.review);
    await assert.rejects(
      openReviewFile(JSON.stringify(envelope)),
      /checksum does not match/,
    );
  }
});
test("valid checksums cannot override count and schema validation", async () => {
  for (const edit of [
    (x: any) => x.review.rows.push(x.review.rows[0]),
    (x: any) => {
      x.review.rows[0][3] = -1;
    },
    (x: any) => {
      x.review.rows[0][0] = "2026-09";
    },
    (x: any) => {
      x.review.rows[0][2] = Number.MAX_SAFE_INTEGER + 1;
    },
    (x: any) => {
      x.review.rows[0][2] = "2";
    },
    (x: any) => {
      x.review.selected = "nobody";
    },
    (x: any) => {
      x.review.note = "x".repeat(1001);
    },
    (x: any) => {
      x.review.note = "x\u0000";
    },
    (x: any) => {
      x.review.mode = "script";
    },
    (x: any) => {
      x.review.extra = "outside version 1";
    },
    (x: any) => {
      x.review.source = "line\nbreak";
    },
    (x: any) => {
      x.review.rows = Array(501).fill(x.review.rows[0]);
    },
    (x: any) => {
      x.review.after = x.review.before;
    },
    (x: any) => {
      x.review.rows[1][1] = "   ";
    },
  ]) {
    const x = JSON.parse(fixture);
    edit(x);
    x.sha256 = createHash("sha256")
      .update(
        JSON.stringify({
          format: x.format,
          version: x.version,
          review: x.review,
        }),
      )
      .digest("hex");
    await assert.rejects(openReviewFile(JSON.stringify(x)));
  }
  await assert.rejects(
    openReviewFile(JSON.stringify({ ...original, version: 8 })),
    /unsupported version/,
  );
  await assert.rejects(openReviewFile("{}".repeat(600000)), /1 MiB/);
  await assert.rejects(openReviewFile(fixture.slice(0, -50)), /incomplete/);
  await assert.rejects(
    openReviewFile(JSON.stringify({ unrelated: "file" })),
    /Choose a Rate Review file/,
  );
  assert.equal(reviewFileLimit, 1024 * 1024);
});
test("grouped midnight timestamps preserve the displayed date and real column names survive handoff", async () => {
  const input = parseCsv(
    "Date,Source,Completed orders,All sessions\n2026-03-01T00:00:00.000+05:30,Mobile,2,11\n2026-04-01 00:00:00Z,Mobile,3,12",
  );
  const mapping = { period: 0, segment: 1, events: 2, total: 3 };
  const data = fromCsv(input, mapping, "Completion", "export.csv");
  assert.deepEqual(data.periods, ["2026-03-01", "2026-04-01"]);
  const result = await openReviewFile(
    await saveReviewFile(data, {
      before: data.periods[0],
      after: data.periods[1],
      selected: "Mobile",
      mode: "bridge",
      note: "",
    }),
  );
  assert.equal(result.data.eventsLabel, "Completed orders");
  assert.equal(result.data.totalLabel, "All sessions");
  for (const period of [
    "2026-03-01T01:00:00Z",
    "2026-03-01T00:00:00+14:13",
    "2026-03-01T00:00:00.001Z",
    "2026-02-31T00:00:00Z",
  ]) {
    const bad = structuredClone(input);
    bad.rows[0][0] = period;
    assert.throws(
      () => fromCsv(bad, mapping, "Completion", "export.csv"),
      /needs a period/,
    );
  }
});
test("comparison against an independent CSV finds changed and missing counts even with a new valid checksum", async () => {
  const csv = await readFile(
    new URL("../examples/checkout.csv", import.meta.url),
    "utf8",
  );
  const opened = await openReviewFile(fixture);
  assert.equal(checkSourceCounts(opened.data, csv), 8);
  const rearranged = table.rows.map((r) => [r[3], r[2], r[1], r[0]].join(","));
  assert.equal(
    checkSourceCounts(
      opened.data,
      ["Sessions,Conversions,Channel,Period", ...rearranged.reverse()].join(
        "\n",
      ),
    ),
    8,
  );
  assert.throws(
    () =>
      checkSourceCounts(
        opened.data,
        csv.replace("Conversions,Sessions", "Events,Sessions"),
      ),
    /missing the "Conversions" column/,
  );
  assert.throws(
    () =>
      checkSourceCounts(
        opened.data,
        csv.replace("2026-10,Direct,1000,5000\n", ""),
      ),
    /Direct is missing/,
  );
  assert.throws(
    () => checkSourceCounts(opened.data, csv + "2026-10,Email,1,3\n"),
    /Email appears in the CSV only/,
  );
  const changed = fromCsv(
    parseCsv(csv.replace("Direct,1000,5000", "Direct,999,5000")),
    guessMapping(table.headers),
    "Checkout conversion",
    "checkout.csv",
  );
  const alternate = await openReviewFile(await saveReviewFile(changed, opened));
  assert.throws(
    () => checkSourceCounts(alternate.data, csv),
    /2026-10 \/ Direct: review 999\/5000, CSV 1000\/5000/,
  );
});
test("dependency-free verifier returns the recalculated report and a failure exit on damaged files", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "review-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "example.review.json"),
    cli = fileURLToPath(
      new URL("../scripts/verify-review.mjs", import.meta.url),
    );
  await writeFile(file, fixture);
  const verify = () =>
    spawnSync(process.execPath, [cli, file], { encoding: "utf8" });
  const good = verify();
  assert.equal(good.status, 0);
  assert.match(good.stdout, /16.10%/);
  assert.ok(good.stdout.includes(original.sha256));
  await writeFile(
    file,
    fixture.replace("Paid social rose from", "Paid social fell from"),
  );
  const bad = verify();
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /checksum does not match/);
  assert.equal(bad.stdout, "");
});

test("a captured grouped export with midnight timestamps reproduces a review and its source counts", async () => {
  const raw = await readFile(
    new URL("../examples/grouped-midnight.csv", import.meta.url),
    "utf8",
  );
  const t = parseCsv(raw);
  assert.deepEqual(t.headers, ["Month", "Channel", "Conversions", "Sessions"]);
  assert.equal(t.rows.length, 12);
  assert.equal(t.rows[0][0], "2026-09-01 00:00:00");
  const data = fromCsv(
    t,
    guessMapping(t.headers),
    "Checkout conversion",
    "grouped-midnight.csv",
  );
  assert.deepEqual(data.periods, ["2026-09-01", "2026-10-01", "2026-11-01"]);
  const state = {
    before: data.periods[1],
    after: data.periods[2],
    selected: "Paid social",
    mode: "share" as const,
    note: "Review the campaign.",
  };
  const saved = await saveReviewFile(data, state);
  const reopened = await openReviewFile(saved);
  const result = compare(reopened.data, reopened.before, reopened.after);
  assert.equal(result.previous.events, 1460);
  assert.equal(result.previous.total, 10000);
  assert.equal(result.current.events, 1272);
  assert.equal(result.current.total, 12000);
  assert.ok(Math.abs(result.sameMixRate! - 0.161) < 1e-12);
  assert.equal(checkSourceCounts(reopened.data, raw), 8);
  assert.equal(await saveReviewFile(reopened.data, reopened), saved);
});

test("month and category headings map without guessing the meaning of custom count columns", () => {
  const table = parseCsv(
    "Opened: Month,Category,Higher rated,Items\n2025-04-01,Kit,1,1\n2025-04-01,Set,1,1\n2025-05-01,Part,0.0,3",
  );
  const guess = guessMapping(table.headers);
  assert.deepEqual(guess, { period: 0, segment: 1, events: -1, total: -1 });
  const mapping = { ...guess, events: 2, total: 3 };
  const data = fromCsv(table, mapping, "Ratings", "builder.csv");
  assert.deepEqual(data.byPeriod.get("2025-05-01")?.get("Part"), {
    events: 0,
    total: 3,
  });
  for (const fraction of ["0.01", "1.00000000000000000001", "0e0"]) {
    const bad = structuredClone(table);
    bad.rows[2][2] = fraction;
    assert.throws(
      () => fromCsv(bad, mapping, "Ratings", "builder.csv"),
      /whole counts/,
    );
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { parseCsv } from "../src/csv.ts";
test("the example SQLite question returns the twelve sample groups", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(
      "CREATE TABLE checkout_sessions(occurred_at TEXT, channel TEXT, converted INTEGER)",
    );
    const insert = db.prepare("INSERT INTO checkout_sessions VALUES (?, ?, ?)");
    const { rows } = parseCsv(
      readFileSync(
        new URL("../examples/checkout.csv", import.meta.url),
        "utf8",
      ),
    );
    db.exec("BEGIN");
    for (const [period, channel, converted, total] of rows)
      for (let i = 0; i < Number(total); i++)
        insert.run(period + "-01", channel, Number(i < Number(converted)));
    db.exec("COMMIT");
    const query = readFileSync(
      new URL("../examples/grouped-query.sql", import.meta.url),
      "utf8",
    );
    const actual = db
      .prepare(query)
      .all()
      .map((row) => [
        row.Period,
        row.Channel,
        String(row.Conversions),
        String(row.Sessions),
      ]);
    assert.deepEqual(
      actual,
      [...rows].sort(
        (a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]),
      ),
    );
  } finally {
    db.close();
  }
});

import { open } from "node:fs/promises";
import { constants } from "node:fs";
import { openReviewFile, reviewFileLimit } from "../src/reviewFile.ts";
import { compare, limits } from "../src/analysis.ts";
import { makeBrief } from "../src/format.ts";
import { checkSourceCounts } from "../src/checkSourceCounts.ts";

async function readLimited(path, max) {
  const file = await open(
    path,
    constants.O_RDONLY | (constants.O_NONBLOCK ?? 0),
  );
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > max)
      throw new Error("Choose a regular file of 1 MiB or less.");
    // Bound the read even when another process appends after the size check.
    const buffer = Buffer.alloc(max + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(
        buffer,
        length,
        buffer.length - length,
        length,
      );
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length > max) throw new Error("Choose a file of 1 MiB or less.");
    return buffer.toString("utf8", 0, length);
  } finally {
    await file.close();
  }
}
const args = process.argv.slice(2);
if (args.length !== 1 && !(args.length === 3 && args[1] === "--source")) {
  console.error(
    "Usage: node scripts/verify-review.mjs <file.review.json> [--source original.csv]",
  );
  process.exitCode = 2;
} else {
  try {
    const review = await openReviewFile(
      await readLimited(args[0], reviewFileLimit),
    );
    let sourceMessage = "";
    if (args[2]) {
      const rows = checkSourceCounts(
        review.data,
        await readLimited(args[2], limits.bytes),
      );
      sourceMessage = "Source CSV matched: " + rows + " grouped rows\n";
    }
    console.log("SHA-256 verified: " + review.sha256 + "\n" + sourceMessage);
    console.log(
      makeBrief(review.data, compare(review.data, review.before, review.after)),
    );
    if (review.note) console.log("Review note:\n" + review.note);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

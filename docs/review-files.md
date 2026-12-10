# Reopen and check a review

Click **Save review** to download a version 1 review file. It includes the counts for the two visible periods, the names of the columns, the selected group and chart, and your optional note. Anyone with the file can read the counts and note for the two selected periods.

To reopen the file, click **Open file** and select it. Compare the metric, dates, and column names in the preview, then click **Open saved review**. Rate Review calculates the rates and chart from the counts. If a file fails a check, the current review stays on screen.

## Compare with the original data

Click the opened file name to see its checksum and the **Check the counts against a source CSV** control. Choose a copy of the export you trust. Rate Review finds the columns by name and compares each group's two counts in each saved period. Extra periods, unused columns, and differences in row and column order do not affect the result. The checker identifies the first missing group, extra group, or differing count. No file leaves the browser.

[Example review](../examples/checkout-oct-nov.review.json) · [Matching source CSV](../examples/checkout.csv) · [Screenshot of the checked file](screenshots/reopened-review.png)

## Verify at the command line

With Node.js 24 or later, run the command from this repository. It uses Node built-ins and the same input checks and math as the browser.

```sh
node scripts/verify-review.mjs examples/checkout-oct-nov.review.json --source examples/checkout.csv
```

The command prints the digest, the number of matching source rows, and the report. It exits with code 0 on success, 1 for a file or data error, and 2 for incorrect arguments. Omit `--source` to check the saved review on its own.

## Version 1 format

The JSON object contains `format` (the string `rate-review`), `version` (the number 1), `review`, and `sha256`. The review stores one row per period and group with four values, in this order.

```json
["2026-10", "Direct", 1000, 5000]
```

The first count is the number of completed events, and the second is the number of opportunities. A file can include 250 groups per period and a 1,000-character note. The reader rejects files over 1 MiB, unknown versions, extra fields, dates outside the saved pair, invalid counts, and a selected group missing from both periods.

The SHA-256 digest covers the format, version, title, column names, source name, sample marker, periods, selected group, chart, note, and rows. The writer uses a fixed object field order and sorts rows by date and group name in UTF-16 code-unit order. It hashes the UTF-8 encoding of the compact JSON before adding the digest. Reformatting the JSON or reordering the rows preserves the digest. The fixture and round-trip tests record the version 1 result. [Writer and reader](../src/reviewFile.ts) · [Format tests](../test/reviewFile.test.ts)

The checksum catches accidental changes. A person editing the file can compute a new checksum. A separate CSV comparison verifies the counts against the source you choose. Neither check identifies the author or confirms that the reviewer selected the right business metric. Browsers need Web Crypto to read and write review files. The local server, HTTPS, and modern browsers opening the downloaded demo support it.

# How the chart adds up

The overall rate is the number of events divided by all opportunities. In the checkout sample, those counts are checkouts and visits. For each group, call its share of all visits **w** and its own checkout rate **r**. The overall rate is the sum of **w × r** across groups.

For a starting period (0) and an ending period (1), the chart splits the change into two parts.

```text
mix effect  = (w1 − w0) × (r0 + r1) / 2
rate effect = (r1 − r0) × (w0 + w1) / 2
```

Adding both gives **w1 × r1 − w0 × r0**. In the sample, the mix effect (−5.35 points) and rate effect (+1.35 points) add up to the four-point drop. The calculation uses full precision and rounds for display. [Kitagawa's paper](https://doi.org/10.1080/01621459.1955.10501299)

The estimate next to the chart answers a separate question. It multiplies each ending rate by its starting share, then adds those products. October's shares and November's rates give **16.10%**. The two chart effects use both periods' average shares and rates. The fixed-mix estimate uses October's shares only.

A group that had visits in only one period contributes entirely to the chart's mix effect. Its rate in the other period is unknown. If a starting group had no visits in the ending period, the app withholds the fixed-mix estimate. The app cannot check for incomplete periods, overlapping groups, or changes in how an event was counted.

## Input and storage

The importer requires one row for each period and group, two or more periods, and nonnegative whole counts. Events cannot exceed opportunities. A period must have at least one opportunity. The limits are 1 MiB, 10,000 rows, 64 columns, 60 periods, and 250 groups per period.

For a midnight timestamp such as `2026-11-01T00:00:00.000-04:00`, the importer keeps `2026-11-01`. It rejects other times of day.

The React app keeps the data in memory until the tab closes or reloads. **Save review** writes a file with the selected pair of periods. It copies a summary only when the user clicks **Copy summary**. If clipboard access fails, it selects the summary text for manual copying. The local server serves its own static files on loopback. The offline demo checks the script's hash with a content security policy.

## Captured grouped export

The captured CSV contains 12 grouped rows. Each month appears as a timestamp such as `2026-09-01 00:00:00`. The fixture test imports those bytes, saves and reopens the October–November review, and checks all eight saved groups against the same export. A second export grouped sample items by month and category. Its header was `Opened: Month`, its date was `2025-04-01`, and a zero count was written as `0.0`. The importer recognizes the month heading and accepts decimal strings whose fractional digits are all zero. It lets you pick custom count columns. Column names and number formatting can differ between exports. [Captured CSV](../examples/grouped-midnight.csv) · [Query](../examples/grouped-midnight.sql)

## Implementation and checks

A reducer stores the chosen periods, chart view, and group. The comparison uses a map per period. It visits each group once and sorts by size of effect. For s groups in the two periods, comparison takes O(s log s) time and O(s) space. Selecting a group reuses the current comparison.

Unit tests include 500 seeded examples that check the total and reverse the comparison. Other tests cover quoting, repeated groups, impossible dates, count limits, and groups present in only one period. The browser tests cover import, copy, report download, keyboard focus, mobile layout, and the standalone HTML with networking off.

With Node.js 24.22.3 in this workspace, 40 warm imports of a 10,000-row file took 19.20 ms at the median and 56.29 ms at the 95th percentile. Comparing two 200-group periods took 0.05 ms and 0.08 ms across 300 warm runs. The benchmark excludes file reading and browser rendering.

# Rate Review

See why a conversion rate changed. In the sample, every channel improved, but checkout conversion fell from 14.60% to 10.60%. More visits came from paid social, which had fewer checkouts per visit.

Unzip the project. In Finder on Mac or File Explorer on Windows, open the `demo` folder and double-click [index.html](demo/index.html). It runs offline.

## Save a review and check the counts

1. Click **Group shares**, then **Paid social**. Its share of visits rose from 15% to 50%.
2. Click **Save review**, then **Download review file**. The file is named `rate-review-2026-10-to-2026-11.review.json`. Look in Downloads or the folder you chose in your browser.
3. Click **Open file**, choose the downloaded file, then click **Open saved review**.
4. Click the **Opened** filename. Under **Check the counts against a source CSV**, choose [examples/checkout.csv](examples/checkout.csv). The result reads **All 8 grouped rows match checkout.csv.**

![Checkout conversion by channel, with October and November counts](docs/screenshots/rate-review.png)

CSV limits are 1 MiB, 10,000 rows, and 250 groups per period. Your CSV stays on your computer. Anyone you give a saved review to can read its two periods of counts and your note.

[Bring your own data or run from source](docs/start.md) · [How the math works](docs/method.md) · [Check a review from the command line](docs/review-files.md) · [Why this project](docs/product.md)

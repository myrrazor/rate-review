# Open the demo or import your own data

## Open the demo

The [offline demo](../demo/index.html) includes the sample data and fonts. If you are viewing the HTML on GitHub, click **Download raw file** and open the downloaded file in your browser.

If your browser blocks local HTML files, run this command from the project folder and open [Rate Review on localhost](http://127.0.0.1:4312).

```sh
python3 -m http.server 4312 --bind 127.0.0.1 --directory demo
```

## Import a grouped CSV

1. Group rows by period and one category, such as channel. Count checkouts and visits. Each visit must belong to one channel.
2. Export an unformatted CSV. Include complete periods in `YYYY-MM`, `YYYY-MM-DD`, or midnight timestamp format.
3. In Rate Review, click **Open file** and choose your CSV. Match the four columns to the period, group, event count, and total count. Click **Review data**.
4. Choose two periods and click a row to inspect its counts. **Copy summary** copies a short explanation. **Download report** saves the numbers as text.

The captured sample is an unformatted CSV with midnight timestamps. You can open that file or use the SQL to reproduce the same rows. [Captured CSV](../examples/grouped-midnight.csv) · [SQL for the same rows](../examples/grouped-midnight.sql) · [Example SQLite question](../examples/grouped-query.sql)

## Run from source

Install Node.js 24 or later. From the project folder, run the following commands and open [the app](http://127.0.0.1:4312).

```sh
npm ci
npm start
```

Run `npm run build:offline` to rebuild the standalone HTML. Browser tests use Chromium. Set `CHROMIUM_PATH` to its location or run `npx playwright-core install chromium`.

```sh
npm run typecheck
npm test
npm run test:e2e
```

Use `npm run screenshots` to capture the demo or `npm run benchmark` to time a 10,000-row import. [Source](../src/App.tsx) · [Group shares screenshot](screenshots/audience-share.png) · [Saved review screenshot](screenshots/reopened-review.png)

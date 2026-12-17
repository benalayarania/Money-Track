# Vault — Expense Tracker

A single-page expense and income tracker that runs entirely in the browser. Add transactions, see your totals and a category breakdown chart, and switch between light and dark themes. Data stays on your device.

## Features

- Three screens in a soft purple, mobile-app style: **Home** (month spend, balance, recent transactions), **Select category** (category tiles, income/expense toggle, validated form) and **Analytics** (six-month income vs expense chart, this month's totals, spending by category)
- Delete transactions; "time ago" labels
- Light and dark theme (follows the system setting on first visit)
- Persistence via `localStorage` (no server, no account); data from earlier versions is kept
- Respects `prefers-reduced-motion`; unit tests for the calculations

## Technologies

HTML5, CSS3, vanilla JavaScript, no build step. Tests use Node's built-in runner (`npm test`).

## Getting started

No installation is required.

```bash
git clone https://github.com/benalayarania/Money-Track.git
cd Money-Track
```

Open `index.html` in a browser, or serve it locally:

```bash
python -m http.server 8080
```

then visit `http://localhost:8080`.

## Project structure

```
.
├── index.html
├── css/style.css
├── js/logic.js    # totals, monthly series, category breakdown, time-ago
├── js/app.js      # UI
├── tests/logic.test.js
└── package.json
```

## Data and privacy

Transactions and theme are stored in `localStorage` under the keys `vault_transactions` and `vault_theme`. Clearing site data removes them. Nothing is sent to a server.

## Known limitations / future improvements

- No export/import of data and no editing of existing transactions
- The UI itself has no automated tests (the calculation logic does)

## License

Released under the [MIT License](LICENSE).

## Author

Rania Ben Alaya — [@benalayarania](https://github.com/benalayarania)

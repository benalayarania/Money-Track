# Vault — Expense Tracker

A single-page expense and income tracker that runs entirely in the browser. Add transactions, see your totals and a category breakdown chart, and switch between light and dark themes. Data stays on your device.

## Features

- Add income and expense transactions with an amount and a category
- Categories depend on the transaction type (income vs. expense)
- Running totals for income, expenses and balance
- Donut chart of spending by category
- Transaction list with "time ago" labels and delete
- Light / dark theme toggle
- Persistence via the browser's `localStorage` (no server, no account)

## Technologies

- HTML5, CSS3, vanilla JavaScript (no framework, no build step)
- Google Fonts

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
├── index.html   # Markup, styles and application logic
└── README.md
```

## Data and privacy

Transactions and theme are stored in `localStorage` under the keys `vault_transactions` and `vault_theme`. Clearing site data removes them. Nothing is sent to a server.

## Known limitations / future improvements

- Everything lives in one HTML file; splitting into HTML, CSS and JS files would improve maintainability
- No export/import of data and no editing of existing transactions
- No automated tests yet

## Author

Rania Ben Alaya — [@benalayarania](https://github.com/benalayarania)

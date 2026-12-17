# Vault: income, expenses and budgets

A personal finance tracker that runs entirely in your browser. No account, no server, no bank connection.

**Live demo: https://benalayarania.github.io/Money-Track/** (choose "Explore with example data" to see it filled in)

![Overview with balance, six-month chart and budgets](docs/overview.png)

## Features

- **Overview**: balance, this month compared with the same day last month, six-month chart, budgets, top spending
- **Transactions**: add, edit, delete and undo; search by text, note, category or amount; filter by type, category and month
- **Statistics** by month or year, with the share of each category and the change since the period before
- **Monthly budgets** that warn at 80% and show when you go over
- **Your own categories**, with icons. Deleting one moves its transactions to "Other"
- **Export and import**: full backup (JSON) and spreadsheet (CSV)
- **Light and dark themes**, six currencies (display only, no conversion)
- **Responsive and accessible**: keyboard use, screen reader labels, chart figures available as a table

| Year statistics | Dark theme | Phone |
|---|---|---|
| ![Statistics for a year](docs/statistics.png) | ![Dark theme](docs/dark.png) | ![Phone layout](docs/phone.png) |

The pictures show invented example data.

## Technologies

React 19, TypeScript, Vite, plain CSS with custom properties, Vitest and Testing Library. The charts are written without a chart library.

## Getting started

Node.js 20.19 or newer.

```bash
git clone https://github.com/benalayarania/Money-Track.git
cd Money-Track
npm install
npm run dev      # development server
npm test         # tests
npm run build    # production files in dist/
```

## Project structure

```
src/
├── domain/      rules without any interface code
│   ├── model.ts     types, amounts, dates, statistics, budgets, filters
│   ├── files.ts     storage, import, export, version 1 conversion
│   └── sample.ts    example data
├── store/       application state, undo, theme
├── pages/       one file per screen
├── ui/kit.tsx   dialog, fields, messages, chart
└── lib/         address handling and forms
tests/           rules and user journeys
```

## Design decisions

- **Amounts are whole cents**, never decimals, so 0.10 + 0.20 is exactly 0.30.
- **Both `1,234.56` and `1.234,56` are understood**; ambiguous amounts are refused, not guessed.
- **Stored and imported data is checked row by row.** Damaged entries are skipped and counted.
- **CSV cells that start like a formula are neutralised**, so opening an export cannot run anything.
- **Two open tabs stay in step** and do not overwrite each other.

## Tests

`npm test` runs 59 tests: amounts, periods, budgets, filters, import and export, conversion of version 1 data, and complete journeys through the interface. GitHub runs them on every push.

## Privacy and limitations

- Data lives in this browser's `localStorage`. Nothing is sent anywhere, and there is no synchronisation between devices.
- Clearing the browser's data erases everything, so export a backup from time to time.
- Data is not encrypted: anyone who can use your browser profile can read it.
- Vault is a tracker, not financial advice.

## Future improvements

- Recurring transactions
- Optional encrypted backup
- Installable, offline version

The original version is kept in the [`original-version`](https://github.com/benalayarania/Money-Track/tree/original-version) branch. Its saved transactions are converted automatically.

## License and author

[MIT License](LICENSE). Rania Ben Alaya, [@benalayarania](https://github.com/benalayarania)

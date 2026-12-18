# 📊 ChartForge — Paste Data, Get a Beautiful Chart

Paste CSV, JSON or plain numbers and instantly get a publication-ready chart — no spreadsheet, no sign-up, no upload. Everything runs in your browser.

**Live demo:** https://chartforge-dilawars-projects-825d5766.vercel.app/

## Features

- **Smart data parsing** — CSV, TSV, semicolon CSV, JSON (array of objects, pairs, or a map), and plain `Label: 42` lines. Quoted CSV cells, currency symbols, commas in numbers and `%` are handled; the header row is auto-skipped and bad lines are reported, not silently dropped.
- **Upload** a `.csv`, `.tsv`, `.json` or `.txt` file, or start from 4 built-in samples.
- **5 chart types** — bar, line, area, pie and donut, rendered as crisp hand-built SVG (zero chart libraries).
- **4 colour palettes**, sorting (original / high→low / low→high), duplicate-label aggregation (sum), value labels, and a dark chart background for slides.
- **Instant stats** — total, average, median, highest, lowest, range, data-point count and first→last growth %, plus a data table with share % and mini bars.
- **Export** — download the chart as PNG (2× resolution) or SVG, or copy a plain-text summary.
- **Private by design** — 100% client-side; your data is only remembered in your own browser's localStorage.

## Tech stack

- Next.js 14 (App Router) + React 18
- TypeScript
- Tailwind CSS
- No backend, no API keys, no chart library — parsing, stats and SVG rendering are hand-written in `lib/chart.ts` and `app/page.tsx`.

## Run locally

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Example input

```csv
Month,Revenue
Jan,12400
Feb,15800
Mar,14200
Apr,18900
```

Built by [Dilawar Ayaz](https://github.com/dilawarayaz) as part of a daily #BuildInPublic portfolio series.

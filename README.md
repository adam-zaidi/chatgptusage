# Your ChatGPT Stats

A fully client-side website that analyzes your ChatGPT data export and shows a scrollable dashboard of usage statistics — styled after the ChatGPT interface itself.

**Privacy: your data never leaves your device.** There is no backend, no database, no analytics, and no cookies. All unzipping, parsing, and computation happens in your browser (in a Web Worker). Close the tab and everything is gone.

## Usage

```bash
npm install
npm run dev
```

Then open the printed URL, and drop in your ChatGPT export:

- The **ZIP** you get from ChatGPT (Settings → Data controls → Export data) works as-is — attachments inside are skipped, only conversation JSON is read.
- Or the `conversations.json` / `conversations-000.json`… files from inside the ZIP.

## What you get

- Summary: conversations, messages, words written by you vs ChatGPT, active days
- Your very first message (and ChatGPT's first reply), rendered as a chat
- Usage over time with zoom in/out (scroll wheel or drag the slider)
- Time-of-day histogram and day-of-week × hour heatmap
- Conversation length distribution, longest conversation
- Keyword search across everything you've asked, with a trend sparkline
- Model usage over time (your personal GPT-4 → GPT-4o → o3… timeline)
- Message length trend, streaks, busiest day, night-owl score, politeness counter, question ratio, favorite words
- Downloadable share card (PNG, rendered locally on a canvas)

## Build for deployment

```bash
npm run build
```

Outputs a static site in `dist/` — host it anywhere (GitHub Pages, Netlify, …). It stays 100% local for every visitor because there is no server-side code at all.

## Stack

Vite + React + TypeScript, [ECharts](https://echarts.apache.org/) for charts, [fflate](https://github.com/101arrowz/fflate) for in-browser streaming unzip.

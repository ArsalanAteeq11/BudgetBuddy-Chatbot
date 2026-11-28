# BudgetBuddy 💰 — Your Friendly Personal Budget Assistant

BudgetBuddy is an AI-powered personal budgeting chatbot. It explains budgeting and saving in simple language, does exact calculations, and uses PKR examples. The AI is **Google Gemini** (free tier), called securely from a server-side API route.

> BudgetBuddy is an educational tool, not a professional financial advisor. It does not give investment advice.

## Features

- **Gemini-powered chat** with a dedicated BudgetBuddy system instruction and a structured knowledge base (budgeting basics, income, expenses, saving, methods, goals, calculations, Pakistan/PKR).
- **Accurate maths**: Gemini is given calculation *tools* (function calling). Totals, percentages, 50/30/20 splits and "months to reach a goal" are computed by server code, not guessed by the model.
- **Context-aware**: the last 20 messages are sent each turn, so follow-up questions work.
- Typing indicator, Markdown-formatted answers (headings, lists, tables), copy button, auto-scroll, suggested questions, Enter-to-send, empty-message validation, retry on error.
- **New chat / Clear conversation / chat history** (saved in your browser).
- Friendly handling of rate limits (429), bad key, busy service, network errors, unrelated questions.
- Premium responsive UI (desktop sidebar, mobile drawer), no accounts needed.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| AI | Google Gemini via official `@google/genai` SDK, model `gemini-3.5-flash-lite` (free tier; override with `GEMINI_MODEL`) |
| Markdown | react-markdown + remark-gfm |
| Icons | lucide-react |
| Tests | Vitest (calculation logic) |
| Hosting | Vercel (free Hobby plan) |

## Project structure

```
app/
  api/chat/route.ts    Secure server route: validation, rate limit, calls Gemini
  layout.tsx, page.tsx App shell + navigation
  globals.css          Theme and styles
components/            Header, Chat, MessageBubble
lib/
  knowledge.ts         Knowledge base + system instruction (BudgetBuddy's personality/rules)
  gemini.ts            Gemini client, tool-calling loop, error mapping (server only)
  tools.ts             Calculation tools exposed to Gemini
  calculator.ts        Safe arithmetic parser (no eval)
  budget.ts            Calculation helpers used by the Gemini tools
  useLocalStorage.ts   Persistent state hook
tests/budget.test.ts   Unit tests
.env.example           Environment variable template
```

## Run locally

Requirements: Node.js 20+ (tested on 24) and a free Gemini API key.

1. **Get a key**: open <https://aistudio.google.com/apikey>, sign in with a Google account, click *Create API key*.
2. **Install**: `npm install`
3. **Add the key**: `cp .env.example .env.local`, then edit `.env.local`:
   ```
   GEMINI_API_KEY=paste_your_key_here
   ```
   `.env.local` is git-ignored. Never commit it, never paste the key into source files.
4. **Start**: `npm run dev` → open <http://localhost:3000>.

Other commands: `npm test` (unit tests), `npm run typecheck`, `npm run build && npm start` (production mode).

## Environment variables

| Name | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Your Google AI Studio key. Server-side only (no `NEXT_PUBLIC_` prefix, so it is never sent to the browser). |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash-lite`. Change it if Google retires/renames the model. |

## Deploy for free on Vercel

**Why Vercel:** it is made by the Next.js team, so API routes work with no extra config; the free Hobby plan is enough for a university demo; you get a public `https://….vercel.app` URL and automatic redeploys from GitHub. (Free-plan terms are for non-commercial use — fine for coursework.)

1. **Put the code on GitHub**
   ```bash
   git init
   git add .
   git status        # confirm .env.local is NOT listed
   git commit -m "BudgetBuddy"
   git branch -M main
   ```
   Create an empty repository on <https://github.com/new> (no README), then:
   ```bash
   git remote add origin https://github.com/<your-username>/budgetbuddy.git
   git push -u origin main
   ```
2. **Create a Vercel account**: <https://vercel.com/signup> → *Continue with GitHub* (choose the free Hobby plan).
3. **Import the project**: *Add New… → Project* → pick the `budgetbuddy` repo → *Import*. Framework is auto-detected as Next.js; keep the default build settings.
4. **Add the key securely**: before clicking Deploy, open *Environment Variables* and add `GEMINI_API_KEY` = your key (leave it for Production, Preview and Development). Optionally add `GEMINI_MODEL`.
5. **Deploy**: click *Deploy*. After ~1 minute Vercel shows your public URL (e.g. `https://budgetbuddy-xxxx.vercel.app`). It is also under the project's *Domains* section.
6. **Test the deployed app**: open the URL, click a suggested question and confirm a real answer; try a follow-up; refresh to confirm chat history is kept; ask an unrelated question (e.g. "Who won the football match?") and confirm it politely declines. If chat says the API key is missing, you added the variable after deploying — see below.
7. **Update later**: change code → `git add . && git commit -m "…" && git push`. Vercel redeploys automatically. If you change an environment variable, go to *Deployments → ⋯ → Redeploy* for it to take effect.

Share the URL with your teacher. Note: the free Gemini quota is shared by everyone who uses your key.

## Free-tier notes (checked 28 Nov 2026)

- Google's pricing page lists `gemini-3.5-flash-lite` (Stable) as **free of charge** on the Free Tier. `gemini-2.5-flash` is deprecated and now redirects to it.
- Free-tier limits (requests per minute/day) are per Google Cloud project and are shown in AI Studio → *Rate limits*; they may change. When exceeded, BudgetBuddy shows a friendly "please wait" message.
- On the free tier Google may use prompts to improve its products (see Google's Gemini API terms). That's why the app tells users not to enter card, bank or password details.
- The app also has a small per-IP limiter (12 messages/minute) to protect your quota. It is in-memory, so on serverless hosting it is best-effort.

## Common errors and fixes

| Message / symptom | Fix |
|---|---|
| "The server is missing its Gemini API key" | Add `GEMINI_API_KEY` to `.env.local` (restart `npm run dev`) or to Vercel's Environment Variables and redeploy. |
| "The AI service rejected the API key" | Key is wrong, revoked or has stray spaces/quotes. Create a new one in AI Studio. |
| "…free Gemini quota has been reached" (429) | Wait a minute (or until tomorrow for the daily limit). |
| "The configured Gemini model is not available" | Set `GEMINI_MODEL` to a current free-tier model listed at <https://ai.google.dev/gemini-api/docs/models>. |
| "temporarily busy" (503) | Google is overloaded; retry in a few seconds. |
| Chat history empty | Browser storage was cleared or you're in a private window. |
| Build fails on fonts | The build downloads the Inter font from Google Fonts; make sure you're online. |

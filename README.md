# Laptop Picker

A laptop picker for first-time buyers in India. You answer two questions (budget and what you'll use it for), and it ranks 39 laptops and explains each one in plain language.

**Submission file:** [`laptop-picker.html`](laptop-picker.html). This one file contains all the JS, CSS and data, and it opens straight from disk with no server.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check → vite build → writes laptop-picker.html
```

Stack: React 19, TypeScript, Vite, and `vite-plugin-singlefile`. The build puts everything into one HTML file, which meets the "one HTML file" rule while still letting me work in a normal component setup.

## How the user stories map to the product

| Story | What I built |
|---|---|
| **1. First-time buyer: "find one I can afford and feel okay choosing"** | Budget is the first question, and it's a hard limit, so nothing over budget gets mixed in. The **Top pick for you** badge, a fit label (Great / Good / Okay) and a **Watch out** list (no Windows, ChromeOS, heavy, few reviews, odd listing) cover the "feel okay" part. Feeling confident comes from knowing the downsides too. |
| **2. "Understand why one laptop is better *for me*"** | Every card has **Why it fits you** reasons taken from the same scores that set the rank. **Compare** puts two laptops side by side. It shows *What matters for you* first, sorted by the buyer's use case, and gives a one-line verdict ("For coding, X is the better pick: more memory, faster chip. Y still wins on battery."). |
| **3. "On my phone, without reading a spec sheet"** | Built for phones first. Large tap targets (44 px or more), a compare tray fixed at the bottom, and the comparison opens full screen. Specs become sentences ("8 GB memory, fine for everyday use, slows with many apps open"). The raw spec table is still there, hidden behind **Full specs**. |

## Key decisions

### 1. Clean the data once, at the edge ([`src/data/normalize.ts`](src/data/normalize.ts))
The export is messy on purpose. All fixes happen in one place, the UI only ever sees one clean `Laptop` type, and every fix is logged and shown to the user under **About this data**.

| Problem in `products.json` | Fix |
|---|---|
| Price as `"₹54,990"`, `"Rs 64,990"`, or `0` | Parsed to a number. A ₹0 price is treated as **missing** and that laptop is hidden, because I can't say whether it fits the budget. |
| `ram_gb` / `storage_gb` / `weight_kg` nested under `specs` | Flattened |
| Weight in grams (`1850`) | Anything above 20 "kg" is read as grams and converted to kg |
| Screen as `"15.6 inch"`, `"39.6 cm"` | Converted to inches (cm ÷ 2.54) |
| `in_stock`: `yes / Yes / in_stock / no / unknown / null` | Reduced to `yes \| no \| unknown` |
| Warranty `"1 year"`, release `"2023-08"`, `"Mac OS"`, `"i5 12th gen"` | Made consistent |

**Listings that contradict themselves are flagged, not deleted.** Examples: a Lenovo ThinkPad with an Apple M1 and macOS, a Dell running macOS, a Celeron or MediaTek chip paired with an RTX 3050, and a MacBook Air M2 at ₹29,990. Each one gets a red warning and a lower score. Hiding them silently would also hide information the buyer should see, and they could still find the listing on the seller's site.

### 2. Ranking that explains itself ([`src/lib/scoring.ts`](src/lib/scoring.ts))
- Each laptop gets a **0–1 score on 9 dimensions**: speed, multitasking, storage, graphics, battery, weight, screen, buyer rating and price. These scores don't depend on the buyer.
- The **use case sets the weights** (gaming: graphics 45%; travel: weight and battery 30% each; and so on). Fit = the weighted sum, shown on a 0–100 scale.
- **Every score comes with a sentence.** The "why" text is generated from the same numbers that set the rank, so the explanation can never drift away from the ranking.
- **Ratings with few reviews are adjusted** using a Bayesian average (prior 4.2, weight 100). The Infinix rated 5★ from 2 reviews no longer beats laptops rated 4.2★ from 5,100.
- **Price works two ways:** budget is a hard filter, and inside the budget, a cheaper laptop scores a little higher on value.
- **Software warnings:** "No OS" (Windows costs extra) and ChromeOS (can't run most Windows apps) are things first-time buyers miss, so they're always listed. There's also an **"I need Windows apps"** option that hides these laptops.

### 3. Small touches that build trust
- **"Worth spending ₹X more?"**: if a laptop up to 15% over budget scores clearly higher for this buyer (5+ points), it's offered separately. It never appears in the main list.
- **Top pick** only goes to a laptop that is in stock and has no warning on its listing, so we never tell a first-time buyer to pick something risky.
- **Out of stock** laptops stay visible, greyed out, but they never rank above something you can actually buy. "Stock unconfirmed" is labelled.
- **Empty state:** if nothing fits the budget, it shows the cheapest price and offers a one-tap "Raise budget" button.
- **Buyer quotes** are tagged as positive or negative by keyword, so "Trackpad is awful" shows up as a warning, not as praise.

## Trade-offs and what I'd do next
- **Score weights and CPU tiers are my own judgement** and haven't been tested with real buyers. Next step: check them with a few real buyers, or tune them against return and review data.
- **I treated `price` as the selling price** and show `discount_pct` only as a label. The export doesn't say whether the price is before or after the discount, so I'd confirm that with the data owner.
- Keyword-based review tagging is rough. With real review text I'd group reviews into themes like "battery", "build" and "display".
- Not done yet: saving filters in the URL so a result can be shared ("my budget, my use case"), tests for `normalize`/`scoring`, and comparing more than two laptops.

## Project structure

```
src/
  data/products.json      raw export (unchanged)
  data/normalize.ts       cleaning, quality flags, cleaning log
  lib/scoring.ts          per-dimension scores + sentences, use-case weights, compare verdict
  components/
    Preferences.tsx       budget slider + quick picks, use-case cards, Windows option
    LaptopCard.tsx        fit, reasons, watch-outs, buyer quote, full specs
    Compare.tsx           bottom tray + side-by-side sheet (native <dialog>)
    DataNotes.tsx         "About this data" transparency panel
  App.tsx                 filtering, ranking, stretch pick, compare state
```

## Recording outline (~5 min)
1. **(0:30) The problem.** Three users: on a budget, wants to know "why", on a phone. The data is messy.
2. **(1:00) Data first.** Open *About this data*: what was cleaned, what was hidden, and the contradictory listings that are flagged rather than deleted.
3. **(1:30) Main flow.** Set ₹50k with Studies, then switch to Gaming and watch the ranking and reasons change. Point out the watch-outs (No OS, ChromeOS) and the reliability of ratings with few reviews.
4. **(1:00) Compare on a phone-sized screen.** Pick two laptops, open the comparison: the verdict, then *what matters for you* first.
5. **(0:30) Extras.** "Worth spending more?", the Windows option, the empty state.
6. **(0:30) Trade-offs and next steps.** Untested weights, unclear price/discount, a single-file build from a normal React codebase.

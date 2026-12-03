# Hundred Play Redux

[![Hundred Play Redux, with the illustrated king and queen of diamonds and ace of clubs](docs/images/hero.jpg)](https://hundred-play-redux.jimerb.chatgpt.site/)

**[Play on GitHub Pages](https://jimerb.github.io/Hundred-Play-Redux/)** · [Play online on ChatGPT Sites](https://hundred-play-redux.jimerb.chatgpt.site/) · [Download the offline game](https://github.com/jimerb/Hundred-Play-Redux/raw/refs/heads/main/Hundred-Play-Redux-Standalone.html)

One pair of queens, a hundred different draws. Hundred Play Redux is a browser game inspired by the multi-hand video poker cabinet. You choose what to hold once, then watch each hand draw independently. The walnut cabinet, illustrated deck and synthesized card sounds are original to this edition. Play on desktop, tablet or phone with virtual credits only.

## How to play

1. **Deal.** Start with 10,000 credits. Pick a game, 1–100 hands from the selector, and 1–5 credits per hand. Deal deducts the total bet once.
2. **Hold.** Tap any of the five large cards you want to keep, or use keys **1–5**. You can keep all five or draw five fresh cards. **Tip** compares your selection with the hold that pays the most on average.
3. **Draw.** Every hand keeps your held cards in the same positions. Each draws its replacements from a separate copy of the remaining deck. The five large cards show the result of hand 1.
4. **Read the board.** The pay table counts hits and credits won in each category. Select a row to highlight its hands, or tap a hand to inspect all five cards. **Space** deals, draws, or speeds up the win count. Four of a kind and higher still get a moment in the spotlight.

![A completed 100-hand round with the five large cards, the highlighted four-of-a-kind and the live pay table](docs/images/cabinet.jpg)

## Pick a game

| Game | What changes |
| --- | --- |
| Jacks or Better · 8/5 | A pair of jacks or higher pays. A full house pays 8 per credit and a flush pays 5. |
| Jacks or Better · 9/6 | The same hands qualify. A full house pays 9 per credit and a flush pays 6. |
| Deuces Bonus · 10/4/3/3 | Twos are wild. Four natural deuces with an ace earn a separate bonus. |
| Deuces & Joker | A 53-card deck with five wilds. Three of a kind is the minimum paying hand. |

### Inside the Tip screen

In the round pictured above, keeping Q♦ Q♥ guaranteed a paying hand in Jacks or Better. That hold averaged **7.63 credits per hand** at a five-credit bet. The 100-hand round actually returned **890 credits**. The difference is what the odds table helps you explore.

Tip evaluates all 32 possible holds against the selected pay table. It shows each hold’s chance of paying and its expected payout per hand and per round. For your hold, it also breaks down the chance of each winning category and the expected number of hits.

<img src="docs/images/hold-analysis.png" width="620" alt="Hold analysis for the two queens, showing a 100% chance of a paying hand and an expected 763.18 credits over 100 hands">

## Play offline or run from source

For offline play, download the standalone HTML file above and open it in a modern browser. It includes the illustrations, sounds and probability calculator. Settings, credits and the current round are saved in the browser. Each device and site address keeps its own game.

For development, clone the repository and serve the root directory:

```sh
git clone https://github.com/jimerb/Hundred-Play-Redux.git
cd Hundred-Play-Redux
python3 -m http.server 4173
```

Open **http://localhost:4173/**. Edit the JavaScript, CSS or artwork directly, then run `python3 build.py` to regenerate the downloadable single-file edition. The root `index.html` and its relative assets can also be served by GitHub Pages using **Deploy from a branch → main → /(root)**.

## Run the tests

Check the draw engine, pay tables and hold probabilities with Node.js:

```sh
node --test tests/engine.test.js tests/odds.test.js
```

For browser tests, leave the local server running in a separate terminal, then run:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node --test --test-concurrency=1 tests/*.test.js
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. The browser checks cover round settlement, refresh, keyboard controls, win sounds, the hold calculator and responsive layouts.

## Rules and pay tables

The multi-hand draw follows [Loto-Québec’s published draw rules](https://portail.lotoquebec.com/magnoliaPublic/dam/jcr%3A221f2c19-3eec-4327-a96e-2631abf923f5/regle_triple-play-draw-poker_en). Each hand earns its highest applicable award once. Equal payouts follow pay-table order.

- **Jacks or Better** uses the published 8/5 and 9/6 schedules, including a 4,000-credit royal at a five-credit bet. [Jacks or Better pay table](https://patents.justia.com/patent/20040116171) · [Illinois wagering report](https://cgfa.ilga.gov/Upload/2009wagering_in_il.pdf#page=68)
- **Deuces Bonus** uses the 10/4/3/3 preset. The published figures cover max-bet play. For one through four credits this edition scales awards linearly and pays 250 per credit for a natural royal. That lower-credit schedule is a design choice. [Wizard of Odds table](https://wizardofodds.com/games/video-poker/tables/bonus-deuces-wild/)
- **Deuces & Joker** follows the operator’s five-column table, including separate awards for five wild cards, four actual deuces and natural or wild royals. [PokerStars pay table](https://www.pokerstars.com/casino/how-to-play/videopoker/#deuces-joker)

# ♟ Chess7 — Free Customisable Chess Trainer (Firefox extension)

A free, fun, fully-offline chess trainer that lives in your browser. No account,
no sign-up, no paywall — all the "premium" training toys, for nothing. Built for
Firefox.

![icon](icons/icon-128.png)

## What it does

- **♚ Play a Bot** — 8 strength levels from *Beginner* to *Beast*, play as White,
  Black or random, with takebacks, hints, resign and a live engine eval bar.
- **⚡ Tactics Puzzles** — 37 hand-verified mate-in-1 and mate-in-2 puzzles with
  streaks, accuracy tracking, hints and "show solution".
- **📖 Opening Trainer** — drill the main lines of 12 popular openings
  (Italian, Ruy López, Sicilian, Caro-Kann, London, King's Indian and more).
  The trainer plays the replies; you recall the theory.
- **🔬 Analysis Board** — move freely for both sides, ask the engine for the best
  move, auto-eval, load/copy FEN, copy PGN.
- **🎨 Deeply customisable** — 12 board themes (Green, Ocean, Walnut, Neon,
  Bubblegum, Amethyst…), 4 piece styles, sound effects, coordinates, move hints,
  animations, and victory confetti — all toggleable and saved locally.
- **A friendly launcher** on chess.com / lichess.org: a draggable button that
  opens your trainer so you can drill between games. *It never reads or assists
  with your live games — it's a training companion, not a cheat.*

Everything runs **100% offline**. The chess engine and AI are written from
scratch in vanilla JavaScript — no servers, no tracking, no dependencies.

## Install in Firefox

### Quick try (temporary — great for testing)
1. Download/clone this folder.
2. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…**.
4. Select the `manifest.json` file in this folder.
5. The ♟ Chess7 icon appears in your toolbar — click it and **Open Trainer**.

(Temporary add-ons are removed when Firefox restarts — just load it again.)

### Permanent install (signed)
To keep it across restarts, the add-on needs to be signed by Mozilla:
1. Zip the contents of this folder (the `manifest.json` must be at the zip root).
2. Submit the zip at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/)
   (or use `web-ext sign`) to get a signed `.xpi`, then install that.

## Keyboard shortcuts
- **f** — flip the board
- **Esc** — close the customise drawer

## How it's built

| File | Purpose |
|------|---------|
| `src/chess.js` | From-scratch chess engine: legal move generation, castling, en passant, promotion, check/mate/draw, FEN & SAN. *Validated with perft (startpos, Kiwipete, etc.).* |
| `src/ai.js` | Negamax + alpha-beta search with piece-square tables, move ordering and quiescence. Strength scaled by level. |
| `src/engine-worker.js` | Runs the AI in a Web Worker so the UI never stutters. |
| `src/puzzles.js` | 37 programmatically-verified tactics puzzles. |
| `src/openings.js` | Opening main lines (each verified legal). |
| `src/app.js` | Board rendering, drag/click input, all four game modes, themes, sound, confetti, stats. |
| `board.html` / `board.css` | The full-page trainer UI. |
| `popup.html` / `popup.js` | Toolbar launcher with quick stats. |
| `content.js` / `content.css` | The draggable launcher on chess.com / lichess. |

No build step. No npm. Just load it.

## Privacy
All settings and stats are stored in your browser's local storage. Nothing is
ever sent anywhere. There is no analytics, no network access, no account.

Made for fun. ♟

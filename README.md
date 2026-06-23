# ♞ Chess7 — Free Customisable Chess Trainer

A **free**, fun, ridiculously customisable chess trainer that runs entirely in your
browser. No account, no servers, no tracking — everything (engine, puzzles, AI)
runs **100% locally**. Think of it as the "premium" chess trainer features you
always wanted… for free, as a Firefox extension.

## ✨ Features

- **🤖 Play the Bot** — a built-in chess engine (negamax + alpha-beta + piece-square
  tables, running in a Web Worker so it never freezes the board). 8 difficulty
  levels from *Pawn* (~400) to *Titan* (~2100), play as White or Black, with
  take-backs and hints.
- **✦ Tactics Trainer** — 50 engine-verified puzzles (mate-in-1 & mate-in-2) with a
  live **Elo-style puzzle rating**, streaks, and best-streak tracking. Wrong moves
  are rejected; solved puzzles rain confetti.
- **♜ Opening Trainer** — guided, explained walkthroughs of 5 classic openings
  (Italian, Ruy López, Sicilian, Queen's Gambit, London) — find the book move or
  let it play for you, with the idea behind every move.
- **⌕ Analysis Board** — move both sides freely, load any **FEN**, copy the position,
  ask the engine for the best move, with a live evaluation bar.
- **🎨 Deeply customisable** — 8 neon/wood/cyberpunk board themes, 4 piece styles,
  toggle sound, animations, legal-move dots, coordinates, last-move highlights,
  confetti, and animation speed.
- **🔊 Procedural sound** — every move, capture, check and fanfare is synthesised
  with the Web Audio API (no audio files).
- **⌨️ Keyboard shortcuts** — `F` flip · `H` hint · `N` new · `S` settings · `←` undo.

Everything is saved in `localStorage`, so your stats, rating and preferences
persist between sessions.

## 🦊 Install in Firefox

### Quick try (temporary add-on)
1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select the `manifest.json` file in this folder.
4. Click the **♞ Chess7** toolbar icon (or press `Ctrl+Shift+7`) to open the trainer.

> Temporary add-ons are removed when Firefox restarts — perfect for testing.

### Permanent install
Package the folder into a `.zip` (or `.xpi`) and submit it to
[addons.mozilla.org](https://addons.mozilla.org/developers/), or self-distribute a
signed build. From this directory:

```bash
npx web-ext run      # launches Firefox with the extension loaded (live reload)
npx web-ext build    # produces a distributable .zip in web-ext-artifacts/
```

### No install needed
It's just a web page too — open `trainer.html` directly in any browser to play.

## 🗂️ Project layout

| File | Purpose |
|------|---------|
| `manifest.json` | Firefox MV3 extension manifest |
| `trainer.html` / `styles/main.css` | the full-screen trainer UI |
| `popup.html` / `popup.js` | toolbar popup launcher with quick stats |
| `background.js` | opens the trainer on the keyboard command / first install |
| `src/chess.js` | chess rules engine — move generation, FEN, SAN (perft-verified) |
| `src/ai.js` | negamax + alpha-beta AI with quiescence search |
| `src/worker.js` | runs the AI off the main thread |
| `src/ui.js` | the interactive board (drag/click, FLIP animations, promotion) |
| `src/puzzles.js` | 50 auto-generated, engine-verified mate puzzles |
| `src/themes.js` | board themes, piece glyphs, opening lines, difficulty curve |
| `src/sound.js` | Web Audio sound effects |
| `src/app.js` | application controller tying the four modes together |

## ✅ Correctness

The move generator is verified against standard **perft** counts (start position,
Kiwipete, and three tricky endgame/promotion positions) up to depth 4, and every
bundled puzzle is validated by the engine as a forced mate before shipping.

---

Made for fun. 100% free, forever. ♟️

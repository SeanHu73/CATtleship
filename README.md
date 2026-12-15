# CATtleship

A web game: find a hidden Wikipedia article by probing with other articles and seeing which categories they share.

## Layout

- `web/` — the game. A single static page (`index.html`) that calls Wikipedia from the browser. This is the folder to host.
- Everything else in the root — the answer pipeline: source lists, scripts and the approved answer matrix.
- `ANSWER_SOURCING_INSTRUCTIONS.md` — how answers are sourced from canonical lists.

## Run the game locally

```
node serve.js
```

Then open http://localhost:8123. Add `?n=12` to the address to load a specific puzzle.

## Hosting

The game is hosted on GitHub Pages at https://seanhu73.github.io/CATtleship/. Every push to `main` publishes the `web/` folder automatically (see `.github/workflows/pages.yml`). Test with `node serve.js` before pushing.

## Updating the answer bank

The bank is `web/answers.js`, generated from `word_list.csv` (exported from the "Master list" sheet of the word list spreadsheet):

1. `node fetch_word_list.js` pulls each article's categories into `word_list_categories.jsonl`. It can be stopped and resumed; the full list takes about an hour.
2. `node build_bank.js` removes categories that name the answer, keeps articles with 6 or more left, and writes `web/answers.js` and `word_list_report.csv` (what was kept or dropped, and why).

New answers reach players only after a push to `main`. Each visit starts a random puzzle the player has not finished. Finished puzzles are archived in each player's own browser and stay out of play until the archive is reset.

# CATtleship

A daily web game: find a hidden Wikipedia article by probing with other articles and seeing which categories they share.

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

The answers are written into `web/index.html` (the `ANSWERS` and `TITLE_OVERRIDES` constants). They come from `category_matrix_full.csv`, keeping only answers with 6 or more clue categories. New answers reach players only after a deploy.

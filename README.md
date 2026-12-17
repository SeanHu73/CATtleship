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

## People mode

People mode (the default) only picks answers that are people, and every guess must be a person. Each guess is also compared on five profile tiles: born, died, gender, birthplace and profession. Only people in MIT Pantheon are answers; occupations and birthplaces come from Pantheon: see `PEOPLE_TAXONOMY.md`.

The answers' profiles are in `web/people_bank.js`. After rebuilding the answer bank, rebuild them:

1. `node fetch_people.js` looks up every answer on Wikidata, keeps the people, and fetches their Wikipedia one-line descriptions and which dates are marked circa (`people_raw.jsonl`, `people_refs.json`, `people_desc.json`, `people_circa.json`). It can be stopped and resumed.
2. `node fetch_pantheon.js` looks up each person's Pantheon occupation and birthplace (`people_pantheon.json`).
3. `node build_people.js` builds the profiles with the rules in `web/people.js`, applies the hand-researched fixes in `people_overrides.json`, and writes `web/people_bank.js` and `people_report.csv` (every profile, and anything still missing).

Guesses that are not in the answer bank are looked up on Wikidata and Pantheon live, in the player's browser, with the same rules.

Pantheon data (https://pantheon.world) by Datawheel is licensed under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). `web/people_bank.js` contains occupations and birthplaces derived from it and is shared under the same license.

## Game log (Supabase)

Every game played is recorded: the answer, each guess with the categories it hit, splashed and missed, the words it filled in, People-mode profile tiles, hints and the result. Records are kept in the player's browser (How to play > Download game log) and saved to a Supabase database once it is set up:

1. Create a free Supabase account and a new project at https://supabase.com.
2. In the project, open SQL Editor > New query, paste the whole of `supabase/schema.sql` and run it.
3. In Project Settings > API, copy the project URL and the publishable (anon) key, and put them in `SUPABASE_URL` and `SUPABASE_KEY` near the top of the game log section of `web/index.html`. Never use the secret (service_role) key there.

The publishable key can only call `log_game` and `add_note`; it cannot read anything.

**Admin page** (`web/admin.html`): every game with the answer's categories, each guess's hits, splashes and misses, and players' notes (from the Note button in the game), tagged with their game. There is no login: open it with the private admin link, `https://seanhu73.github.io/CATtleship/admin.html#key=...`. The key is kept on each device after the first visit. Only the key's SHA-256 hash is stored, in `public.admin_keys`; the key itself is in `.admin_key` on the machine that made it, never in this repository. Delete the row to cut off access.

**Pulling notes**: `node pull_feedback.js` (or `--open` for unresolved notes only) writes `feedback/notes.md`, every note with its game, the guess it is about and that guess's categories, and `feedback/data.json`. Both are kept out of git.

After changing `supabase/schema.sql`, run it again in the SQL Editor; it keeps existing data.

You can also use the Supabase dashboard:

- **Table Editor**: `games` (one row per game) and `guesses` (one row per guess).
- **SQL Editor**: the views `guess_categories` (every category of every guess and how it scored), `guess_profile` (People-mode tiles) and `answer_stats` (games, wins and guesses to win per answer). For example: `select * from guess_categories where answer = 'Che Guevara' and status = 'miss';`

New answers reach players only after a push to `main`. Each visit starts a random puzzle the player has not finished. Finished puzzles are archived in each player's own browser and stay out of play until the archive is reset.

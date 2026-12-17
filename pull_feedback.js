// Pulls every game and note from Supabase (admin_data, needs the private key in .admin_key) and writes:
//   feedback/data.json        everything, raw
//   feedback/notes.md         every note with its game: the answer, the guess it is about, that guess's categories,
//                             and the board as the player saw it before and after that guess
//   feedback/boards/*.md      one file per game: the board before the first guess and after every guess
// feedback/ and .admin_key are kept out of git. Usage: node pull_feedback.js [--open]   (--open: only unresolved notes)
const fs = require("fs");
const { leakFilter } = require("./web/leak.js");
const { replayBoard } = require("./web/board.js");
const SUPABASE_URL = "https://xsmkuerklnsanqzdciso.supabase.co";
const SUPABASE_KEY = "sb_publishable_K7_YSKhZFLUPhuxExh7HkQ_SspbiXOD";
const UA = { "User-Agent": "CATtleship-feedback/0.1 (word game prototype)" };
const onlyOpen = process.argv.includes("--open");
if (!fs.existsSync(".admin_key")) { console.error("Missing .admin_key (the private admin key)."); process.exit(1); }
const key = fs.readFileSync(".admin_key", "utf8").trim();
const list = (a) => (a && a.length ? a.join("; ") : "none");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Games recorded before category lists were saved: fetch the answer's categories from Wikipedia, the way the game does.
async function wiki(params) {
  for (let a = 1; ; a++) {
    const res = await fetch("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", ...params }), { headers: UA });
    try { return JSON.parse(await res.text()); } catch (e) { if (a > 5) throw e; await sleep(5000 * a); }
  }
}
async function fetchCategories(title) {
  const cats = []; let cont = {};
  do {
    const d = await wiki({ action: "query", titles: title, redirects: "1", prop: "categories", clshow: "!hidden", cllimit: "max", ...cont });
    for (const c of d.query.pages[0].categories || []) cats.push(c.title.replace(/^Category:/, ""));
    cont = d.continue || null;
  } while (cont);
  const names = leakFilter(title, cats), sizes = {};
  for (let i = 0; i < names.length; i += 50) {
    const d = await wiki({ action: "query", prop: "categoryinfo", titles: names.slice(i, i + 50).map((n) => "Category:" + n).join("|") });
    for (const p of d.query.pages) sizes[p.title.replace(/^Category:/, "")] = p.categoryinfo ? p.categoryinfo.pages : null;
  }
  return names.map((name) => ({ name, size: sizes[name] ?? null }));
}

// One board as text. ✔ found, ◐ partly filled, · blank. Words filled in by this guess are in [brackets].
function boardText(stage, onlyChanged) {
  const rows = stage.board.filter((b) => !onlyChanged || b.changed);
  if (!rows.length) return "    (no change)\n";
  return rows.map((b) => `    ${b.state === "found" ? "✔" : b.state === "partial" ? "◐" : "·"} ${b.parts.map((p) => (p.s === "new" ? `[${p.t}]` : p.t)).join("")}` +
    `${b.state === "found" && b.changed ? "   ← revealed" : ""}${b.size != null ? `   (${b.size})` : ""}`).join("\n") + "\n";
}
const summary = (s) => `${s.found} found, ${s.partial} partly filled, ${s.blank} blank`;

(async () => {
  const res = await fetch(SUPABASE_URL + "/rest/v1/rpc/admin_data", { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
  const data = await res.json();
  if (!res.ok) { console.error("Supabase said:", data.message || JSON.stringify(data)); process.exit(1); }
  fs.mkdirSync("feedback/boards", { recursive: true });
  fs.writeFileSync("feedback/data.json", JSON.stringify(data, null, 1));

  // Replay every game's board.
  const stagesOf = new Map(), fileOf = new Map();
  for (const g of data.games) {
    g.guesses.sort((a, b) => a.n - b.n);
    let cats = g.answer_categories, fetched = false;
    if (!cats || !cats.length) { try { cats = await fetchCategories(g.answer); fetched = true; } catch (e) { cats = null; } }
    if (!cats) continue;
    const stages = replayBoard(cats, g.guesses);
    stagesOf.set(g.client_id, stages);
    const file = `boards/${g.answer.replace(/[^\w-]+/g, "_")}-${g.id}.md`;
    fileOf.set(g.client_id, file);
    let md = `# ${g.answer} ${g.puzzle || ""}: board at each stage\n\n`;
    md += `Player ${g.player}, ${g.mode === "people" ? "People" : "Everything"} mode, ${g.logged_at.slice(0, 16).replace("T", " ")} UTC. Result: ${g.result}, ${g.probes} guesses, ${g.hints} hints.\n`;
    if (fetched) md += `Categories fetched from Wikipedia now (this game was recorded before category lists were saved), so they may differ slightly from what the player saw.\n`;
    md += `\nKey: ✔ found · ◐ partly filled · · blank · [word] filled in by that guess · (n) articles in the category. Smallest categories first.\n\n`;
    md += `## Before the first guess (${summary(stages[0])})\n\n${boardText(stages[0])}\n`;
    for (const st of stages.slice(1)) {
      const q = g.guesses.find((x) => x.n === st.n);
      md += `## Guess ${st.n}: ${st.guess} (${st.result}) → ${summary(st)}\n\n`;
      if (st.result === "hint") md += `Hint revealed: ${q.revealed}\n\n`;
      if (q && q.hit_categories) md += `Its categories: hit ${list(q.hit_categories)} | splash ${list(q.splash_categories)} | ${q.miss_categories.length} missed\n\n`;
      md += `Filled in: ${list(st.newWords)}${st.newlyRevealed.length ? ` · revealed: ${list(st.newlyRevealed)}` : ""}\n\n`;
      md += `Changed:\n${boardText(st, true)}\nWhole board:\n${boardText(st)}\n`;
    }
    fs.writeFileSync("feedback/" + file, md);
  }

  const games = new Map(data.games.map((g) => [g.client_id, g]));
  const notes = data.notes.filter((n) => !onlyOpen || !n.resolved);
  let md = `# CATtleship notes (${notes.length}${onlyOpen ? " open" : ""}, pulled ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC)\n\n`;
  md += `${data.games.length} games recorded from ${new Set(data.games.map((g) => g.player)).size} players. Each game's board at every stage is in feedback/boards/.\n\n`;
  for (const n of notes) {
    const g = games.get(n.game_client_id), stages = stagesOf.get(n.game_client_id);
    md += `## [${n.kind}] ${n.answer || "?"} ${n.puzzle || ""}${n.resolved ? " (resolved)" : ""}\n\n`;
    md += `- Note ${n.id}, ${n.created_at.slice(0, 16).replace("T", " ")}, player ${n.player}, ${n.mode === "people" ? "People" : "Everything"} mode\n`;
    md += `- About: ${n.guess ? `guess ${n.guess_n}, ${n.guess}` : "the whole game"}\n`;
    md += `- Note: ${n.body.replace(/\n/g, " ")}\n`;
    if (!g) { md += `- Game: not saved yet (still being played, or the player left without guessing)\n\n`; continue; }
    md += `- Game: ${g.result}, ${g.probes} guesses, ${g.hints} hints, ${g.categories_found}/${g.categories_total} categories found. Board at every stage: ${fileOf.get(g.client_id) || "unavailable"}\n`;
    const shown = n.guess_n ? g.guesses.filter((q) => q.n === n.guess_n) : g.guesses;
    for (const q of shown) {
      md += `- Guess ${q.n}, ${q.guess} (${q.result})` + (q.revealed ? `: revealed ${q.revealed}\n` : "\n");
      if (q.result === "hint" || q.result === "sunk") continue;
      md += `  - Hit: ${list(q.hit_categories)}\n  - Splash: ${list(q.splash_categories)}\n  - Miss: ${list(q.miss_categories)}\n`;
      md += `  - Newly revealed: ${list(q.new_hits)}; words filled in: ${list(q.new_words)}\n`;
      if (q.profile && q.profile.length) md += `  - Profile: ${q.profile.map((t) => `${t.tile} = ${t.result}${t.note ? ` (${t.note})` : ""}`).join("; ")}\n`;
    }
    if (stages) {
      const i = n.guess_n ? stages.findIndex((s) => s.n === n.guess_n) : stages.length - 1;
      if (n.guess_n && i > 0) md += `\nBoard before guess ${n.guess_n} (${summary(stages[i - 1])}):\n\n${boardText(stages[i - 1])}\nWhat guess ${n.guess_n} changed (${summary(stages[i])}):\n\n${boardText(stages[i], true)}`;
      else md += `\nBoard at the end (${summary(stages[i])}):\n\n${boardText(stages[i])}`;
    }
    md += "\n";
  }
  fs.writeFileSync("feedback/notes.md", md);
  console.log(`${data.games.length} games, ${data.notes.length} notes (${data.notes.filter((n) => !n.resolved).length} open). Wrote feedback/notes.md, feedback/data.json and ${stagesOf.size} board files in feedback/boards/.`);
})();

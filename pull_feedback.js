// Pulls every game and note from Supabase (admin_data, needs the private key in .admin_key) and writes:
//   feedback/data.json  everything, raw
//   feedback/notes.md   every note with its game: the answer, the guess it is about and that guess's categories
// feedback/ and .admin_key are kept out of git. Usage: node pull_feedback.js [--open]   (--open: only unresolved notes)
const fs = require("fs");
const SUPABASE_URL = "https://xsmkuerklnsanqzdciso.supabase.co";
const SUPABASE_KEY = "sb_publishable_K7_YSKhZFLUPhuxExh7HkQ_SspbiXOD";
const onlyOpen = process.argv.includes("--open");
if (!fs.existsSync(".admin_key")) { console.error("Missing .admin_key (the private admin key)."); process.exit(1); }
const key = fs.readFileSync(".admin_key", "utf8").trim();

(async () => {
  const res = await fetch(SUPABASE_URL + "/rest/v1/rpc/admin_data", { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ key }) });
  const data = await res.json();
  if (!res.ok) { console.error("Supabase said:", data.message || JSON.stringify(data)); process.exit(1); }
  fs.mkdirSync("feedback", { recursive: true });
  fs.writeFileSync("feedback/data.json", JSON.stringify(data, null, 1));

  const games = new Map(data.games.map((g) => [g.client_id, g]));
  const notes = data.notes.filter((n) => !onlyOpen || !n.resolved);
  const list = (a) => (a && a.length ? a.join("; ") : "none");
  let md = `# CATtleship notes (${notes.length}${onlyOpen ? " open" : ""}, pulled ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC)\n\n`;
  md += `${data.games.length} games recorded from ${new Set(data.games.map((g) => g.player)).size} players.\n\n`;
  for (const n of notes) {
    const g = games.get(n.game_client_id);
    md += `## [${n.kind}] ${n.answer || "?"} ${n.puzzle || ""}${n.resolved ? " (resolved)" : ""}\n\n`;
    md += `- Note ${n.id}, ${n.created_at.slice(0, 16).replace("T", " ")}, player ${n.player}, ${n.mode === "people" ? "People" : "Everything"} mode\n`;
    md += `- About: ${n.guess ? `guess ${n.guess_n}, ${n.guess}` : "the whole game"}\n`;
    md += `- Note: ${n.body.replace(/\n/g, " ")}\n`;
    if (!g) { md += `- Game: not saved yet (still being played, or the player left without guessing)\n\n`; continue; }
    md += `- Game: ${g.result}, ${g.probes} guesses, ${g.hints} hints, ${g.categories_found}/${g.categories_total} categories found\n`;
    if (g.answer_categories) md += `- Answer's categories found: ${list(g.answer_categories.filter((c) => c.found).map((c) => c.name))}\n- Not found: ${list(g.answer_categories.filter((c) => !c.found).map((c) => c.name))}\n`;
    const shown = n.guess_n ? g.guesses.filter((q) => q.n === n.guess_n) : g.guesses;
    for (const q of shown) {
      md += `- Guess ${q.n}, ${q.guess} (${q.result})` + (q.revealed ? `: revealed ${q.revealed}\n` : "\n");
      if (q.result === "hint" || q.result === "sunk") continue;
      md += `  - Hit: ${list(q.hit_categories)}\n  - Splash: ${list(q.splash_categories)}\n  - Miss: ${list(q.miss_categories)}\n`;
      md += `  - Newly revealed: ${list(q.new_hits)}; words filled in: ${list(q.new_words)}\n`;
      if (q.profile && q.profile.length) md += `  - Profile: ${q.profile.map((t) => `${t.tile} = ${t.result}${t.note ? ` (${t.note})` : ""}`).join("; ")}\n`;
    }
    md += "\n";
  }
  fs.writeFileSync("feedback/notes.md", md);
  console.log(`${data.games.length} games, ${data.notes.length} notes (${data.notes.filter((n) => !n.resolved).length} open). Wrote feedback/notes.md and feedback/data.json.`);
})();

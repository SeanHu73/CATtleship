// Pulls every visible Wikipedia category for the articles in word_list.csv.
// Resumable: finished articles are appended to word_list_categories.jsonl and skipped on the next run.
// Usage: node fetch_word_list.js
const fs = require("fs");
const OUT = "word_list_categories.jsonl", BATCH = 25, GAP_MS = 2000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(params) {
  const body = new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params });
  for (let attempt = 1; attempt <= 8; attempt++) {
    let wait = 5000 * attempt;
    try {
      const res = await fetch("https://en.wikipedia.org/w/api.php", { method: "POST", body,
        headers: { "User-Agent": "TriviaCategoryBuilder/0.2 (personal project)" } });
      const retry = Number(res.headers.get("retry-after"));
      if (retry) wait = Math.max(wait, retry * 1000);
      if (res.ok) { const d = await res.json(); if (!d.error) return d; console.error("API error:", d.error.code); }
      else console.error("HTTP", res.status);
    } catch (e) { console.error("Network:", e.message); }
    await sleep(wait);
  }
  throw new Error("Giving up after repeated failures; run again to resume.");
}

(async () => {
  const all = fs.readFileSync("word_list.csv", "utf8").trim().split("\n").slice(1).map((l) => l.match(/^"((?:[^"]|"")*)"/)[1].replace(/""/g, '"'));
  const done = new Set(fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).article) : []);
  const todo = all.filter((a) => !done.has(a));
  console.log(`${done.size} done, ${todo.length} to go`);
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH), pages = {}, hop = {};
    let cont = {};
    do {
      const d = await api({ action: "query", titles: batch.join("|"), redirects: "1", prop: "categories|pageprops",
        clshow: "!hidden", cllimit: "max", ppprop: "disambiguation", ...cont });
      for (const x of [...(d.query.normalized || []), ...(d.query.redirects || [])]) hop[x.from] = x.to;
      for (const p of d.query.pages) {
        const e = pages[p.title] = pages[p.title] || { cats: new Set(), missing: !!p.missing, disambig: false };
        if (p.pageprops && "disambiguation" in p.pageprops) e.disambig = true;
        for (const c of p.categories || []) e.cats.add(c.title.replace(/^Category:/, ""));
      }
      cont = d.continue || null;
      await sleep(GAP_MS);
    } while (cont);
    const lines = batch.map((article) => {
      let title = article; for (let k = 0; hop[title] && k < 5; k++) title = hop[title];
      const e = pages[title];
      const status = !e || e.missing ? "missing" : e.disambig ? "disambiguation" : "ok";
      return JSON.stringify({ article, title, status, cats: e ? [...e.cats].sort() : [] });
    });
    fs.appendFileSync(OUT, lines.join("\n") + "\n");
    if ((i / BATCH) % 20 === 0) console.log(new Date().toISOString().slice(11, 19), Math.min(i + BATCH, todo.length), "/", todo.length);
  }
  console.log("ALL DONE");
})().catch((e) => { console.error(e.message); process.exit(1); });

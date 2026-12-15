// For each answer in sample_100_shuffled.txt: find its Wikipedia article, pull its visible
// categories, drop categories that give the answer away, and write the matrix files.
// Usage: node fetch_categories.js
const fs = require("fs");

// Answers whose plain name lands on the wrong article (or a disambiguation page).
const TITLE_OVERRIDES = {
  "Wings": "Wings (1927 film)",
  "Coco": "Coco (2017 film)",
  "Gladiator": "Gladiator (2000 film)",
  "CODA": "CODA (2021 film)",
  "The French Connection": "The French Connection (film)",
  "Pyxis": "Pyxis (constellation)",
  "Oppenheimer": "Oppenheimer (film)",
  "Snow White and the Seven Dwarfs": "Snow White and the Seven Dwarfs (1937 film)",
  "One Hundred and One Dalmatians": "One Hundred and One Dalmatians",
  "The English Patient": "The English Patient",
  "Crater": "Crater (constellation)",
  "Lynx": "Lynx (constellation)",
  "Carina": "Carina (constellation)",
  "Pegasus": "Pegasus (constellation)",
  "Orion": "Orion (constellation)",
  "Mimas": "Mimas (moon)",
  "Triton": "Triton (moon)",
  "Vidar": "Víðarr",
  "Nene": "Nene (bird)",
  "Rooster": "Rooster (zodiac)",
  "Phalanges": "Phalanx bone",
  "sievert (unit)": "Sievert",
  "John Hart": "John Hart (New Jersey politician)",
  "Thomas Stone": "Thomas Stone",
  "Ring-necked pheasant": "Common pheasant",
};

// Words too generic to count as "the answer" when screening categories.
const GENERIC = new Set(`the and of for with from part prince national park mount unit film novel
conjecture city seven old new great minor major canis ursa john thomas william henry charles
francis harry jean jackie bobby eric louis robert paulo christian marvin spiro gordon willy
volodymyr theodore zachary alexander graham jim babe`.split(/\s+/));

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tokens = (s) => norm(s).replace(/\(.*?\)/g, " ").split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC.has(t));

async function api(params) {
  const url = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params });
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": "TriviaCategoryBuilder/0.1 (personal project)" } });
    if (res.ok) return res.json();
    const wait = Number(res.headers.get("retry-after")) * 1000 || 15000 * (attempt + 1);
    console.error(`  HTTP ${res.status}, waiting ${wait / 1000}s`);
    await new Promise((r) => setTimeout(r, wait));
  }
  throw new Error("Request failed: " + url);
}

// Fetch many titles per request; returns Map(requestedTitle -> {title, missing, disambig, cats}).
async function fetchPages(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 25) {
    const batch = titles.slice(i, i + 25);
    const pages = new Map();
    const alias = new Map(batch.map((t) => [t, t]));
    let cont = {};
    do {
      const d = await api({ action: "query", titles: batch.join("|"), redirects: "1", prop: "categories|pageprops",
        clshow: "!hidden", cllimit: "max", ppprop: "disambiguation", ...cont });
      for (const m of [...(d.query.normalized || []), ...(d.query.redirects || [])])
        for (const [k, v] of alias) if (v === m.from) alias.set(k, m.to);
      for (const p of d.query.pages) {
        const e = pages.get(p.title) || { title: p.title, missing: !!p.missing,
          disambig: !!(p.pageprops && "disambiguation" in p.pageprops), cats: [] };
        for (const c of p.categories || []) e.cats.push(c.title.replace(/^Category:/, ""));
        pages.set(p.title, e);
      }
      cont = d.continue || null;
      await new Promise((r) => setTimeout(r, 2000));
    } while (cont);
    for (const [k, v] of alias) out.set(k, pages.get(v));
    console.log(`fetched ${Math.min(i + 25, titles.length)}/${titles.length}`);
  }
  return out;
}

function screen(answer, page) {
  if (!page || page.missing) return { answer, title: page ? page.title : "", status: "NO ARTICLE", cats: [], removed: [] };
  const status = page.disambig ? "DISAMBIGUATION" : "ok";
  // A category gives the answer away if it contains the full answer, the article title,
  // or any distinctive word from either (e.g. a surname).
  const fulls = [answer, page.title].map((s) => norm(s).replace(/\s*\(.*?\)\s*/g, "").trim());
  const keys = new Set([...tokens(answer), ...tokens(page.title)]);
  const kept = [], removed = [];
  for (const c of [...new Set(page.cats)]) {
    const n = norm(c);
    const words = new Set(n.split(/[^a-z0-9]+/));
    const leaks = fulls.some((f) => f && n.includes(f)) || [...keys].some((k) => words.has(k));
    (leaks ? removed : kept).push(c);
  }
  return { answer, title: page.title, status, cats: kept, removed };
}

(async () => {
  const answers = fs.readFileSync("sample_100_shuffled.txt", "utf8").split(/\r?\n/).filter(Boolean);
  const pages = await fetchPages(answers.map((a) => TITLE_OVERRIDES[a] || a));
  const results = answers.map((a) => screen(a, pages.get(TITLE_OVERRIDES[a] || a)));
  for (const r of results) console.log(`${r.status.padEnd(14)} ${r.answer} -> ${r.title}  [${r.cats.length} kept, ${r.removed.length} removed]`);
  fs.writeFileSync("categories.json", JSON.stringify(results, null, 2), "utf8");

  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const link = (t) => "https://en.wikipedia.org/wiki/" + encodeURIComponent(t.replace(/ /g, "_"));

  // Wide matrix: one row per answer, its clue categories across the columns.
  const maxCats = Math.max(...results.map((r) => r.cats.length));
  const head = ["answer", "wikipedia_article", "url", "status", "clue_count",
    ...Array.from({ length: maxCats }, (_, i) => `category_${i + 1}`)];
  const wide = results.map((r) => [r.answer, r.title, link(r.title), r.status, r.cats.length,
    ...r.cats, ...Array(maxCats - r.cats.length).fill("")].map(q).join(","));
  fs.writeFileSync("category_matrix.csv", "﻿" + [head.map(q).join(","), ...wide].join("\n") + "\n", "utf8");

  // Binary matrix: answers x every clue category (1 = article is in that category).
  const allCats = [...new Set(results.flatMap((r) => r.cats))].sort();
  const bin = results.map((r) => { const s = new Set(r.cats); return [q(r.answer), ...allCats.map((c) => (s.has(c) ? 1 : 0))].join(","); });
  fs.writeFileSync("category_matrix_binary.csv", "﻿" + [["answer", ...allCats].map(q).join(","), ...bin].join("\n") + "\n", "utf8");

  // Audit trail of what was removed, so the filter can be reviewed.
  const rem = results.flatMap((r) => r.removed.map((c) => [r.answer, c].map(q).join(",")));
  fs.writeFileSync("removed_categories.csv", "﻿" + ["answer,removed_category", ...rem].join("\n") + "\n", "utf8");

  console.log(`\nunique clue categories: ${allCats.length}`);
})();

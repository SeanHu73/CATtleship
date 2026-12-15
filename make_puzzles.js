// Turn categories.json (from fetch_categories.js) into Catfishing-style puzzles.
// Catfishing shows every visible (non-hidden) Wikipedia category, alphabetically, joined by ✦.
// Here, categories that name the answer are also left out; they stay in category_matrix_full.csv.
// Usage: node make_puzzles.js
const fs = require("fs");
const results = JSON.parse(fs.readFileSync("categories.json", "utf8"));
const byAlpha = (a, b) => a.localeCompare(b, "en", { sensitivity: "base" });

const puzzles = results.map((r, i) =>
  `### ${i + 1}\n\n${[...r.cats].sort(byAlpha).join(" ✦ ")}\n`);
const key = results.map((r, i) => `${i + 1}. ${r.title}`);
fs.writeFileSync("puzzles.md",
  `# Guess the article from its categories\n\n${puzzles.join("\n")}\n---\n\n## Answer key\n\n${key.join("\n")}\n`, "utf8");

// Full matrix: every visible category, with the answer-naming ones included and flagged.
const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
const all = results.map((r) => [...r.cats.map((c) => c), ...r.removed.map((c) => `[names answer] ${c}`)]
  .sort((a, b) => byAlpha(a.replace(/^\[names answer\] /, ""), b.replace(/^\[names answer\] /, ""))));
const max = Math.max(...all.map((a) => a.length));
const head = ["answer", "wikipedia_article", "total_visible_categories",
  ...Array.from({ length: max }, (_, i) => `category_${i + 1}`)];
const rows = results.map((r, i) => [r.answer, r.title, all[i].length, ...all[i], ...Array(max - all[i].length).fill("")].map(q).join(","));
fs.writeFileSync("category_matrix_full.csv", "﻿" + [head.map(q).join(","), ...rows].join("\n") + "\n", "utf8");

console.log(`puzzles: ${results.length}, total visible categories: ${all.flat().length}`);

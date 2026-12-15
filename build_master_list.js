// Build a coded master answer list from source_lists.json, then draw a random sample.
// The lists were compiled from memory (not downloaded) and should be spot-checked.
// Usage: node build_master_list.js [sampleSize=100] [seed]
const fs = require("fs");

const sampleSize = Number(process.argv[2] || 100);
const seed = Number(process.argv[3] || Date.now() % 2 ** 31);
const lists = JSON.parse(fs.readFileSync("source_lists.json", "utf8"));

// Seeded PRNG (mulberry32) so a draw can be reproduced from its seed.
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One code per unique answer; remember every list it appears on.
const byKey = new Map();
for (const [listName, items] of Object.entries(lists)) {
  for (const item of items) {
    const key = item.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, { answer: item, sources: [] });
    const e = byKey.get(key);
    if (!e.sources.includes(listName)) e.sources.push(listName);
  }
}
const width = String(byKey.size).length;
const rows = [...byKey.values()].map((e, i) => ({
  code: String(i + 1).padStart(width, "0"),
  answer: e.answer,
  sources: e.sources.join("; "),
}));

const csv = (r) => [r.code, r.answer, r.sources].map((v) => `"${v.replace(/"/g, '""')}"`).join(",");
const header = "code,answer,source_lists";
fs.writeFileSync("master_list.csv", [header, ...rows.map(csv)].join("\n") + "\n", "utf8");

// Partial Fisher-Yates shuffle to pick sampleSize distinct rows.
const rand = mulberry32(seed);
const idx = rows.map((_, i) => i);
for (let i = 0; i < sampleSize; i++) {
  const j = i + Math.floor(rand() * (idx.length - i));
  [idx[i], idx[j]] = [idx[j], idx[i]];
}
const picks = idx.slice(0, sampleSize).sort((a, b) => a - b).map((i) => rows[i]);
fs.writeFileSync("sample_100.csv", [header, ...picks.map(csv)].join("\n") + "\n", "utf8");

const total = Object.values(lists).reduce((n, l) => n + l.length, 0);
console.log(`lists=${Object.keys(lists).length} entries=${total} unique=${rows.length} seed=${seed}`);
for (const [name, items] of Object.entries(lists)) console.log(`${String(items.length).padStart(4)}  ${name}`);
// Player-facing list: answers only, in shuffled order so categories don't cluster.
const shuffled = picks.map((r) => r.answer);
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}
fs.writeFileSync("sample_100_shuffled.txt", shuffled.join("\n") + "\n", "utf8");
console.log("SAMPLE");
for (const a of shuffled) console.log(a);

// Looks up each person from fetch_people.js in MIT's Pantheon (pantheon.world, CC BY-SA 4.0) by Wikidata id,
// and writes people_pantheon.json: Wikidata id -> { occupation, birthplace (present-day country, place, lat, lon) }.
// Usage: node fetch_pantheon.js
const fs = require("fs");
const raw = fs.readFileSync("people_raw.jsonl", "utf8").split("\n").filter(Boolean).flatMap((l) => JSON.parse(l).people);
const ids = [...new Set(raw.map((p) => p.qid))];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = {};
  for (let i = 0; i < ids.length; i += 100) {
    const url = "https://api.pantheon.world/person?" + new URLSearchParams({ wd_id: "in.(" + ids.slice(i, i + 100).join(",") + ")", select: "wd_id,occupation,place:bplace_geonameid(place,lat,lon,country)" });
    const res = await fetch(url);
    if (!res.ok) throw new Error("Pantheon returned HTTP " + res.status);
    for (const r of await res.json()) if (r.occupation) out[r.wd_id] = { occupation: r.occupation, place: r.place && r.place.lat != null ? r.place : null };
    console.log(Math.min(i + 100, ids.length), "/", ids.length, "found so far:", Object.keys(out).length);
    await sleep(500);
  }
  fs.writeFileSync("people_pantheon.json", JSON.stringify(out));
  console.log("people in Pantheon:", Object.keys(out).length, "of", ids.length);
})();

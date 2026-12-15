// Looks up every answer in web/answers.js on Wikidata and keeps the ones that are people (instance of human).
// Writes people_raw.jsonl: birth and death dates (with precision), gender, citizenship and occupation ids.
// Then looks up the labels and continents of every country and occupation it found (people_refs.json),
// Wikipedia's short descriptions (people_desc.json) and which dates are marked circa (people_circa.json).
// Resumable: re-run to continue. Usage: node fetch_people.js
const fs = require("fs");
const BANK = new Function(fs.readFileSync("web/answers.js", "utf8") + ";return BANK")();
const OUT = "people_raw.jsonl", REFS = "people_refs.json", DESC = "people_desc.json", CIRCA = "people_circa.json", BATCH = 150, GAP = 1500;
const UA = "CATtleship-build/0.1 (word game prototype)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sparql(query) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://query.wikidata.org/sparql", { method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json", "User-Agent": UA },
      body: new URLSearchParams({ query }) });
    if (res.ok) { try { return JSON.parse(await res.text()).results.bindings; } catch (e) { console.log("truncated reply, retrying"); await sleep(5000 * attempt); continue; } }
    const wait = (+res.headers.get("retry-after") || 10 * attempt) * 1000;
    console.log("HTTP", res.status, "retrying in", wait / 1000, "s");
    if (attempt >= 6) throw new Error("HTTP " + res.status);
    await sleep(wait);
  }
}
const lit = (s) => '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"@en';
const id = (uri) => uri.replace("http://www.wikidata.org/entity/", "");

// One row per person. Dates carry their precision: 9 = year, 8 = decade, 7 = century.
const PERSON_Q = (titles) => `SELECT ?title ?item
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?b), "~", STR(?bp)); separator="|") AS ?births)
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?d), "~", STR(?dp)); separator="|") AS ?deaths)
  (GROUP_CONCAT(DISTINCT STR(?g); separator="|") AS ?genders)
  (GROUP_CONCAT(DISTINCT STR(?c); separator="|") AS ?countries)
  (GROUP_CONCAT(DISTINCT STR(?o); separator="|") AS ?occs)
WHERE {
  VALUES ?title { ${titles.map(lit).join(" ")} }
  ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title.
  ?item wdt:P31 wd:Q5.
  OPTIONAL { ?item p:P569 ?bs. ?bs a wikibase:BestRank; psv:P569 [ wikibase:timeValue ?b; wikibase:timePrecision ?bp ] }
  OPTIONAL { ?item p:P570 ?ds. ?ds a wikibase:BestRank; psv:P570 [ wikibase:timeValue ?d; wikibase:timePrecision ?dp ] }
  OPTIONAL { ?item wdt:P21 ?g } OPTIONAL { ?item wdt:P27 ?c } OPTIONAL { ?item wdt:P106 ?o }
} GROUP BY ?title ?item`;

(async () => {
  const done = new Set(), lines = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean) : [];
  for (const l of lines) for (const t of JSON.parse(l).batch || []) done.add(t);
  const titles = BANK.map((b) => b.slice(1)).filter((t) => !done.has(t));
  for (let i = 0; i < titles.length; i += BATCH) {
    const batch = titles.slice(i, i + BATCH);
    const rows = await sparql(PERSON_Q(batch));
    const split = (v) => (v && v.value ? v.value.split("|") : []);
    const people = rows.map((r) => ({ title: r.title.value, qid: id(r.item.value), births: split(r.births), deaths: split(r.deaths),
      genders: split(r.genders).map(id), countries: split(r.countries).map(id), occs: split(r.occs).map(id) }));
    fs.appendFileSync(OUT, JSON.stringify({ batch, people }) + "\n");
    console.log(new Date().toTimeString().slice(0, 8), done.size + i + batch.length, "/", BANK.length, "people in batch:", people.length);
    await sleep(GAP);
  }
  // Labels for every country and occupation, and each country's continents.
  const all = fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).flatMap((l) => JSON.parse(l).people);
  const refs = fs.existsSync(REFS) ? JSON.parse(fs.readFileSync(REFS, "utf8")) : {};
  const need = [...new Set(all.flatMap((p) => [...p.countries, ...p.occs, ...p.genders]))].filter((q) => /^Q\d+$/.test(q) && !refs[q]);
  for (let i = 0; i < need.length; i += 300) {
    const rows = await sparql(`SELECT ?x ?label (GROUP_CONCAT(DISTINCT STR(?cont); separator="|") AS ?conts) WHERE {
      VALUES ?x { ${need.slice(i, i + 300).map((q) => "wd:" + q).join(" ")} }
      OPTIONAL { ?x rdfs:label ?label FILTER(LANG(?label) = "en") } OPTIONAL { ?x wdt:P30 ?cont }
    } GROUP BY ?x ?label`);
    for (const r of rows) refs[id(r.x.value)] = { label: r.label ? r.label.value : id(r.x.value), continents: r.conts && r.conts.value ? r.conts.value.split("|").map(id) : [] };
    console.log("refs", Math.min(i + 300, need.length), "/", need.length);
    await sleep(GAP);
  }
  fs.writeFileSync(REFS, JSON.stringify(refs, null, 0));
  // Wikipedia's short description of each person ("American singer and actress"): the best hint of what they are known for.
  const desc = fs.existsSync(DESC) ? JSON.parse(fs.readFileSync(DESC, "utf8")) : {};
  const todo = all.map((p) => p.title).filter((t) => !(t in desc));
  for (let i = 0; i < todo.length; i += 50) {
    const url = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "description", titles: todo.slice(i, i + 50).join("|") });
    let d = null;
    for (let attempt = 1; !d; attempt++) {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      try { d = JSON.parse(await res.text()); } catch (e) { if (attempt > 6) throw e; console.log("busy, waiting"); await sleep(15000 * attempt); }
    }
    const norm = Object.fromEntries((d.query.normalized || []).map((n) => [n.to, n.from]));
    for (const p of d.query.pages) desc[norm[p.title] || p.title] = p.description || "";
    fs.writeFileSync(DESC, JSON.stringify(desc));
    console.log("descriptions", Math.min(i + 50, todo.length), "/", todo.length);
    await sleep(2500);
  }
  fs.writeFileSync(DESC, JSON.stringify(desc));
  // Dates Wikidata marks as approximate ("circa", e.g. c. 470 BC) only count to the century.
  const circa = {};
  const qids = [...new Set(all.map((p) => p.qid))];
  for (let i = 0; i < qids.length; i += 300) {
    const rows = await sparql(`SELECT ?item ?prop WHERE {
      VALUES ?item { ${qids.slice(i, i + 300).map((q) => "wd:" + q).join(" ")} }
      VALUES (?prop ?p) { ("born" p:P569) ("died" p:P570) }
      ?item ?p ?s. ?s a wikibase:BestRank; pq:P1480 wd:Q5727902.
    }`);
    for (const r of rows) (circa[id(r.item.value)] = circa[id(r.item.value)] || {})[r.prop.value] = true;
    console.log("circa", Math.min(i + 300, qids.length), "/", qids.length);
    await sleep(GAP);
  }
  fs.writeFileSync(CIRCA, JSON.stringify(circa));
  console.log("people:", all.length, "ALL DONE");
})();

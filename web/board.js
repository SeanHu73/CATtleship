// The categories board's masking rules, shared by the game (index.html), the admin page and pull_feedback.js.
// Every hidden category shows as a template with its words masked; any meaningful word in a probe's categories fills in
// wherever it occurs. Filler words, hyphens and punctuation are never masked.
const FILLER = new Set(["of", "the", "in", "and", "from", "by", "to", "for", "a", "an", "at", "on", "with", "or", "as", "de", "del", "la", "le", "von", "van", "der"]);
const MASK = "___";
const wordKey = (w) => w.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// "20th-century Argentine essayists" -> words "20th", "century", "Argentine", "essayists"; the hyphen and spaces stay as they are
function tokenize(name) {
  return [...name.matchAll(/[\p{L}\p{N}'’]+|[^\p{L}\p{N}'’]+/gu)].map(([t]) =>
    /[\p{L}\p{N}]/u.test(t) && !FILLER.has(wordKey(t)) ? { t, w: true, key: wordKey(t) } : { t, w: false });
}
const wordsOf = (name) => tokenize(name).filter((x) => x.w).map((x) => x.key);

// Replays a recorded game: the board as the player saw it before the first guess and after each guess.
// answerCats: [{name, size}]; guesses: the game log's guesses ({n, guess, result, new_hits, new_words, revealed}).
// Each stage: { n, guess, result, newWords, newlyRevealed, found, partial, blank, board }, where board lists every category
// (smallest first, so rows line up between stages) with state "found" | "partial" | "blank" and parts [{t, s}]:
// s = "fixed" (filler, always shown), "known" (filled in earlier), "new" (filled in by this guess) or "hidden".
function replayBoard(answerCats, guesses) {
  const cats = answerCats.map((c) => ({ name: c.name, size: c.size, toks: tokenize(c.name) }))
    .sort((a, b) => (a.size ?? Infinity) - (b.size ?? Infinity) || a.name.localeCompare(b.name));
  const answerWords = new Set(cats.flatMap((c) => c.toks.filter((x) => x.w).map((x) => x.key)));
  const known = new Set(), revealed = new Set(), stages = [];
  const snap = (newWords, newlyRevealed) => {
    const board = cats.map((c) => {
      const isFound = revealed.has(c.name);
      const parts = c.toks.map((x) => ({ t: x.w && !isFound && !known.has(x.key) ? MASK : x.t,
        s: !x.w ? "fixed" : isFound && !known.has(x.key) ? "known" : !known.has(x.key) ? "hidden" : newWords.has(x.key) ? "new" : "known" }));
      const filled = c.toks.filter((x) => x.w && known.has(x.key)).length;
      return { name: c.name, size: c.size, state: isFound ? "found" : filled ? "partial" : "blank", parts,
        mask: parts.map((p) => p.t).join(""), changed: newlyRevealed.has(c.name) || parts.some((p) => p.s === "new") };
    });
    return { board, found: board.filter((b) => b.state === "found").length, partial: board.filter((b) => b.state === "partial").length, blank: board.filter((b) => b.state === "blank").length };
  };
  stages.push({ n: 0, guess: null, result: null, newWords: [], newlyRevealed: [], ...snap(new Set(), new Set()) });
  for (const g of guesses) {
    const before = new Set(known), was = new Set(revealed);
    for (const w of g.new_words || []) if (answerWords.has(w)) known.add(w);
    if (g.result === "hint" && g.revealed) { revealed.add(g.revealed); for (const w of wordsOf(g.revealed)) known.add(w); }
    for (const name of g.new_hits || []) revealed.add(name);
    for (const c of cats) if (c.toks.every((x) => !x.w || known.has(x.key))) revealed.add(c.name);   // all words filled in = found
    const newWords = new Set([...known].filter((w) => !before.has(w)));
    const newlyRevealed = new Set([...revealed].filter((n) => !was.has(n)));
    stages.push({ n: g.n, guess: g.guess, result: g.result, newWords: [...newWords], newlyRevealed: [...newlyRevealed], ...snap(newWords, newlyRevealed) });
  }
  return stages;
}

if (typeof module !== "undefined") module.exports = { FILLER, MASK, wordKey, tokenize, wordsOf, replayBoard };

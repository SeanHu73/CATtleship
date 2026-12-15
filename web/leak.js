// Answer-leak filter, shared by the game page and build_bank.js: drops categories that name the answer.
const GENERIC = new Set(`the and of for with from part prince national park mount unit film novel
conjecture city seven old new great minor major canis ursa john thomas william henry charles
francis harry jean jackie bobby eric louis robert paulo christian marvin spiro gordon willy
volodymyr theodore zachary alexander graham jim babe
american british english french german`.split(/\s+/));
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const tokens = (s) => norm(s).replace(/\(.*?\)/g, " ").split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC.has(t));
function leakFilter(title, cats) {
  const full = norm(title).replace(/\s*\(.*?\)\s*/g, "").trim();
  // The full title must start at a word start. Short titles must also end there (plural allowed),
  // so "Ice" does not remove "Police" or "Iceland"; longer ones match any ending ("India" removes "Indian").
  const fullRe = full && new RegExp("(?:^|[^a-z0-9])" + full.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (full.length < 5 ? "(?:e?s)?(?![a-z0-9])" : ""));
  const keys = new Set(tokens(title));
  return cats.filter((c) => {
    const n = norm(c);
    if (fullRe && fullRe.test(n)) return false;
    return !n.split(/[^a-z0-9]+/).some((w) => keys.has(w) || (w.endsWith("s") && keys.has(w.slice(0, -1))));
  });
}
if (typeof module !== "undefined") module.exports = { leakFilter };

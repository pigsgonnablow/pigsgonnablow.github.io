(function () {
  const { games, el, str, safeUrl, art, filters, LABELS } = window.LMNOP;
  const $ = id => document.getElementById(id);

  // Headline numbers.
  const count = s => games.filter(g => g.status === s).length;
  [["Games", games.length], ["Playable now", count("playable")], ["Prototypes", count("prototype")]].forEach(([k, v]) => {
    const d = el("div"); d.append(el("dt", "", k), el("dd", "", String(v))); $("stats").append(d);
  });

  // Featured: the first playable game (or the first game).
  const f = games.find(g => g.status === "playable" && safeUrl(g.url)) || games[0];
  if (f) {
    const a = $("feature"), url = safeUrl(f.url);
    if (url) { a.href = url; $("nav-cta").href = url; }
    const b = el("div", "feature-body"), t = el("div");
    t.append(el("h3", "", str(f.title)), el("p", "", str(f.tagline)));
    b.append(t, el("span", "go", "Play"));
    a.append(art(f, "art", true), b);
  }

  const grid = $("grid");
  function card(g, i) {
    const url = safeUrl(g.url);
    const c = el(url ? "a" : "div", "card");
    if (url) { c.href = url; c.target = "_blank"; c.rel = "noopener"; }
    c.append(art(g, "art", i < 3));
    const meta = el("div", "meta"); meta.append(el("span", "status " + g.status, LABELS[g.status]));
    (Array.isArray(g.tags) ? g.tags : []).forEach(t => meta.append(el("span", "sep"), el("span", "", str(t))));
    const h = el("h3", "", str(g.title)); if (url) h.append(el("span", "arrow", "↗"));
    c.append(meta, h, el("p", "", str(g.tagline)));
    return c;
  }
  function render(k) { grid.replaceChildren(...games.filter(g => k === "all" || g.status === k).map(card)); }
  filters(document.querySelector(".filters"), render); render("all");
})();

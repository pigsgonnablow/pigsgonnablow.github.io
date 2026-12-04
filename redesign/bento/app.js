(function () {
  const { games, el, str, safeUrl, safeColor, art, filters, LABELS } = window.LMNOP;
  const grid = document.getElementById("grid");
  // Tile sizes by position: the first (playable games come first) is the big one.
  const SIZES = ["xl", "wide", "", "", "wide", "", "tall", ""];
  function tile(g, i) {
    const url = safeUrl(g.url);
    const t = el(url ? "a" : "div", "tile " + (SIZES[i % SIZES.length] || ""));
    if (url) { t.href = url; t.target = "_blank"; t.rel = "noopener"; t.setAttribute("aria-label", str(g.title) + (url ? " (opens in a new tab)" : "")); }
    t.style.setProperty("--c", safeColor(g.color));
    t.append(art(g, "art", i < 4), el("span", "badge " + g.status, LABELS[g.status]));
    const tags = el("ul", "tags"); (Array.isArray(g.tags) ? g.tags : []).forEach(x => tags.append(el("li", "", str(x)))); t.append(tags);
    const info = el("div", "info"), txt = el("div");
    txt.append(el("h3", "", str(g.title)), el("p", "", str(g.tagline)));
    info.append(txt); if (url) info.append(el("span", "go", "→"));
    t.append(info);
    return t;
  }
  function statTile(list) {
    const s = el("div", "tile stat");
    const top = el("div"); top.append(el("div", "n", String(list.length)), el("div", "l", list.length === 1 ? "game you can play right now" : "games you can play right now"));
    const bar = el("div", "bar"); list.forEach(g => { const i = el("i"); i.style.background = safeColor(g.color); bar.append(i); });
    s.append(top, bar); return s;
  }
  function noteTile() { const n = el("div", "tile note"); n.append(el("p", "", "Everything runs in your browser."), el("span", "", "Prototypes change often, so check back.")); return n; }
  function render(k) {
    const list = games.filter(g => k === "all" || g.status === k).sort((a, b) => (b.status === "playable") - (a.status === "playable"));
    const tiles = list.map(tile);
    tiles.splice(Math.min(2, tiles.length), 0, statTile(list));
    if (k === "all") tiles.push(noteTile());
    grid.replaceChildren(...tiles);
  }
  filters(document.querySelector(".filters"), render); render("all");
})();

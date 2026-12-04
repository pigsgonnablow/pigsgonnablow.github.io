(function () {
  const { games, el, str, safeUrl, safeColor, art, filters, LABELS } = window.LMNOP;

  // Ticker of game titles, repeated so the loop is seamless.
  const t = document.getElementById("ticker"), stars = ["★", "●", "◆", "♥"];
  for (let r = 0; r < 4; r++) games.forEach((g, i) => { const s = el("span", "", str(g.title)); t.append(s, el("b", "", stars[i % stars.length])); });

  const grid = document.getElementById("grid");
  function card(g, i) {
    const url = safeUrl(g.url);
    const c = el(url ? "a" : "div", "card" + (url ? "" : " disabled"));
    if (url) { c.href = url; c.target = "_blank"; c.rel = "noopener"; }
    c.style.setProperty("--c", safeColor(g.color));
    c.append(el("span", "sticker " + g.status, g.status === "playable" ? "Play now!" : LABELS[g.status]), art(g, "art", i < 3));
    const body = el("div", "body"); body.append(el("h3", "", str(g.title)), el("p", "", str(g.tagline)));
    const tags = el("ul", "tags"); (Array.isArray(g.tags) ? g.tags : []).forEach(x => tags.append(el("li", "", str(x))));
    const play = el("span", "play", url ? "Play ▶" : "Coming soon"); if (url) play.append(el("span", "sr-only", " (opens in a new tab)"));
    body.append(tags, play); c.append(body);
    return c;
  }
  function render(k) { grid.replaceChildren(...games.filter(g => k === "all" || g.status === k).map(card)); }
  filters(document.querySelector(".filters"), render); render("all");
})();

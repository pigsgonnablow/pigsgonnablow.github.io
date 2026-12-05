(function () {
  const LABELS = { live: "Live", playable: "Playable", prototype: "Prototype", "coming-soon": "Coming soon" };
  const FALLBACK_COLOR = "#ff9f1c";
  const list = Array.isArray(window.LMNOP_GAMES) ? window.LMNOP_GAMES : [];
  // Forgive typos like "Prototype" or "coming soon"; anything still unknown is shown as a prototype.
  const games = list.filter(g => g && typeof g === "object").map(g => {
    let status = String(g.status || "").trim().toLowerCase().replace(/\s+/g, "-");
    if (!Object.hasOwn(LABELS, status)) { console.warn(`games.js: "${g.title}" has unknown status "${g.status}", showing it as a prototype.`); status = "prototype"; }
    return { ...g, status };
  });
  const FILTERS = [["all", "All"], ["live", "Live"], ["playable", "Playable"], ["prototype", "Prototypes"], ["coming-soon", "Coming soon"]];
  const grid = document.getElementById("grid");
  const bar = document.querySelector(".filters");
  document.getElementById("year").textContent = new Date().getFullYear();

  const str = v => (v == null ? "" : String(v));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  // Only follow http(s) links, so a typo or a "javascript:" url in games.js can never run code.
  function safeUrl(u) {
    if (!u) return null;
    try { const x = new URL(str(u), location.href); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; }
    catch (e) { return null; }
  }

  // Pictures must come from this site (the security policy blocks anything else anyway).
  function safeImage(u) {
    if (!u) return null;
    try { const x = new URL(str(u), location.href); return x.origin === location.origin ? x.href : null; }
    catch (e) { return null; }
  }

  // Only plain hex colors, so a stray value can't smuggle other CSS into the card.
  const safeColor = c => (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(str(c)) ? c : FALLBACK_COLOR);

  function card(g, i) {
    const title = str(g.title).trim() || "Untitled";
    const url = safeUrl(g.url);
    const linked = !!url;
    const c = el(linked ? "a" : "div", "card" + (g.featured ? " featured" : "") + (linked ? "" : " disabled"));
    if (linked) { c.href = url; c.target = "_blank"; c.rel = "noopener"; }
    c.style.setProperty("--accent", safeColor(g.color));
    c.append(el("span", "num", String(i + 1).padStart(2, "0")));
    const art = el("div", "art");
    const initial = () => el("span", "initial", title.charAt(0));
    const src = safeImage(g.image);
    if (src) {
      const img = el("img"); img.alt = ""; img.width = 800; img.height = 500;
      if (i >= 3) img.loading = "lazy"; // the first row is on screen right away, so load it immediately
      img.onerror = () => img.replaceWith(initial()); // a missing picture falls back to the letter tile
      img.src = src;
      art.append(img);
    } else art.append(initial());
    const body = el("div", "body");
    const badge = el("span", "status " + g.status);
    if (g.status === "live") badge.append(el("span", "dot"), LABELS.live); // a pulsing "on air" dot
    else badge.textContent = (g.status === "playable" ? "● " : "◆ ") + LABELS[g.status];
    body.append(badge, el("h3", "", title), el("p", "", str(g.tagline)));
    const tags = el("ul", "tags");
    (Array.isArray(g.tags) ? g.tags : []).forEach(t => tags.append(el("li", "", str(t))));
    const play = el("span", "play", linked ? (g.status === "live" ? "Tune in ▶" : "Press start ▶") : "Coming soon");
    if (linked) play.append(el("span", "sr-only", " (opens in a new tab)"));
    body.append(tags, play);
    c.append(art, body);
    return c;
  }

  // One broken entry in games.js skips that card instead of blanking the whole page.
  function safeCard(g, i) {
    try { return card(g, i); }
    catch (e) { console.error(`games.js: couldn't show "${g.title}"`, e); return null; }
  }

  function render(filter) {
    grid.replaceChildren(...games.filter(g => filter === "all" || g.status === filter).map(safeCard).filter(Boolean));
    bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === filter));
  }

  // Only show filters that have at least one game, and hide the bar until there's something to filter.
  const used = new Set(games.map(g => g.status));
  const shown = FILTERS.filter(([k]) => k === "all" || used.has(k));
  if (shown.length > 2) shown.forEach(([k, label]) => {
    const b = el("button", "chip", label); b.type = "button"; b.dataset.f = k;
    b.addEventListener("click", () => render(k)); bar.append(b);
  });
  render("all");
})();

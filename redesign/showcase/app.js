(function () {
  const { games, el, str, safeUrl, safeColor, art, LABELS } = window.LMNOP;
  const shows = document.getElementById("shows"), jump = document.getElementById("jump");
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 }) : null;
  const list = [...games].sort((a, b) => (b.status === "playable") - (a.status === "playable"));
  list.forEach((g, i) => {
    const url = safeUrl(g.url), color = safeColor(g.color), id = "game-" + (i + 1), n = String(i + 1).padStart(2, "0");
    const s = el("section", "show"); s.id = id; s.style.setProperty("--c", color); s.setAttribute("aria-label", str(g.title));
    const inner = el("div", "show-in");
    const copy = el("div", "copy reveal");
    const meta = el("ul", "meta"); meta.append(el("li", "st " + g.status, LABELS[g.status]));
    (Array.isArray(g.tags) ? g.tags : []).forEach(t => meta.append(el("li", "", str(t))));
    copy.append(el("p", "idx", n), el("h2", "", str(g.title)), el("p", "", str(g.tagline)), meta);
    if (url) { const b = el("a", "btn", "Play " + str(g.title)); b.href = url; b.target = "_blank"; b.rel = "noopener"; b.append(el("span", "", "→"), el("span", "sr-only", " (opens in a new tab)")); copy.append(b); }
    else copy.append(el("p", "idx", "Coming soon"));
    const shot = el("div", "shot reveal"); shot.append(art(g, "art", i < 2));
    inner.append(copy, shot); s.append(inner); shows.append(s);
    if (io) { io.observe(copy); io.observe(shot); } else { copy.classList.add("in"); shot.classList.add("in"); }
    const a = el("a", "", str(g.title)); a.href = "#" + id; a.style.setProperty("--c", color); jump.append(a);
  });
})();

(function () {
  const { games, el, str, safeUrl, safeColor, art, filters, LABELS, reduced } = window.LMNOP;
  const $ = id => document.getElementById(id);

  // Spotlight: playable games first, then the rest. Rotates every 6 seconds until the visitor picks one.
  const spot = [...games].filter(g => safeUrl(g.url)).sort((a, b) => (a.status === "playable" ? -1 : 0) - (b.status === "playable" ? -1 : 0));
  const frame = $("spot-frame"), dots = $("dots"), section = document.querySelector(".spotlight");
  const imgs = spot.map((g, i) => { const a = art(g, "x", true).firstChild; frame.append(a); return a; });
  const ambA = $("amb-a"), ambB = $("amb-b"); let ambFlip = false;
  const dotBtns = spot.map((g, i) => { const b = el("button", "dot"); b.type = "button"; b.setAttribute("aria-label", str(g.title)); b.addEventListener("click", () => { show(i); restart(); }); dots.append(b); return b; });
  let cur = -1, timer = null;
  function show(i) {
    if (i === cur) return; cur = i; const g = spot[i];
    section.classList.add("swap");
    setTimeout(() => {
      $("spot-status").textContent = g.status === "playable" ? "Play now" : LABELS[g.status];
      $("spot-title").textContent = str(g.title);
      $("spot-tagline").textContent = str(g.tagline);
      const t = $("spot-tags"); t.replaceChildren(...(Array.isArray(g.tags) ? g.tags : []).map(x => el("li", "", str(x))));
      const p = $("spot-play"); p.href = safeUrl(g.url);
      document.documentElement.style.setProperty("--accent", safeColor(g.color));
      section.classList.remove("swap");
    }, cur === 0 && !ambA.style.backgroundImage ? 0 : 300);
    imgs.forEach((im, k) => im.classList.toggle("on", k === i));
    dotBtns.forEach((b, k) => b.setAttribute("aria-current", k === i));
    const next = ambFlip ? ambA : ambB, prev = ambFlip ? ambB : ambA; ambFlip = !ambFlip;
    if (imgs[i] && imgs[i].src) next.style.backgroundImage = `url("${imgs[i].src}")`;
    next.classList.add("on"); prev.classList.remove("on");
  }
  function restart() { clearInterval(timer); if (!reduced) timer = setInterval(() => show((cur + 1) % spot.length), 6000); }
  if (spot.length) { show(0); restart(); }

  // Grid with cards that rise in as they scroll into view.
  const grid = $("grid");
  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -40px 0px" }) : null;
  function card(g, i) {
    const url = safeUrl(g.url);
    const c = el(url ? "a" : "div", "card");
    if (url) { c.href = url; c.target = "_blank"; c.rel = "noopener"; }
    c.style.setProperty("--c", safeColor(g.color));
    c.style.transitionDelay = (i % 3) * 80 + "ms";
    const a = art(g, "art", i < 3); a.append(el("span", "badge " + g.status, LABELS[g.status])); c.append(a);
    const body = el("div", "body"); body.append(el("h3", "", str(g.title)), el("p", "", str(g.tagline)));
    const tags = el("ul", "tags"); (Array.isArray(g.tags) ? g.tags : []).forEach(t => tags.append(el("li", "", str(t))));
    body.append(tags, el("span", "play", url ? "Play →" : "Coming soon")); c.append(body);
    if (io) io.observe(c); else c.classList.add("in");
    return c;
  }
  function render(f) { grid.replaceChildren(...games.filter(g => f === "all" || g.status === f).map(card)); }
  filters(document.querySelector(".filters"), render); render("all");
})();

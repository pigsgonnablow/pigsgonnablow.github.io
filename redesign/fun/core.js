// Shared helpers: the same safety rules as the live app.js.
window.LMNOP = (function () {
  const LABELS = { playable: "Playable", prototype: "Prototype", "coming-soon": "Coming soon" };
  const FALLBACK_COLOR = "#ff9f1c";
  const list = Array.isArray(window.LMNOP_GAMES) ? window.LMNOP_GAMES : [];
  const games = list.filter(g => g && typeof g === "object").map(g => {
    let status = String(g.status || "").trim().toLowerCase().replace(/\s+/g, "-");
    if (!Object.hasOwn(LABELS, status)) status = "prototype";
    return { ...g, status };
  });
  const str = v => (v == null ? "" : String(v));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  function safeUrl(u) { if (!u) return null; try { const x = new URL(str(u), location.href); return x.protocol === "https:" || x.protocol === "http:" ? x.href : null; } catch (e) { return null; } }
  function safeImage(u) { if (!u) return null; try { const x = new URL(str(u), (document.querySelector("script[src$=\"games.js\"]") || {}).src || location.href); return x.origin === location.origin ? x.href : null; } catch (e) { return null; } }
  const safeColor = c => (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(str(c)) ? c : FALLBACK_COLOR);
  function art(g, cls, eager) {
    const box = el("div", cls || "art");
    const title = str(g.title).trim() || "Untitled";
    const initial = () => el("span", "initial", title.charAt(0));
    const src = safeImage(g.image);
    if (src) { const img = el("img"); img.alt = ""; img.width = 800; img.height = 500; if (!eager) img.loading = "lazy"; img.onerror = () => img.replaceWith(initial()); img.src = src; box.append(img); }
    else box.append(initial());
    return box;
  }
  function filters(bar, onPick, labels) {
    const F = [["all", "All"], ["playable", "Playable"], ["prototype", "Prototypes"], ["coming-soon", "Coming soon"]];
    const used = new Set(games.map(g => g.status));
    const shown = F.filter(([k]) => k === "all" || used.has(k));
    if (shown.length > 2) shown.forEach(([k, label]) => {
      const b = el("button", "chip", label); b.type = "button"; b.dataset.f = k;
      b.addEventListener("click", () => { onPick(k); sync(k); }); bar.append(b);
    });
    function sync(k) { bar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === k)); }
    sync("all");
  }
  const y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { LABELS, games, str, el, safeUrl, safeColor, art, filters, reduced };
})();

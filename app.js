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

  // Our games on other sites (browsers keep sign-ins per site). Opening one while signed in here takes the sign-in along:
  // the account backend makes a one-time code (create_account_handoff, in the Pigs Gonna Blow repo) and the game,
  // opened with #lmnop_handoff=<code>, trades it for a sign-in to the same account. Signed out, or anything failing,
  // just opens the game as before.
  const SIGN_IN_HOSTS = ["www.pigsgonnablow.com", "pigsgonnablow.com"];
  const carriesSignIn = u => { try { const x = new URL(u); return x.protocol === "https:" && SIGN_IN_HOSTS.includes(x.host); } catch (e) { return false; } };
  function openSignedIn(e, url) {
    const acct = window.LMNOP_ACCOUNT;
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // a new-tab click keeps its own way
    if (!acct || !acct.client || !acct.signedIn || !acct.signedIn()) return;
    e.preventDefault();
    const w = window.open("about:blank", "_blank"); // now, inside the click, so the browser doesn't block it
    const go = href => { if (w) { try { w.opener = null; } catch (x) {} w.location.href = href; } else location.href = href; };
    const slow = new Promise(res => setTimeout(() => res(null), 4000));
    Promise.race([acct.client.rpc("create_account_handoff").then(r => (r && !r.error && typeof r.data === "string" ? r.data : null)), slow])
      .catch(() => null)
      .then(code => go(code && /^[0-9a-f]{64}$/.test(code) ? url.split("#")[0] + "#lmnop_handoff=" + code : url));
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
    // Counted as play_<id> (account.js's usage counts), dashes made underscores; a game without an id isn't counted.
    const id = str(g.id).toLowerCase().replace(/-/g, "_");
    if (linked && /^[a-z0-9_]{1,24}$/.test(id)) c.dataset.use = "play_" + id;
    if (linked && carriesSignIn(url)) c.addEventListener("click", e => openSignedIn(e, url));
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
    // The game's own lettering in place of the title text, when it has some (the title stays as its alt text).
    const h3 = el("h3", "", title);
    const mark = safeImage(g.wordmark);
    if (mark) {
      const img = el("img"); img.alt = title; img.className = "wordmark";
      img.onerror = () => { h3.textContent = title; }; // a missing wordmark falls back to the title text
      img.src = mark;
      h3.replaceChildren(img);
    }
    body.append(badge, h3, el("p", "", str(g.tagline)));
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
    b.dataset.use = "filter_" + (k === "coming-soon" ? "soon" : k); // counted by account.js
    b.addEventListener("click", () => render(k)); bar.append(b);
  });
  render("all");
})();

// The LMNOP Games store: one store for every game. The store page (lmnop.games/store/) shows it in the page, and any
// game opens it over itself, filtered to its own items:
//
//   <script src="https://lmnop.games/vendor/supabase.js"></script>   (or the game's own copy of supabase-js)
//   <script src="https://lmnop.games/store.js"></script>
//   LMNOP.store.open({ game: "bandwick" })            show the store over the game
//   LMNOP.store.owned("bandwick")                    -> Promise of the player's item ids, like ["lantern"]
//   LMNOP.store.resume({ game: "bandwick" })         on load: back from paying? opens the store to say how it went
//
// Options for open, mount and resume: game (only that game's items), gameTitle and gameColor (its name and hex color, when the page has
// no games.js), title, client (a supabase-js client already signed in
// to the LMNOP Games account; games on lmnop.games can leave it out), onSignIn (called when a signed-out player taps
// Buy), onPurchase(item) (called when a purchase goes through), onCheckout(item) (called as a player heads to
// checkout), onClose, returnTo (the page Stripe sends the buyer back
// to; it must be on lmnop.games or pigsgonnablow.com, default: this page).
//
// The catalog and purchases are in the LMNOP account backend (store_items, store_purchases, the store-checkout
// function; see the pigsgonnablow repo). Payment happens on Stripe's own page. Every failure ends with a message in the
// store, never a broken game. Built with createElement and textContent only: the hub's pages turn on Trusted Types.
(function () {
  "use strict";
  if (window.LMNOP && window.LMNOP.store) return;
  const SUPABASE_URL = "https://ljnshaoruygijgtcokwv.supabase.co";
  const SUPABASE_KEY = "sb_publishable_N0dbDj1DwnHrluNRyDE6TQ_ReKaYogG"; // public by design
  const me = document.currentScript;
  const BASE = new URL(".", (me && me.src) || "https://lmnop.games/store.js").href; // where store.css and pictures live
  const STORE_PAGE = new URL("store/", BASE).href;
  const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
  const SLUG = /^[a-z0-9-]{1,48}$/;
  const PARAMS = ["checkout", "session", "game", "item"];

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = String(text); return n; };
  const price = c => "$" + (c / 100).toFixed(2);
  const safeColor = c => (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(c || "")) ? c : "#3ef0ff");
  const picture = p => (typeof p === "string" && /^assets\/store\/[a-z0-9-]+\/[A-Za-z0-9._-]+\.(png|jpg|webp)$/.test(p) ? new URL(p, BASE).href : null);

  // ---------- the account ----------
  let ownClient = null;
  function clientFor(opts) {
    if (opts && opts.client) return opts.client;
    if (window.LMNOP_ACCOUNT && window.LMNOP_ACCOUNT.client) return window.LMNOP_ACCOUNT.client; // the hub's sign-in
    if (!ownClient && window.supabase && window.supabase.createClient) {
      try { ownClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY); } catch (e) { console.error("[store]", e); }
    }
    return ownClient;
  }
  async function signedIn(sb) {
    try { const { data } = await sb.auth.getSession(); return (data && data.session) || null; } catch (e) { return null; }
  }

  // The games' names and colors, from the hub's games.js (each entry's `id` is the store's game id).
  function gameInfo(id, opts) {
    const list = (opts && opts.games) || window.LMNOP_GAMES || [];
    const g = Array.isArray(list) ? list.find(x => x && x.id === id) : null;
    return { title: (g && g.title) || (opts && opts.gameTitle) || id.replace(/-/g, " "), color: safeColor((g && g.color) || (opts && opts.gameColor)) };
  }

  // ---------- the backend ----------
  async function owned(game, opts) {
    const sb = clientFor(opts || {});
    if (!sb || !(await signedIn(sb))) return [];
    const { data, error } = await sb.rpc("store_owned", { p_game: game || null });
    if (error) { console.error("[store] owned:", error.message); return []; }
    return (data || []).map(r => (typeof r === "string" ? r : r && (r.store_owned || r.item_id))).filter(Boolean);
  }

  async function items(sb, game) {
    let q = sb.from("store_items").select("game,item_id,name,blurb,image,price_cents,stripe_price_id").eq("active", true);
    if (game) q = q.eq("game", game);
    const { data, error } = await q.order("game").order("sort_order");
    if (error) throw error;
    return data || [];
  }

  // Back from Stripe? Reads the checkout=... params this store added, takes them off the address, and for a payment asks
  // the backend to grant it now instead of waiting on Stripe's webhook. null when there's nothing to finish.
  const pending = () => { const p = new URLSearchParams(location.search).get("checkout"); return p === "done" || p === "cancel"; };
  async function finish(opts) {
    const q = new URLSearchParams(location.search);
    const what = q.get("checkout"), session = q.get("session") || "", game = q.get("game") || "", item = q.get("item") || "";
    if (what !== "done" && what !== "cancel") return null;
    for (const k of PARAMS) q.delete(k);
    const rest = q.toString();
    history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    const r = { status: what === "cancel" ? "cancel" : "pending", game: SLUG.test(game) ? game : "", item: SLUG.test(item) ? item : "" };
    if (what === "cancel" || !SESSION.test(session)) return r;
    const sb = clientFor(opts || {});
    if (!sb) return r;
    try {
      const { data, error } = await sb.functions.invoke("store-checkout", { body: { confirm: session } });
      if (error) { console.error("[store] confirm:", error); return r; }
      if (data && data.status) r.status = data.status;
    } catch (e) { console.error("[store] confirm:", e); }
    return r;
  }

  // ---------- the store itself ----------
  // Shows the store inside `host` (its own shadow root, so a game's styles and the store's never mix). Returns
  // { refresh, destroy }.
  function mount(host, opts) {
    opts = opts || {};
    const root = host.shadowRoot || host.attachShadow({ mode: "open" });
    const css = el("link"); css.rel = "stylesheet"; css.href = BASE + "store.css";
    const wrap = el("div", "store" + (opts.overlay ? " overlay" : ""));
    wrap.hidden = true; css.onload = css.onerror = () => { wrap.hidden = false; };
    root.replaceChildren(css, wrap);

    const head = el("div", "head");
    const title = el("h2", "", opts.title || (opts.game ? gameInfo(opts.game, opts).title + " store" : "Store"));
    title.id = "storeTitle";
    if (opts.game) wrap.style.setProperty("--accent", gameInfo(opts.game, opts).color);
    head.append(title);
    const filters = el("div", "filters"); filters.setAttribute("role", "group"); filters.setAttribute("aria-label", "Filter by game");
    head.append(filters);
    if (opts.overlay) {
      const x = el("button", "x", "\u00d7"); x.type = "button"; x.setAttribute("aria-label", "Close the store");
      x.addEventListener("click", () => opts.onClose && opts.onClose());
      head.append(x);
    }
    const note = el("p", "note", opts.overlay ? "Your LMNOP Games account works in every game. Payment is by Stripe." : "");
    note.hidden = !opts.overlay;
    const msg = el("p", "msg"); msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite"); msg.hidden = true;
    const body = el("div", "body");
    const panel = el("div", "panel");
    panel.append(head, msg, body, note);
    wrap.append(panel);

    const say = (t, kind) => { msg.textContent = t || ""; msg.className = "msg" + (kind ? " " + kind : ""); msg.hidden = !t; };
    let sb = null, list = [], mine = new Set(), session = null, filter = "all", busy = false, gen = 0, alive = true;

    function card(it) {
      const g = gameInfo(it.game, opts);
      const c = el("article", "item"); c.style.setProperty("--accent", g.color);
      const art = el("div", "art");
      const src = picture(it.image);
      const letter = () => el("span", "initial", (it.name || "?").charAt(0));
      if (src) { const img = el("img"); img.alt = ""; img.loading = "lazy"; img.onerror = () => img.replaceWith(letter()); img.src = src; art.append(img); }
      else art.append(letter());
      const info = el("div", "info");
      info.append(el("h4", "", it.name));
      if (it.blurb) info.append(el("p", "", it.blurb));
      const foot = el("div", "foot");
      const have = mine.has(it.item_id);
      foot.append(el("span", "price", have ? "" : price(it.price_cents)));
      const b = el("button", "buy"); b.type = "button";
      if (have) { b.textContent = "\u2713 Yours"; b.disabled = true; b.className = "buy owned"; }
      else if (!it.stripe_price_id) { b.textContent = "Coming soon"; b.disabled = true; }
      else if (!session) { b.textContent = "Sign in to buy"; b.dataset.use = "buy_signin"; b.addEventListener("click", () => signIn()); }
      else { b.textContent = "Buy"; b.dataset.use = "buy"; b.disabled = busy; b.addEventListener("click", () => buy(it, b)); }
      b.setAttribute("aria-label", `${b.textContent}: ${it.name}`);
      foot.append(b);
      info.append(foot);
      c.append(art, info);
      return c;
    }

    function draw() {
      const games = [...new Set(list.map(i => i.game))];
      filters.replaceChildren();
      if (!opts.game && games.length > 1) {
        for (const id of ["all", ...games]) {
          const b = el("button", "chip", id === "all" ? "All" : gameInfo(id, opts).title); b.type = "button"; b.dataset.use = "store_tab"; // counted by account.js
          b.setAttribute("aria-pressed", String(filter === id));
          b.addEventListener("click", () => { filter = id; draw(); });
          filters.append(b);
        }
      }
      body.replaceChildren();
      for (const id of games) {
        if (filter !== "all" && filter !== id) continue;
        const sec = el("section", "game");
        if (!opts.game) { const h = el("h3", "", gameInfo(id, opts).title); h.style.setProperty("--accent", gameInfo(id, opts).color); sec.append(h); }
        const grid = el("div", "grid");
        for (const it of list.filter(i => i.game === id)) { try { grid.append(card(it)); } catch (e) { console.error("[store] item", it.item_id, e); } }
        sec.append(grid);
        body.append(sec);
      }
    }

    function signIn() {
      if (opts.onSignIn) return opts.onSignIn();
      if (window.LMNOP_ACCOUNT && window.LMNOP_ACCOUNT.signIn) return window.LMNOP_ACCOUNT.signIn();
      location.href = STORE_PAGE;
    }

    async function buy(it, b) {
      if (opts.onCheckout) try { opts.onCheckout({ game: it.game, item: it.item_id }); } catch (e) {} // stats must never block a purchase
      busy = true; draw(); say("Opening checkout\u2026");
      const back = new URL(opts.returnTo || location.href, location.href);
      for (const k of PARAMS) back.searchParams.delete(k);
      try {
        const { data, error } = await sb.functions.invoke("store-checkout", { body: { game: it.game, item: it.item_id, return_to: back.href } });
        let code = data && data.code;
        if (error && error.context && typeof error.context.json === "function") { try { code = (await error.context.json()).code; } catch (e) {} }
        if (!error && data && typeof data.url === "string" && data.url.startsWith("https://checkout.stripe.com/")) { location.href = data.url; return; }
        console.error("[store] checkout:", error || data);
        busy = false;
        if (code === "owned") { mine.add(it.item_id); draw(); return say("You already own that.", "ok"); }
        if (code === "signed_out") { session = null; draw(); return say("Sign in again to buy.", "err"); }
        if (code === "not_for_sale") { draw(); return say("That isn't for sale right now.", "err"); }
        draw(); say("Couldn\u2019t open checkout. Try again in a moment.", "err");
      } catch (e) {
        console.error("[store] checkout:", e);
        busy = false; draw(); say("Couldn\u2019t reach the store. Check your connection and try again.", "err");
      }
    }

    async function refresh() {
      const my = ++gen;
      sb = clientFor(opts);
      if (!sb) { body.replaceChildren(); return say("The store couldn\u2019t load. Try reloading the page.", "err"); }
      if (!list.length) body.replaceChildren(el("p", "empty", "Loading\u2026"));
      try {
        session = await signedIn(sb);
        // A network that never answers ends in the message below, not "Loading..." forever.
        const slow = new Promise((_, no) => setTimeout(() => no(new Error("timed out")), 20e3));
        const [rows, have] = await Promise.race([Promise.all([items(sb, opts.game), session ? owned(opts.game, { client: sb }) : []]), slow]);
        if (my !== gen || !alive) return;
        list = rows; mine = new Set(have);
        if (!list.length) { body.replaceChildren(el("p", "empty", "Nothing for sale here yet. Check back soon.")); filters.replaceChildren(); return; }
        draw();
      } catch (e) {
        if (my !== gen || !alive) return;
        console.error("[store] load:", e);
        body.replaceChildren(el("p", "empty", "The store opens soon. Check back later."));
      }
    }

    let unsub = null;
    try { const c = clientFor(opts); if (c) unsub = c.auth.onAuthStateChange(() => { if (alive) setTimeout(refresh, 0); }).data.subscription; } catch (e) {}

    (async () => {
      const r = await finish(opts);
      if (r) {
        const it = () => list.find(i => i.game === r.game && i.item_id === r.item);
        await refresh();
        const name = (it() && it().name) || "Your item";
        if (r.status === "granted" || r.status === "already") { say(`Thanks! ${name} is yours.`, "ok"); if (opts.onPurchase) try { opts.onPurchase({ game: r.game, item: r.item }); } catch (e) {} }
        else if (r.status === "duplicate") say(`You already owned ${name}, so that payment is being refunded.`, "ok");
        else if (r.status === "revoked") say("That payment was refunded, so the item isn\u2019t yours.", "err");
        else if (r.status === "cancel") say("Checkout canceled. You weren\u2019t charged.");
        else say(`Payment received. ${name} shows up here as soon as the payment clears.`, "ok");
      } else await refresh();
    })();

    return { refresh, destroy() { alive = false; try { unsub && unsub.unsubscribe(); } catch (e) {} root.replaceChildren(); } };
  }

  // The store over the page, as a modal: Escape, the x or a tap outside closes it.
  let current = null;
  function open(opts) {
    opts = Object.assign({}, opts);
    if (current) current.close();
    const host = el("div"); host.setAttribute("role", "dialog"); host.setAttribute("aria-modal", "true"); host.setAttribute("aria-label", "Store");
    host.style.cssText = "position:fixed;inset:0;z-index:2147483000;";
    const before = document.activeElement, userClose = opts.onClose;
    let shown = null;
    const close = () => {
      if (!shown) return;
      shown.destroy(); host.remove(); document.removeEventListener("keydown", onKey, true); shown = null; current = null;
      try { before && before.focus && before.focus(); } catch (e) {}
      if (userClose) try { userClose(); } catch (e) {}
    };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    opts.overlay = true; opts.onClose = close;
    document.body.append(host);
    shown = mount(host, opts);
    host.shadowRoot.addEventListener("click", e => { if (e.target && e.target.classList && e.target.classList.contains("overlay")) close(); }); // the backdrop
    document.addEventListener("keydown", onKey, true);
    setTimeout(() => { const x = host.shadowRoot.querySelector(".x"); if (x) x.focus(); }, 50);
    current = { close, refresh: () => shown && shown.refresh() };
    return current;
  }

  // On a game's load: back from paying (or from canceling)? Open the store to say how it went.
  function resume(opts) { return pending() ? open(opts) : null; }

  window.LMNOP = window.LMNOP || {};
  window.LMNOP.store = { open, mount, owned, resume, finish, pending };
})();

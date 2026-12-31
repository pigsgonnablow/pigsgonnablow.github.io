// The sign-in dialog (account.js, in the markup bar.js builds): Continue with Google has to be there whenever the sign-in form is.
// The page, the sign-in library, Google and Cloudflare are stand-ins. Nothing to install.
// Run it with: node --test .github/tests/account.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = name => fs.readFileSync(path.join(__dirname, "..", "..", name), "utf8");
const settle = () => new Promise(r => setTimeout(r, 20));

// Just enough of a page's elements for the two scripts.
class El {
  constructor(tag) { Object.assign(this, { tag, attrs: {}, dataset: {}, kids: [], heard: {}, hidden: false, open: false, checked: false, value: "", text: "" }); this.classList = { add() {}, toggle() {} }; }
  setAttribute(k, v) {
    this.attrs[k] = v;
    if (k === "hidden") this.hidden = true;
    if (k === "id") this.id = v;
    if (k.startsWith("data-")) this.dataset[k.slice(5).replace(/-(.)/g, (_, c) => c.toUpperCase())] = v;
  }
  getAttribute(k) { return this.attrs[k] ?? null; }
  append(...kids) { for (const k of kids) if (k instanceof El) { k.parent = this; this.kids.push(k); } }
  replaceChildren(...kids) { this.kids = []; this.append(...kids); }
  all() { return this.kids.flatMap(k => [k, ...k.all()]); }
  querySelectorAll(sel) { return this.all().filter(e => (sel === "[data-pane]" ? e.dataset.pane : e.tag === "button" && e.attrs.type === "submit")); }
  addEventListener(kind, fn) { (this.heard[kind] ??= []).push(fn); }
  fire(kind) { for (const fn of this.heard[kind] ?? []) fn({ target: this, preventDefault() {} }); }
  click() { this.fire("click"); }
  showModal() { if (this.open) throw new Error("open already"); this.open = true; }
  close() { this.open = false; }
  focus() {}
  remove() {}
  set textContent(t) { this.text = t; }
  get textContent() { return this.text; }
  // (Only what's on the screen has a width.)
  get clientWidth() { for (let e = this; e; e = e.parent) if (e.hidden || (e.tag === "dialog" && !e.open)) return 0; return 330; }
}

// A game's page, opened by `who` (an email, or null: signed out). google: whether its script can be had. hash: the address's.
// stuck: signing out can't be done just now, and he's still signed in.
async function open({ who = null, google = true, hash = "", stuck = false } = {}) {
  const page = { google, widths: [], loads: [] };
  const body = new El("body"), nav = new El("nav"), listeners = [], store = new Map();
  nav.setAttribute("id", "lmnopBar"); body.append(nav);
  const session = email => (email ? { user: { email } } : null);
  // (Signing in or out, in this tab or another: the library tells everyone who's listening.)
  page.became = email => { who = email; for (const fn of listeners) fn(email ? "SIGNED_IN" : "SIGNED_OUT", session(email)); };
  const client = { auth: {
    onAuthStateChange: fn => { listeners.push(fn); },
    getSession: async () => ({ data: { session: session(who) } }),
    signOut: async () => { if (stuck) return { error: new Error("Failed to fetch") }; page.became(null); return { error: null }; },
    signInWithIdToken: async () => { page.became("gail@example.com"); return { data: { session: session(who) } }; },
  } };
  const head = new El("head");
  head.append = s => {
    page.loads.push(s.src);
    queueMicrotask(() => {
      if (s.src.includes("google")) {
        if (!page.google) return s.onerror();
        sandbox.google = { accounts: { id: { initialize: o => { page.answer = o.callback; }, renderButton: (el, o) => { el.textContent = "Continue with Google"; page.widths.push(o.width); } } } };
      } else sandbox.turnstile = { render: () => 1, reset() {} };
      s.onload();
    });
  };
  const all = () => [nav, ...body.all()];
  const location = { hash, search: "", pathname: "/game/", origin: "https://lmnop.games", hostname: "game.test" };
  const sandbox = {
    document: { body, head, createElement: tag => new El(tag), getElementById: id => all().find(e => e.id === id) ?? null, addEventListener() {}, visibilityState: "visible", currentScript: { dataset: {} } },
    location, history: { replaceState: () => { location.hash = ""; } }, navigator: { doNotTrack: "1" }, crypto: globalThis.crypto, URLSearchParams, TextEncoder,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    addEventListener() {}, setInterval: () => 0, setTimeout, clearTimeout, console: { error() {} }, LMNOP_ACCOUNT_CLIENT: client,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source("account.js"), sandbox);
  vm.runInContext(source("bar.js"), sandbox);
  await settle();
  page.el = id => sandbox.document.getElementById(id);
  page.press = async id => { page.el(id).click(); await settle(); };
  page.pane = () => page.el("acctDlg").querySelectorAll("[data-pane]").filter(p => !p.hidden).map(p => p.dataset.pane).join();
  page.hasGoogle = () => page.pane() === "email" && !page.el("acctGoogleWrap").hidden && page.el("acctGoogle").textContent === "Continue with Google";
  return page;
}

test("opened signed out, Google is there; it isn't loaded till then, nor for someone signed in", async () => {
  const p = await open();
  assert.deepEqual(p.loads, []);
  await p.press("acctBtn");
  assert.ok(p.hasGoogle());
  const signedIn = await open({ who: "ann@example.com" });
  await signedIn.press("acctBtn");
  assert.equal(signedIn.pane(), "in");
  assert.deepEqual(signedIn.loads, []);
});

test("signed out of in the open dialog, the form that comes up has Google in it", async () => {
  const p = await open({ who: "ann@example.com" });
  await p.press("acctBtn");
  await p.press("acctOut");
  assert.ok(p.hasGoogle());
});

test("signed out of in another tab with the dialog open: the same", async () => {
  const p = await open({ who: "ann@example.com" });
  await p.press("acctBtn");
  p.became(null);
  await settle();
  assert.ok(p.hasGoogle());
  assert.equal(p.loads.filter(s => s.includes("google")).length, 1, "loaded once");
});

test("the dialog that opens by itself, over a link that's expired, has Google in it", async () => {
  const p = await open({ hash: "#error=access_denied&error_code=otp_expired" });
  assert.ok(p.el("acctDlg").open);
  assert.match(p.el("acctMsg").textContent, /expired/);
  assert.ok(p.hasGoogle());
});

test("Google blocked: the email form is there without it, and it's tried again the next time the dialog opens", async () => {
  const p = await open({ google: false });
  await p.press("acctBtn");
  assert.equal(p.pane(), "email");
  assert.ok(!p.hasGoogle());
  p.google = true;
  await p.press("acctClose");
  await p.press("acctBtn");
  assert.ok(p.hasGoogle());
});

test("in with Google and out again: the button's as wide as it was", async () => {
  const p = await open();
  await p.press("acctBtn");
  await p.answer({ credential: "x" });
  await p.press("acctOut");
  assert.ok(p.hasGoogle());
  assert.deepEqual([...new Set(p.widths)], [330]);
});

test("signing out that couldn't be done says so, and doesn't show him signed out", async () => {
  const p = await open({ who: "ann@example.com", stuck: true });
  await p.press("acctBtn");
  await p.press("acctOut");
  assert.equal(p.pane(), "in");
  assert.match(p.el("acctMsg").textContent, /Couldn’t sign out/);
});

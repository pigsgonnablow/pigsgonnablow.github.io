// LMNOP Games account: the "Sign in" button at the top right and its dialog.
// Same account as Pigs Gonna Blow (one Supabase project). Entering an email creates the account or signs in to it:
// Supabase emails a link and a 6-digit code, no password. Every failure ends signed out with a message, never a
// broken page: the games list works whatever happens here.
(function () {
  const SUPABASE_URL = "https://ljnshaoruygijgtcokwv.supabase.co";
  const SUPABASE_KEY = "sb_publishable_N0dbDj1DwnHrluNRyDE6TQ_ReKaYogG"; // public by design
  const TURNSTILE_KEY = "0x4AAAAAAGZ8aKUfrxVESyl0"; // Cloudflare Turnstile, public; the secret lives only in Supabase
  const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  const LINK_WAIT = "lmnop.linkWait";
  // "Continue with Google": LMNOP Games' own Google sign-in app (its Web client ID, public by design), so Google's screen
  // says LMNOP Games. Leave it empty and there's no Google button. The same ID must be listed in Supabase's Google
  // provider (Client IDs), after the one Supabase's own Google flow uses.
  const GOOGLE_CLIENT_ID = "34318794181-t36mi3n9qah79vms851v7jvsgjlf09ga.apps.googleusercontent.com";
  const GSI_SRC = "https://accounts.google.com/gsi/client";

  // mount() runs the button and dialog, once per page. The hub and the store pages carry the markup, so it runs on its
  // own there (at the bottom). A game calls it through bar.js, which builds the same markup into the LMNOP Games bar.
  // opts.client: a supabase-js client the page already has (a game on another site), so the page has one sign-in.
  // opts.redirect: where the email's link lands (this page by default).
  let mounted = null;
  function mount(opts) {
  opts = opts || {};
  if (mounted) return mounted;
  const $ = id => document.getElementById(id);
  const btn = $("acctBtn"), dlg = $("acctDlg");
  if (!btn || !dlg) return null;
  mounted = {};
  // A game with a minimum age (bar.js's data-min-age) has an "I'm 13 or older" box in the dialog. Until it's ticked,
  // the email isn't sent and the Google button can't be pressed.
  const age = $("acctAge");
  if (age) age.addEventListener("change", () => { if (age.checked && msgErr) say(""); else draw(); });

  const emailOk = e => typeof e === "string" && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const codeOk = c => /^\d{6,10}$/.test(c);

  // Supabase's error text, in words a player can act on.
  function authMsg(err) {
    const m = String((err && err.message) || err || "");
    if (/expired|invalid/i.test(m) && /token|otp|code/i.test(m)) return "That code didn’t work. Check it, or send a new email.";
    const wait = /after (\d+) seconds?/i.exec(m); if (wait) return `Please wait ${wait[1]} seconds before sending another email.`;
    if (/rate limit/i.test(m)) return "Too many sign-in emails just now. Try again in a little while.";
    if (/fetch|network|load failed/i.test(m)) return "Couldn’t reach the sign-in service. Check your connection and try again.";
    if (/captcha/i.test(m)) return "The “not a robot” check didn’t go through. Try again.";
    return m ? `Sign-in failed: ${m}` : "Sign-in failed. Try again.";
  }

  // What a sign-in link that didn't work left after '#' (#error=…&error_code=otp_expired…), as a message.
  function linkError(hash) {
    const h = new URLSearchParams(String(hash || "").replace(/^#/, ""));
    if (!h.has("error") && !h.has("error_code")) return null;
    return h.get("error_code") === "otp_expired" ? "That sign-in link has expired or was already used. Send a new one."
      : "That sign-in link didn’t work. Send a new one.";
  }
  const hasLinkHash = hash => /(^#|&)(access_token|refresh_token|error|error_code)=/.test(String(hash || ""));

  // A sign-in link is only taken in the browser that asked for it. Otherwise anyone could send a link carrying their own
  // account's session and quietly sign whoever opens it into that account. The 6-digit code works on any device.
  const linkExpected = () => { try { return Date.now() - (+localStorage.getItem(LINK_WAIT) || 0) < 6 * 3600e3; } catch (e) { return false; } };
  // Supabase also takes tokens from the query string (?access_token=…), which a real link never uses: always drop those.
  const q = new URLSearchParams(location.search);
  const inQuery = ["access_token", "refresh_token"].some(k => q.has(k));
  if (inQuery) {
    for (const k of ["access_token", "refresh_token", "expires_in", "expires_at", "token_type", "provider_token", "provider_refresh_token", "type"]) q.delete(k);
    const rest = q.toString();
    history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
  }
  const foreign = inQuery || (/(^#|&)access_token=/.test(location.hash) && !linkExpected());
  if (foreign) history.replaceState(null, "", location.pathname + location.search); // before Supabase can read it
  const hashMsg = foreign ? "That sign-in link wasn’t opened in the browser that asked for it, so it wasn’t used. Enter the 6-digit code from the same email instead, or ask for a new one here."
    : linkError(location.hash);
  const tidy = () => { if (hasLinkHash(location.hash)) history.replaceState(null, "", location.pathname + location.search); };

  // Cloudflare Turnstile in front of "send the email": Supabase checks the token before it sends anything. It loads
  // only when the dialog first opens, and stays invisible unless Cloudflare wants a tick in a box.
  // The page's Trusted Types rule only lets this one script address through.
  let ttPolicy = null;
  try { if (window.trustedTypes) ttPolicy = trustedTypes.createPolicy("lmnop", { createScriptURL: u => { if (u === TURNSTILE_SRC || u === GSI_SRC) return u; throw new TypeError("blocked script: " + u); } }); }
  catch (e) { console.error("[account] trusted types:", e); }

  let captcha = null, asking = false;
  function makeCaptcha(ts, el) {
    let token = "", failed = false, spent = false; const waiting = [];
    const settle = () => { for (const w of waiting.splice(0)) w(); };
    const id = ts.render(el, { sitekey: TURNSTILE_KEY, action: "signin", appearance: "interaction-only", size: "flexible", theme: "dark",
      "before-interactive-callback": () => { asking = true; draw(); }, "after-interactive-callback": () => { asking = false; draw(); },
      callback: t => { token = t; failed = false; settle(); },
      "expired-callback": () => { token = ""; },
      "error-callback": () => { token = ""; failed = true; settle(); return true; } });
    return {
      // A token works once: each send takes the current one, and the next send asks for a fresh one.
      async take(ms = 60e3) {
        if (spent) { spent = false; token = ""; failed = false; try { ts.reset(id); } catch (e) { console.error("[account] captcha reset:", e); } }
        if (!token && !failed) await new Promise(res => { const t = setTimeout(res, ms); waiting.push(() => { clearTimeout(t); res(); }); });
        const t = token, f = failed; token = ""; failed = false;
        if (t || f) spent = true;
        return t ? { token: t } : { error: f ? "The “not a robot” check didn’t work. Try again, or reload the page."
          : "The “not a robot” check is taking a while. If a box appeared, tick it, then send again." };
      },
    };
  }
  const loadCaptcha = () => captcha || (captcha = new Promise(res => {
    const s = document.createElement("script"); s.async = true;
    try { s.src = ttPolicy ? ttPolicy.createScriptURL(TURNSTILE_SRC) : TURNSTILE_SRC; } catch (e) { console.error("[account]", e); captcha = null; return res(null); }
    s.onload = () => { try { res(makeCaptcha(window.turnstile, $("acctCaptcha"))); } catch (e) { console.error("[account] captcha:", e); captcha = null; res(null); } };
    s.onerror = () => { s.remove(); captcha = null; res(null); }; // try again next time
    document.head.append(s);
  }));

  // Google's button, loaded when the dialog first opens (so Google never sees anyone who doesn't sign in). Google signs
  // the player in and hands back an ID token; Supabase checks it and signs in to the account with that email, the same
  // account an email sign-in gives. A fresh nonce per try stops a token from one try being replayed.
  let google = null;
  const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, "0")).join("");
  async function googleNonce() {
    const raw = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
    return { raw, hashed: hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))) };
  }
  const loadGoogle = () => google || (google = new Promise(res => {
    const s = document.createElement("script"); s.async = true;
    try { s.src = ttPolicy ? ttPolicy.createScriptURL(GSI_SRC) : GSI_SRC; } catch (e) { console.error("[account]", e); google = null; return res(false); }
    s.onload = async () => { try { await setUpGoogle(); res(true); } catch (e) { console.error("[account] google:", e); google = null; res(false); } };
    s.onerror = () => { s.remove(); google = null; res(false); };
    document.head.append(s);
  }));
  let nonce = null;
  async function setUpGoogle() {
    nonce = await googleNonce();
    window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, nonce: nonce.hashed, callback: onGoogle, context: "signin", ux_mode: "popup", itp_support: true });
    const el = $("acctGoogle");
    $("acctGoogleWrap").hidden = false; // shown first, so the button can be sized to the form's width
    window.google.accounts.id.renderButton(el, { type: "standard", theme: "filled_black", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "center", width: Math.max(200, Math.min(400, el.clientWidth || 280)) });
  }
  async function onGoogle(resp) {
    if (!sb) return say("Sign-in is unavailable right now.", true);
    const used = nonce;
    busy = true; say("Signing in with Google…");
    let err = null;
    try {
      const { data, error } = await sb.auth.signInWithIdToken({ provider: "google", token: resp && resp.credential, nonce: used && used.raw });
      if (error) err = authMsg(error); else if (data && data.session) session = data.session;
    } catch (e) { err = authMsg(e); }
    busy = false;
    try { await setUpGoogle(); } catch (e) { console.error("[account] google:", e); } // a new nonce for the next try
    if (err) return say(err, true);
    say("You’re signed in.");
  }

  // ---------- the dialog ----------
  let sb = null, session = null, ready = false, unavailable = false;
  let step = "email", sentTo = "", resendAt = 0, busy = false, msg = "", msgErr = false;
  const say = (t, err) => { msg = t || ""; msgErr = !!err; draw(); };

  function draw() {
    const email = (session && session.user && session.user.email) || "";
    if (age) { const w = $("acctGoogleWrap"); w.inert = !age.checked; w.classList.toggle("locked", !age.checked); }
    btn.hidden = false;
    btn.classList.toggle("me", !!session);
    btn.textContent = unavailable ? "Sign-in unavailable" : session ? (email[0] || "?").toUpperCase() : "Sign in";
    btn.setAttribute("aria-label", session ? `Account (signed in as ${email})` : btn.textContent);
    btn.title = unavailable ? "The sign-in service couldn’t be reached. The games work as usual." : email;
    const pane = session ? "in" : step;
    for (const p of dlg.querySelectorAll("[data-pane]")) p.hidden = p.dataset.pane !== pane;
    $("acctCaptcha").hidden = !!session || (step !== "email" && !asking);
    $("acctWho").textContent = email; $("acctSentTo").textContent = sentTo;
    const ask = asking && !session, shown = ask ? "Tick “Verify you are human” above to send the sign-in email." : msg;
    $("acctMsg").textContent = shown; $("acctMsg").classList.toggle("err", !ask && msgErr); $("acctMsg").hidden = !shown;
    for (const b of dlg.querySelectorAll("button[type=submit]")) b.disabled = busy;
    const wait = Math.ceil((resendAt - Date.now()) / 1000);
    $("acctResend").disabled = busy || wait > 0; $("acctResend").textContent = wait > 0 ? `Send again (${wait} s)` : "Send again";
  }
  setInterval(() => { if (dlg.open && step === "code" && !session) draw(); }, 1000);

  btn.addEventListener("click", () => {
    if (unavailable) return;
    if (!session) { loadCaptcha(); if (GOOGLE_CLIENT_ID) loadGoogle(); }
    if (!dlg.open) { if (!session && !msgErr) msg = ""; draw(); dlg.showModal(); }
  });
  $("acctClose").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }); // a tap on the backdrop

  async function sendTo(email) {
    if (!sb) return say(unavailable ? "Sign-in is unavailable right now." : "Sign-in is still loading. Try again in a moment.", true);
    busy = true; say("Sending…");
    const c = await loadCaptcha();
    const got = c ? await c.take() : { error: "Couldn’t load the “not a robot” check from Cloudflare. Check your connection or ad blocker, and try again." };
    if (got.error) { busy = false; return say(got.error, true); }
    let err = null;
    try {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: opts.redirect || location.origin + location.pathname, captchaToken: got.token } });
      if (error) err = authMsg(error);
    } catch (e) { err = authMsg(e); }
    busy = false;
    if (err) return say(err, true);
    sentTo = email; step = "code"; resendAt = Date.now() + 60e3; say("");
    try { localStorage.setItem(LINK_WAIT, String(Date.now())); } catch (e) {} // this browser may now take the email's link
    setTimeout(() => $("acctCode").focus(), 0);
  }

  $("acctEmailForm").addEventListener("submit", e => {
    e.preventDefault();
    const v = $("acctEmail").value.trim();
    if (age && !age.checked) return say(`Please confirm you’re ${age.dataset.min} or older.`, true);
    if (!emailOk(v)) return say("Enter your email address, like name@example.com.", true);
    sendTo(v);
  });
  $("acctCodeForm").addEventListener("submit", async e => {
    e.preventDefault();
    const v = $("acctCode").value.replace(/\s+/g, "");
    if (!codeOk(v)) return say("Enter the 6-digit code from the email.", true);
    if (!sb) return say("Sign-in is unavailable right now.", true);
    busy = true; say("Checking…");
    let err = null;
    try {
      const { data, error } = await sb.auth.verifyOtp({ email: sentTo, token: v, type: "email" });
      if (error) err = authMsg(error); else if (data && data.session) session = data.session;
    } catch (e) { err = authMsg(e); }
    busy = false;
    if (err) return say(err, true);
    $("acctCode").value = ""; say("You’re signed in.");
  });
  $("acctResend").addEventListener("click", () => sendTo(sentTo));
  $("acctOther").addEventListener("click", () => { step = "email"; say(""); setTimeout(() => $("acctEmail").focus(), 0); });
  // Signs out this browser only. Supabase's default ('global') would also sign the player out of every other device.
  $("acctOut").addEventListener("click", async () => {
    busy = true; draw();
    try { if (sb) await sb.auth.signOut({ scope: "local" }); } catch (e) { console.error("[account] signOut:", e); }
    session = null; busy = false; step = "email"; say("");
  });

  draw();
  try { sb = opts.client || (window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null); } catch (e) { console.error("[account]", e); }
  if (!sb) { tidy(); unavailable = true; console.error("[account] supabase.js failed to load"); return draw(); }
  // The store (store.js) uses this same sign-in, and opens this dialog when a signed-out player taps Buy. app.js asks
  // signedIn() to carry the sign-in over to games on our other sites.
  mounted = window.LMNOP_ACCOUNT = { client: sb, signIn: () => btn.click(), signedIn: () => !!session };
  sb.auth.onAuthStateChange((_ev, s) => {
    session = s || null;
    if (session) { try { localStorage.removeItem(LINK_WAIT); } catch (e) {} }
    if (ready) draw();
  });
  (async () => {
    try { const { data, error } = await sb.auth.getSession(); if (error) console.error("[account] getSession:", error.message); session = (data && data.session) || null; }
    catch (e) { console.error("[account] init:", e); session = null; }
    ready = true; tidy(); draw();
    if (hashMsg && !session) { say(hashMsg, true); dlg.showModal(); }
  })();
  return mounted;
  }
  window.LMNOP_ACCOUNT_MOUNT = mount;
  if (document.getElementById("acctBtn")) mount();
})();

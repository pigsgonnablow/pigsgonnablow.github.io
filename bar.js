// The LMNOP Games bar for any game: the logo, Store, Sign in and All games, plus the same sign-in dialog as the hub
// (email, code and Continue with Google). One copy for every game, so a fix here reaches them all.
//
// A game adds an empty <nav id="lmnopBar"></nav> where the bar should go, bar.css, and these scripts, in this order:
//   <link rel="stylesheet" href="https://lmnop.games/bar.css">
//   <script src="https://lmnop.games/vendor/supabase.js" defer></script>   (or the game's own copy)
//   <script src="https://lmnop.games/account.js" defer></script>
//   <script src="https://lmnop.games/bar.js" defer></script>
// <nav id="lmnopBar" class="fixed"> pins the bar across the top of the screen; the game then moves its own top
// controls down by var(--lmnop-bar-h, 0px). Without "fixed", the bar sits where the nav is (a title screen, say).
// Options, on bar.js's <script> tag:
//   data-note="…"       an extra line in the sign-in dialog
//   data-min-age="13"   an "I'm 13 or older" box that must be ticked before signing in (email or Google)
//   data-terms="https://…"   the page with the terms: the dialog says that signing in agrees to them, and links them
// and, set before bar.js runs: window.LMNOP_ACCOUNT_CLIENT = the game's own supabase-js client, if it has one, so the
// page has one sign-in. Everything is built with createElement, so it also runs under Trusted Types.
(function () {
  const HUB = "https://lmnop.games";
  const script = document.currentScript;
  const note = script && script.dataset.note;
  const terms = script && /^https:\/\//.test(script.dataset.terms || "") ? script.dataset.terms : "";
  const minAge = script && /^\d{1,2}$/.test(script.dataset.minAge || "") ? script.dataset.minAge : "";

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === true) el.setAttribute(k, "");
      else if (v != null && v !== false) el.setAttribute(k, v);
    }
    for (const k of kids) if (k != null) el.append(k);
    return el;
  }

  const nav = document.getElementById("lmnopBar");
  if (!nav) return console.error("[lmnop bar] no <nav id=\"lmnopBar\"> on the page");
  if (nav.dataset.built) return;
  nav.dataset.built = "1";
  nav.classList.add("lmnopbar");
  if (!nav.getAttribute("aria-label")) nav.setAttribute("aria-label", "LMNOP Games");
  nav.replaceChildren(
    h("a", { class: "lb-home", href: HUB + "/", "data-use": "bar_home" },
      h("img", { src: HUB + "/assets/logo.svg", alt: "LMNOP Games", width: "50", height: "34" }),
      h("span", { class: "lb-name" }, "LMNOP Games")),
    h("div", { class: "lb-right" },
      h("a", { class: "lb-btn lb-store", href: HUB + "/store/", "data-use": "bar_store" }, "Store"),
      h("button", { class: "lb-btn lb-acct", id: "acctBtn", type: "button", "aria-haspopup": "dialog", hidden: true }, "Sign in"),
      h("a", { class: "lb-btn lb-all", href: HUB + "/", "data-use": "bar_all" }, h("span", {}, "◀ ", h("span", { class: "lb-long" }, "All "), "games"))));

  // The same dialog as the hub's (index.html), with the same ids, so account.js runs it unchanged.
  if (!document.getElementById("acctDlg")) {
    const intro = h("p", {}, "One free account for every LMNOP game. New here? Entering your email creates it. No password: we email you a link and a code. ",
      h("a", { href: "https://www.pigsgonnablow.com/privacy.html", target: "_blank", rel: "noopener" }, "Privacy"));
    document.body.append(h("dialog", { id: "acctDlg", class: "lmnopdlg", "aria-labelledby": "acctTitle" },
      h("div", { class: "dlghead" }, h("h2", { id: "acctTitle" }, "LMNOP Games account"),
        h("button", { class: "x", id: "acctClose", type: "button", "aria-label": "Close" }, "×")),
      h("form", { id: "acctEmailForm", "data-pane": "email", novalidate: true },
        intro,
        note ? h("p", { class: "note" }, note) : null,
        minAge ? h("label", { class: "age" }, h("input", { id: "acctAge", type: "checkbox", "data-min": minAge }), `I’m ${minAge} or older`) : null,
        h("div", { class: "google", id: "acctGoogleWrap", hidden: true }, h("div", { id: "acctGoogle" }), h("p", { class: "or" }, h("span", {}, "or use your email"))),
        h("label", {}, "Email ", h("input", { id: "acctEmail", type: "email", autocomplete: "email", inputmode: "email", maxlength: "254" })),
        h("button", { class: "btn main", type: "submit" }, "Send sign-in email"),
        terms ? h("p", { class: "legal" }, "By signing in you agree to our ", h("a", { href: terms, target: "_blank", rel: "noopener" }, "Terms"), ".") : null),
      h("form", { id: "acctCodeForm", "data-pane": "code", hidden: true, novalidate: true },
        h("p", {}, "Check your email at ", h("b", { id: "acctSentTo" }), ". Tap the link in it, or type the code here."),
        h("label", {}, "Code ", h("input", { id: "acctCode", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "12" })),
        h("button", { class: "btn main", type: "submit" }, "Sign in"),
        h("div", { class: "row" }, h("button", { class: "btn", type: "button", id: "acctResend" }, "Send again"),
          h("button", { class: "btn", type: "button", id: "acctOther" }, "Use another email"))),
      h("div", { "data-pane": "in", hidden: true },
        h("p", {}, "Signed in as ", h("b", { id: "acctWho" })),
        h("p", {}, "This account works in every LMNOP game that has sign-in."),
        h("button", { class: "btn", type: "button", id: "acctOut" }, "Sign out")),
      h("div", { id: "acctCaptcha", hidden: true }),
      h("p", { id: "acctMsg", role: "status", "aria-live": "polite", hidden: true })));
  }

  if (typeof window.LMNOP_ACCOUNT_MOUNT !== "function") {
    // No account.js: the bar still links home and to the store, and the button says sign-in is unavailable.
    const b = document.getElementById("acctBtn");
    b.hidden = false; b.disabled = true; b.textContent = "Sign-in unavailable";
    return console.error("[lmnop bar] account.js didn't load before bar.js");
  }
  window.LMNOP_ACCOUNT_MOUNT({ client: window.LMNOP_ACCOUNT_CLIENT || null });
})();

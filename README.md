# lmnop.games

The LMNOP Games studio hub. It's a plain static site, so there's no build step, and it runs on GitHub Pages as is.

## Add a game

1. Put a picture in `assets/games/` (16:10, 800×500, JPEG). Make it from the game's own art or a real screenshot, with the game's panels hidden if they get in the way. For example, `skydial.jpg` is the game's own globe, rendered full screen with live receiver data and everything else on the page hidden.
2. Open `games.js` and copy one of the blocks.
3. Fill in the `id` (lowercase letters, digits and dashes, used by the store and the usage stats), the title, a one-line tagline, the status (`live` for a finished app or service, `playable`, `prototype` or `coming-soon`), the link, the picture and a `color` (a hex color that shows up well on black, used for the card's glow).
   If the game has its own lettering for its name, add a `wordmark`: a see-through PNG of just the name in `assets/games/` (about 72px tall, in a light color that reads on the dark card). The card shows it instead of the title text, and the title stays as its alt text. For example, `pinecall-wordmark.png` is Pinecall's logo lettering (the Rye font, from the game's own logo) in the logo's cream.
   A game in another pigsgonnablow repo with Pages turned on lives at `https://lmnop.games/<repo-name>/`, so link that. Leave `url` out to show "Coming soon".
4. In `index.html`, add the game to the `<noscript>` list too (title, link, tagline). That list is what search engines and visitors without JavaScript see.
   If the game lives at `https://lmnop.games/...`, also add its link to `sitemap.xml` (see "Search engines" below).
5. Push to `main`. The site updates in a minute or two.
6. Check the "Check game list" run on the repo's Actions tab. It fails if the `<noscript>` list and `games.js` don't match (same titles and links), if a status isn't one of the four above, if a link isn't a full `https://` url, if a picture isn't a file in `assets/games/`, if a color isn't a hex color like `#4fb3ff`, or if `tags` isn't a list. Run it yourself first with `node .github/scripts/check-games.js`.

Pictures must live in this repo (in `assets/games/`). The page's security policy only loads images from lmnop.games itself, so a picture hosted on another site won't show up.

If a status has a typo, like `Prototype` or `coming soon`, the page still works it out. Anything it can't recognize shows up as a prototype.

`app.js` only links `http` and `https` urls, so a game whose url is anything else shows "Coming soon". It also ignores a picture from another site, falls back to the letter tile if a picture is missing, ignores a color that isn't a hex color, and skips one broken entry instead of blanking the page.

## The look

The site has an arcade look: neon on near-black, a striped sunset over a moving grid at the top, faint scanlines, and monospace type. It's all in `styles.css`, with no web fonts or pictures beyond the logo.

- Each card's glow, border, number and "Press start" link take the game's `color` from `games.js`, so pick a color that stands out on black.
- Cards are numbered 01, 02 and so on in the order they appear in `games.js`.
- Animations (the moving grid, the blinking text) stop for visitors who turn on "reduce motion" in their system settings.

## Security

- `index.html` and `404.html` carry a strict security policy in a `<meta>` tag (GitHub Pages can't send headers). It only allows scripts, styles and pictures from lmnop.games itself, and no inline scripts. So don't add inline `<script>` or `style="..."` to those pages, or links to scripts, fonts or pictures on other sites: put them in this repo instead.
- Build the page with `textContent` and `createElement`, never `innerHTML`. The policy turns on Trusted Types, so `innerHTML` with a string throws an error in Chrome.
- The policy also lets the home page talk to the account service (Supabase) and load Cloudflare's "not a robot" check, both for sign-in only. `account.js` makes the one Trusted Types policy the page allows (`lmnop`), and it only lets Cloudflare's script address through.
- The workflow's action is pinned to a full commit, and Dependabot opens a pull request each month when there's a newer version.

A visit to a page that doesn't exist shows `404.html`.

The filter buttons appear on their own once there are games in more than one status.

## Accounts

The **Sign in** button at the top right of the home page signs players in to their LMNOP Games account. It's the same account as Pigs Gonna Blow. There's no password: a player enters their email, which creates the account if it's new, and gets an email with a link and a 6-digit code.

- `account.js` runs the button and its dialog. `vendor/supabase.js` is the sign-in library, a copy of the one in the Pigs Gonna Blow repo (`js/vendor/supabase.js`). Update both together.
- A Cloudflare "not a robot" check runs before the email is sent. It loads only when someone opens the dialog, and stays invisible unless Cloudflare wants a tick in a box.
- A sign-in link only works in the browser that asked for it, so nobody can send a link that signs someone into another account. The code in the same email works on any device.
- Signing out only signs out this browser. Signed out with the dialog still open, it goes back to the sign-in form, Continue with Google and all.
- `node --test .github/tests/account.test.js` checks the dialog with a stand-in page (the "Check game list" workflow runs it too).
- **Continue with Google** uses LMNOP Games' own Google sign-in app, so Google's screen says LMNOP Games and never SkyDial. Its Web client ID is `GOOGLE_CLIENT_ID` at the top of `account.js` (Google Cloud project `lmnop-games`); leave it empty to hide the button. That app's Web client ID must also be in Supabase (Authentication > Sign In / Providers > Google > Client IDs), after the one already there, and its authorized JavaScript origins must include `https://lmnop.games` and every other site that shows the bar (see below). Signing in with Google gives the same account as signing in by email with that Gmail address.
- Games under `lmnop.games/` share the sign-in automatically: a game that loads the same library with the same project address and key sees the player as signed in.

## The LMNOP Games bar in a game

Every game gets the same bar (logo, Store, Sign in, All games) and the same sign-in as the hub, from one copy here: `bar.js` and `bar.css`. A fix to either reaches every game at once. Bandwick, Driftspan and Pigs Gonna Blow use it; SkyDial keeps its own sign-in.

To add it to a game, put an empty bar where it should go, and load the scripts at the end of the page, in this order:

```html
<link rel="stylesheet" href="https://lmnop.games/bar.css">
<nav id="lmnopBar" class="fixed" aria-label="LMNOP Games"></nav>
...
<script src="https://lmnop.games/vendor/supabase.js" defer></script>
<script src="https://lmnop.games/account.js" defer></script>
<script src="https://lmnop.games/bar.js" defer></script>
```

- `class="fixed"` pins the bar across the top of the screen, over the game. Move the game's own top controls down with `top: calc(var(--lmnop-bar-h, 0px) + …)`, which is 0 if the bar ever fails to load. Leave `fixed` out to put the bar somewhere else, like Pigs Gonna Blow's title screen.
- The sign-in dialog is `account.js`, the same code as the hub: email with a link and code, or Continue with Google. `bar.js` only builds the bar and the dialog's markup, then starts it. The email's link brings the player back to the same game page.
- A game on another site with its own supabase-js client (Pigs Gonna Blow) sets `window.LMNOP_ACCOUNT_CLIENT` to it before `bar.js` runs, and skips loading `supabase.js` again.
- `data-min-age="13"` on `bar.js`'s tag adds an "I'm 13 or older" box that has to be ticked before the email is sent or the Google button can be pressed. Pigs Gonna Blow uses it, and Pinecall does with `18`. The home page and the store have the box written into their own dialogs, with the terms.
- `data-terms="https://www.pigsgonnablow.com/terms.html"` adds a line to the dialog that says signing in agrees to the terms, with a link to them. Pinecall uses it.
- Once the bar has run, `window.LMNOP_ACCOUNT.signIn()` opens the dialog and `window.LMNOP_ACCOUNT.client` is the signed-in client, which the store also uses.
- A game with a strict security policy needs: scripts from lmnop.games, `https://challenges.cloudflare.com` and `https://accounts.google.com/gsi/client`; styles from lmnop.games and `https://accounts.google.com/gsi/style`; pictures from lmnop.games; connections to `https://ljnshaoruygijgtcokwv.supabase.co` and `https://accounts.google.com/gsi/`; frames from Cloudflare and `https://accounts.google.com/gsi/`; and, with Trusted Types, `trusted-types lmnop goog#html`. Driftspan's policy is an example.
- Continue with Google only works on sites listed under the LMNOP Games Google app's Authorized JavaScript origins (Google Cloud project `lmnop-games` > Google Auth Platform > Clients): `https://lmnop.games`, `https://www.pigsgonnablow.com`. A new site needs adding there.

## Usage stats

Like SkyDial, the site counts which buttons and links get pressed, anonymously, so you can see what people use. The numbers are on the Pigs Gonna Blow stats dashboard (https://www.pigsgonnablow.com/tools/stats-dashboard.html), on its **lmnop.games** tab, behind the same stats password.

- What's counted: each game card (as `play_<game id>`), the filter buttons, Store, Sign in and Sign out, a sign-in email sent, a sign-in by code or with Google, the bar's logo, Store and All games links inside every game, the store's game tabs, Buy and Sign in to buy, and each visit to the hub and the store page. Per day, the dashboard shows how many times and by how many people, plus how many people were on a phone, tablet or desktop and signed in or not.
- How: `account.js` (which every page with sign-in or the bar loads) counts presses on anything with a `data-use="name"` attribute, and about once a minute, and as the page is hidden or closed, sends the names and counts to the account backend (the `log-use` function, in the Pigs Gonna Blow repo; its limits for each visitor are in `supabase_use_limits.sql` there). Nothing about who is sent: no account, email, address or page. "People" are counted by the browser saying it's using that name for the first time today.
- Nothing is counted when the browser asks not to be tracked (Do Not Track or Global Privacy Control).
- To leave your own presses out, open https://lmnop.games/?nocount=1 once on each device and browser (and `https://www.pigsgonnablow.com/?nocount=1` for the bar in Pigs Gonna Blow). `?nocount=0` turns counting back on.
- A new game's card is counted on its own, as long as it has an `id` in `games.js`.
- To count a new button, give it `data-use="some_name"`, and add the name to `lmnop_use_name_ok()` in the Pigs Gonna Blow repo's `supabase_lmnop_features.sql` (with a new migration) and to `LF_NAMES` in its `tools/stats-dashboard.html`. The backend ignores names it doesn't know.
- The security policy needs no change: the counts go to the same Supabase address that sign-in uses.

## Store

One store sells items for every game, at https://lmnop.games/store/ and inside the games themselves. Buying needs the LMNOP Games account (the same sign-in as above), and payment happens on Stripe's own page.

- `store.js` is the whole store. `store/` is the store page, which shows it in the page. `store.css` styles it, inside its own shadow root, so it looks the same on the hub and inside any game.
- What's for sale, what each player owns, and the checkout all live in the account backend, in the Pigs Gonna Blow repo (`supabase_store_schema.sql`, the `store-checkout` function). Its README says how to put an item on sale.
- Each game's items are grouped under its title from `games.js`, matched by the game's `id`. So every game in `games.js` that sells something needs an `id` (lowercase letters, digits and dashes), and its store items use the same one.
- Item pictures live here, in `assets/store/<game id>/<item id>.png`: a square picture about 256 px, on a transparent background, made from the game's own art. For example, the Pigs Gonna Blow dragons are cropped from the game's own `props.png`.
- SkyDial keeps its own store and isn't listed here.

### Add the store to a game

Load the sign-in library and the store, then open it from a button:

```html
<script src="https://lmnop.games/vendor/supabase.js"></script>
<script src="https://lmnop.games/store.js"></script>
```

```js
LMNOP.store.resume({ game: "bandwick" });                 // on load: shows how a payment went, after Stripe
storeButton.onclick = () => LMNOP.store.open({ game: "bandwick" });
const mine = await LMNOP.store.owned("bandwick");         // the player's item ids, like ["lantern"]
```

- A game under lmnop.games shares the hub's sign-in, so that's all it needs. A game on another site (like pigsgonnablow.com) passes its own signed-in supabase-js client as `client`, its title as `gameTitle`, and `onSignIn` to open its own sign-in when a signed-out player taps Buy.
- Other options: `onCheckout(item)` runs as a player heads to checkout, `onPurchase(item)` when a purchase goes through, `onClose` when the store closes, and `returnTo` is the page Stripe sends the buyer back to (this page by default). The checkout only sends buyers back to lmnop.games or pigsgonnablow.com.
- A game with a strict security policy needs to allow `https://lmnop.games` for scripts, styles and pictures, and `https://ljnshaoruygijgtcokwv.supabase.co` for connections.

## Update a game that lives in this repo

Some games live in their own folder here instead of their own repo (`driftspan/`; `skydial/` and `sdrHam/` only redirect to skydialradio.com, where SkyDial now lives). The folder's `index.html` is the whole game.

Driftspan is one file. To update it, replace `driftspan/index.html` with the new `driftspan.html` and push to `main`:

```sh
cp path/to/driftspan.html driftspan/index.html
git add driftspan/index.html && git commit -m "Driftspan: <what changed>" && git push
```

Driftspan carries its own strict security policy in a `<meta>` tag. Its only requests to other sites are for the LMNOP Games bar's sign-in (Supabase, Cloudflare's check and Google's button; the Nunito font is embedded in the file), and its one inline `<script>` and `<style>` are allowed by their sha256 hashes. The bar's scripts at the end of the file load from lmnop.games itself (`src="/..."`), which the hash script allows. So after any edit to the game's script or styles, recompute the hashes after copying it here, or the game won't run:

```sh
python3 .github/scripts/rehash-driftspan-csp.py driftspan/index.html
```

The "Check game list" workflow runs the same script with `--check` on every push and pull request, and fails if the hashes are stale.

It's live at https://lmnop.games/driftspan/ a minute or two later. If the old version still shows, do a hard refresh (Ctrl+Shift+R, or Cmd+Shift+R on a Mac).

## Hosting

- This repo is named pigsgonnablow.github.io, so it is the account's main site: any other repo with Pages turned on shows up at lmnop.games/<repo-name>.
- GitHub repo with Pages turned on (Settings → Pages → deploy from the `main` branch, root folder).
- The `CNAME` file holds `lmnop.games`.
- In Cloudflare DNS for lmnop.games, add the four GitHub Pages A records (185.199.108.153, .109.153, .110.153, .111.153) and a `www` CNAME to `<account>.github.io`, with the proxy set to "DNS only".
- Point lmnopgames.com at lmnop.games with a Cloudflare redirect rule.

## Search engines

- `robots.txt` lets every crawler in and points to `sitemap.xml`. The sitemap lists every page on lmnop.games worth finding: the hub, the store, and each game under lmnop.games. The "Check game list" run fails if a game in `games.js` with an `https://lmnop.games/...` link is missing from it.
- The hub's `<title>` and description name the games. When you add a game, add its name to the description in `index.html` too.
- The hub carries Organization and WebSite structured data (the `application/ld+json` block in `index.html`). The security policy doesn't block it, because browsers never run it as code.
- Each game page should have, in its `<head>`: a `<title>` like "Game: what you do · LMNOP Games", a `<meta name="description">` (its tagline), a `<link rel="canonical">` to its own address, Open Graph tags (`og:title`, `og:description`, `og:url`, and `og:image` pointing at its picture in `assets/games/` as a full `https://lmnop.games/...` link), `twitter:card`, and a `VideoGame` `application/ld+json` block. `driftspan/index.html` has a full set to copy.
- Driftspan is replaced whole on each update, so copy those tags back in after its `<title>` and rerun the hash script. The "Check game list" run fails if they're missing.
- After a change, Google Search Console (for lmnop.games) shows what Google sees and lets you resubmit the sitemap.
- A page that only redirects elsewhere (like `skydial/` and `sdrHam/`) uses an instant `<meta http-equiv="refresh" content="0; url=...">` plus a `canonical` link, and no `noindex`. Google treats the instant refresh as a permanent redirect and files it under "Page with redirect". A `noindex` on it makes Search Console warn "Excluded by 'noindex' tag" instead. Only `404.html` keeps `noindex`.

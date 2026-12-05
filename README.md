# lmnop.games

The LMNOP Games studio hub. It's a plain static site, so there's no build step, and it runs on GitHub Pages as is.

## Add a game

1. Put a picture in `assets/games/` (16:10, 800×500, JPEG). Make it from the game's own art or a real screenshot, with the game's panels hidden if they get in the way. For example, `skydial.jpg` is the game's own globe, rendered full screen with live receiver data and everything else on the page hidden.
2. Open `games.js` and copy one of the blocks.
3. Fill in the title, a one-line tagline, the status (`live` for a finished app or service, `playable`, `prototype` or `coming-soon`), the link, the picture and a `color` (a hex color that shows up well on black, used for the card's glow).
   A game in another pigsgonnablow repo with Pages turned on lives at `https://lmnop.games/<repo-name>/`, so link that. Leave `url` out to show "Coming soon".
4. In `index.html`, add the game to the `<noscript>` list too (title, link, tagline). That list is what search engines and visitors without JavaScript see.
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
- The workflow's action is pinned to a full commit, and Dependabot opens a pull request each month when there's a newer version.

A visit to a page that doesn't exist shows `404.html`.

The filter buttons appear on their own once there are games in more than one status.

## Update a game that lives in this repo

Some games live in their own folder here instead of their own repo (`skydial/`, `driftspan/`; `sdrHam/` only redirects to `skydial/`). The folder's `index.html` is the whole game.

Driftspan is one file. To update it, replace `driftspan/index.html` with the new `driftspan.html` and push to `main`:

```sh
cp path/to/driftspan.html driftspan/index.html
git add driftspan/index.html && git commit -m "Driftspan: <what changed>" && git push
```

Driftspan carries its own strict security policy in a `<meta>` tag. It makes no requests to other sites (the Nunito font is embedded in the file), and its one inline `<script>` and `<style>` are allowed by their sha256 hashes. So after any edit to the game's script or styles, recompute the hashes after copying it here, or the game won't run:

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

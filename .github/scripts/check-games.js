// Checks games.js before it goes live:
// - every game has a title, tagline and a status the site understands,
// - links are https, pictures exist in assets/games/, colors are hex, tags are a list,
// - the <noscript> game list in index.html matches games.js.
// Run it with: node .github/scripts/check-games.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..", "..");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "games.js"), "utf8"), sandbox, { timeout: 1000 });
const games = sandbox.window.LMNOP_GAMES;

const problems = [];
if (!Array.isArray(games)) {
  console.error("Game list problems:\n- games.js must set window.LMNOP_GAMES to a list ([ ... ]).");
  process.exit(1);
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const noscript = (html.match(/<noscript>([\s\S]*?)<\/noscript>/) || [])[1] || "";
const decode = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const listed = [...noscript.matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>/g)].map(m => ({ url: decode(m[1]), title: decode(m[2].trim()) }));

const STATUSES = ["live", "playable", "prototype", "coming-soon"];
const seen = new Set(), ids = new Set();
games.forEach((g, i) => {
  const name = g && g.title ? `"${g.title}"` : `Game #${i + 1}`;
  if (!g || typeof g !== "object") { problems.push(`${name} isn't a { ... } block.`); return; }
  if (typeof g.title !== "string" || !g.title.trim()) problems.push(`${name} has no title.`);
  else if (seen.has(g.title)) problems.push(`${name} is listed twice.`);
  else seen.add(g.title);
  if (typeof g.tagline !== "string" || !g.tagline.trim()) problems.push(`${name} has no tagline.`);
  if (g.id !== undefined) {
    if (typeof g.id !== "string" || !/^[a-z0-9-]{1,32}$/.test(g.id)) problems.push(`${name} has id "${g.id}"; use lowercase letters, digits and dashes, like "bandwick".`);
    else if (ids.has(g.id)) problems.push(`${name} has id "${g.id}", which another game already uses.`);
    else ids.add(g.id);
  }
  if (!STATUSES.includes(g.status)) problems.push(`${name} has status "${g.status}"; use ${STATUSES.join(", ")}.`);
  if (g.url !== undefined) {
    let u = null;
    try { u = new URL(g.url); } catch (e) {}
    if (!u || u.protocol !== "https:") problems.push(`${name} has url "${g.url}"; use a full https:// link.`);
  }
  if (g.image !== undefined) {
    const ok = typeof g.image === "string" && /^assets\/games\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/.test(g.image);
    if (!ok) problems.push(`${name} has image "${g.image}"; use a file in assets/games/, like "assets/games/name.jpg".`);
    else if (!fs.existsSync(path.join(root, g.image))) problems.push(`${name} uses ${g.image}, but that file isn't in the repo.`);
  }
  if (g.wordmark !== undefined) {
    const ok = typeof g.wordmark === "string" && /^assets\/games\/[A-Za-z0-9._-]+\.(png|webp|svg)$/.test(g.wordmark);
    if (!ok) problems.push(`${name} has wordmark "${g.wordmark}"; use a see-through PNG in assets/games/, like "assets/games/name-wordmark.png".`);
    else if (!fs.existsSync(path.join(root, g.wordmark))) problems.push(`${name} uses ${g.wordmark}, but that file isn't in the repo.`);
  }
  if (g.color !== undefined && !/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(g.color))) problems.push(`${name} has color "${g.color}"; use a hex color like "#4fb3ff".`);
  if (g.tags !== undefined && !(Array.isArray(g.tags) && g.tags.every(t => typeof t === "string"))) problems.push(`${name} has tags that aren't a list of words, like ["Arcade", "Desktop"].`);

  if (!g.url) return; // "Coming soon" games have no link, so they aren't in the <noscript> list
  const hit = listed.find(l => l.title === g.title);
  if (!hit) problems.push(`${name} is in games.js but not in the <noscript> list in index.html.`);
  else if (hit.url !== g.url) problems.push(`${name} links to ${g.url} in games.js but ${hit.url} in index.html.`);
});
for (const l of listed) {
  if (!games.some(g => g && g.title === l.title)) problems.push(`"${l.title}" is in the <noscript> list in index.html but not in games.js.`);
}

// Search engines: every game page on lmnop.games is in sitemap.xml, and Driftspan (replaced whole on each update) keeps its search tags.
const sitemap = fs.existsSync(path.join(root, "sitemap.xml")) ? fs.readFileSync(path.join(root, "sitemap.xml"), "utf8") : "";
if (!sitemap) problems.push("sitemap.xml is missing.");
games.forEach(g => {
  if (g && typeof g.url === "string" && g.url.startsWith("https://lmnop.games/") && !sitemap.includes(`<loc>${g.url}</loc>`))
    problems.push(`"${g.title}" (${g.url}) isn't in sitemap.xml; add a <url><loc>${g.url}</loc></url> line.`);
});
const drift = fs.readFileSync(path.join(root, "driftspan", "index.html"), "utf8");
for (const [what, re] of [["meta description", /<meta name="description"/], ["canonical link", /<link rel="canonical"/], ["og:image", /<meta property="og:image"/]])
  if (!re.test(drift)) problems.push(`driftspan/index.html has no ${what}. Copy the search tags back in after its <title> (see README, "Search engines").`);

if (problems.length) {
  console.error("Game list problems:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`OK: ${games.length} games, all fields look right, and the <noscript> list matches games.js.`);

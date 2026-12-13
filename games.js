// Every game and prototype on lmnop.games.
// To add one, copy a block, fill it in, and drop a picture in assets/games/.
//
// status: "live" | "playable" | "prototype" | "coming-soon"   ("live" is for finished apps and services, like Skydial)
// image:  optional. Without one, the card shows a colored tile with the title's first letter.
// wordmark: optional. The game's own lettering (a see-through PNG in assets/games/), shown instead of the title text.
// id:     short name the store knows the game by (lowercase, dashes), like "bandwick". Its items in the store use it.
// url:    optional. Without one, the card shows "Coming soon" and isn't clickable.
window.LMNOP_GAMES = [
  {
    id: "pigs-gonna-blow",
    title: "Pigs Gonna Blow!",
    tagline: "Pop pigs, unlock skins, and climb the leaderboard.",
    status: "playable",
    url: "https://www.pigsgonnablow.com",
    image: "assets/games/pigsgonnablow.jpg",
    color: "#66bb5e",
    tags: ["Arcade", "Phone & desktop"],
  },
  {
    id: "forest-sim",
    title: "Pinecall",
    tagline: "Survive a low-poly forest through the seasons: gather, craft tools, hunt, build shelters and smelt iron.",
    status: "prototype",
    url: "https://lmnop.games/forest-sim/",
    image: "assets/games/forestsim.jpg",
    wordmark: "assets/games/pinecall-wordmark.png",
    color: "#5aa469",
    tags: ["Survival", "Crafting", "3D", "Desktop"],
  },
  {
    id: "skydial",
    title: "Skydial",
    tagline: "Live shortwave radio from around the globe.",
    status: "live",
    url: "https://skydialradio.com/",
    image: "assets/games/skydial.jpg",
    color: "#2bb3a3",
    tags: ["Utility", "Live radio", "3D"],
  },
  {
    id: "bandwick",
    title: "Bandwick",
    tagline: "Watch a band of people settle a wild island as they forage, build, feud and split into new bands.",
    status: "prototype",
    url: "https://lmnop.games/bandwick/",
    image: "assets/games/bandwick.jpg",
    color: "#4fb3ff",
    tags: ["Simulation", "Desktop"],
  },
  {
    id: "driftspan",
    title: "Driftspan",
    tagline: "Lay bridges between drifting islands, gather wood and stone, and raise temples to claim new land.",
    status: "prototype",
    url: "https://lmnop.games/driftspan/",
    image: "assets/games/driftspan.jpg",
    color: "#7a5cc7",
    tags: ["Building", "Strategy", "Desktop"],
  },
];

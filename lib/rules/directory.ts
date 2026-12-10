/** What the Rules page says about each part, in the order of the sketch: the introduction, then four cards, then the rest */
export const INTRO_ID = "an-introduction-to-mtfbwy";

/** `image` is a path under /public (for example "/rules/hero.webp"); until there is one the card shows an empty picture slot */
export const CARDS: { id: string; label: string; blurb: string; image?: string }[] = [
  { id: "creating-a-hero", label: "Hero", blurb: "Species, origin, path and career. Build a Hero worth following." },
  { id: "creating-a-starship", label: "Starship", blurb: "Build the ship that carries your crew, from battered freighter to fast courier." },
  { id: "playing-mtfbwy", label: "Play", blurb: "Roll the Dyad, take the Focus and survive the fight." },
  { id: "running-mtfbwy", label: "Run", blurb: "For the Games Master: run the story, spend Despair, keep the table moving." },
];

export const MORE_IDS = ["acknowledgments", "change-log"];

/** The ambience playlist, shown beside the other extras on the Rules page */
export const PLAYLIST = { label: "Ambience playlist", href: "https://open.spotify.com/playlist/6RrU4jXIM4CCV3qeHkH7SZ" };

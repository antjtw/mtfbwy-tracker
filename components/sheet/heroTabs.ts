/**
 * The six tabs of the Hero sheet, in one list so a rename is a one-line change. Small screens show all six as icons; large screens
 * keep Foundations and Skills open in the left half and show the other four as text tabs on the right.
 */
export const HERO_TABS = [
  { key: "foundations", label: "Foundations", icon: "tab-foundations" },
  { key: "skills", label: "Skills", icon: "tab-skills" },
  { key: "passives", label: "Passives", icon: "tab-passives" },
  { key: "moves", label: "Moves", icon: "tab-moves" },
  { key: "loadout", label: "Loadout", icon: "tab-loadout" },
  { key: "inventory", label: "Inventory", icon: "tab-inventory" },
] as const;

export type HeroTab = (typeof HERO_TABS)[number]["key"];

/** The tabs large screens show on the right */
export const LARGE_TABS = HERO_TABS.filter((t) => t.key !== "foundations" && t.key !== "skills");

/** The tab the right half shows. Foundations and Skills are always open on the left, so choosing either on a small screen leaves Moves on the right. */
export const largeTabOf = (tab: HeroTab): HeroTab => (tab === "foundations" || tab === "skills" ? "moves" : tab);

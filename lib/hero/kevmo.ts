import { emptyHero } from "./engine";
import type { Hero } from "./types";

/** Kevmo Jareni at level 5 (build spec v1.2, revision 2): a Half-human (Umbaran) Sentinel Striker, Jedi Initiate, Jedi Outcast */
export function kevmoJareni(): Hero {
  const h = emptyHero();
  h.species = { id: "half-human", otherHalfId: "umbaran", redirect: { from: "PRE", to: "FOR" } };
  h.origin = { id: "jedi-initiate" };
  h.path = { id: "sentinel", archetypeId: "striker" };
  h.career = { id: "jedi-outcast" };
  h.traitArray = { STR: 0, AGI: 1, RES: 1, FOR: 2, INT: 0, PRE: -1 };
  h.identity = { ...h.identity, name: "Kevmo Jareni", portrait: "/portraits/kevmo-jareni.png" };
  h.choices = {
    "species:half-human.skill": ["Technology"],
    "path:sentinel.skills": ["Athletics", "Coordination"],
    "powers.tier0": ["force-casting.none.force-finesse", "force-casting.none.force-senses"],
  };
  h.levelLog = [
    { characterLevel: 2, pathId: "sentinel", archetypeId: "striker", cardId: "sentinel.striker.successive-strikes", picks: [{ optionId: "trait", trait: "FOR" }, { optionId: "trait", trait: "AGI" }] },
    { characterLevel: 3, pathId: "sentinel", archetypeId: "striker", cardId: "sentinel.striker.guided-combat", picks: [{ optionId: "hp_slot" }, { optionId: "wp_slot" }] },
    { characterLevel: 4, pathId: "sentinel", archetypeId: "striker", cardId: "sentinel.striker.untouchable", picks: [{ optionId: "major_threshold" }, { optionId: "minor_threshold" }] },
    { characterLevel: 5, pathId: "sentinel", archetypeId: "striker", picks: [{ optionId: "trait", trait: "AGI" }, { optionId: "major_threshold" }] },
  ];
  return h;
}

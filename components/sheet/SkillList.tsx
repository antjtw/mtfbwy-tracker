import { TRAIT_NAMES } from "@/lib/hero/types";
import type { Sheet } from "@/lib/hero/sheet";
import { Rollable, SectionHeading, sign } from "./parts";
import { SkillTier, TIER_LABEL } from "./SkillTier";
import type { RollAsk } from "./StatsTab";
import { rollBonuses } from "./StatsTab";

/** The design writes skill names in sentence case ("Animal handling"); the data keeps its capitals */
const sentence = (n: string) => n.charAt(0) + n.slice(1).toLowerCase();

/** The order the design lists the skills in */
const SKILL_ORDER = ["Athletics", "Astrogation", "Animal Handling", "Coercion", "Coordination", "Deception", "History", "Insight", "Investigation", "Medicine", "Negotiation", "Perception", "Piloting", "Religion", "Skulduggery", "Stealth", "Survival", "Technology"];
export const skillsInOrder = <T extends { skill: string }>(skills: readonly T[]) =>
  [...skills].sort((a, b) => {
    const i = SKILL_ORDER.indexOf(a.skill);
    const j = SKILL_ORDER.indexOf(b.skill);
    return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.skill.localeCompare(b.skill);
  });

/** The "Ability name: condition" block shown under a roll that an ability changes only in some situations */
export function ConditionBlocks({ effects, all, active = [] }: { effects: { kind: string; source: string; text: string; conditional: boolean; state?: string }[]; active?: readonly string[]; /** Show every effect, not only the conditional ones (saving rolls have no icon, so the card is the only place they appear) */ all?: boolean }) {
  // An effect that only holds in a state (Fury) is on the sheet only while the Hero is in it
  const here = effects.filter((e) => !e.state || active.includes(e.state));
  const shown = all ? here : here.filter((e) => e.conditional);
  if (!shown.length) return null;
  return (
    <div className="cs-skill-context cs-save-context">
      {shown.map((e) => <p key={`${e.kind}-${e.source}`}><b>{e.source}:</b> {e.text}</p>)}
    </div>
  );
}

/** The 28 × 28 px hexagon from the design: green A for Advantage, red D for Disadvantage. The letter and the readable label mean it is never colour alone. */
function RollStatus({ kind, label }: { kind: "advantage" | "disadvantage"; label: string }) {
  return (
    <span className={`cs-roll-status ${kind}`} role="img" aria-label={label} title={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/sheet-icons/${kind}.svg`} alt="" width={28} height={28} />
    </span>
  );
}

/**
 * The skills list: tier marker, trait, signed modifier, name, then a roll status if an ability gives Advantage or Disadvantage.
 * A status with a condition ("when concealing items") also shows the ability and its condition under the skill, and is not
 * added to the roll for the player: they add the die when it applies. Only the tier marker draws Mastery, and only if the data says so.
 */
export function SkillList({ sheet, onRoll, active = [] }: { sheet: Sheet; onRoll: (ask: RollAsk) => void; /** States the Hero is in right now ("fury"): effects that hold in them count as sure */ active?: readonly string[] }) {
  return (
    <section className="cs-skills" aria-labelledby="cs-skills-h">
      <SectionHeading title="Skills" id="cs-skills-h" />
      <ul className="cs-skill-list">
        {skillsInOrder(sheet.skills).map((s) => {
          const mods = sheet.rollMods.skills[s.skill];
          const effects = (mods?.effects ?? []).filter((e) => !e.state || active.includes(e.state));
          const kinds = (["advantage", "disadvantage"] as const).filter((k) => effects.some((e) => e.kind === k));
          const conditional = effects.filter((e) => e.conditional);
          const tier = TIER_LABEL[Math.min(s.step, TIER_LABEL.length - 1)];
          return (
            <li key={s.skill} className="cs-skill">
              <div className="cs-skill-main">
                <SkillTier step={s.step} />
                <b className="cs-skill-trait" aria-hidden="true">{s.trait}</b>
                <Rollable target value={sign(s.modifier)} label={`Roll ${s.skill}, ${sign(s.modifier)}`} onRoll={() => onRoll({ kind: "skill", label: s.skill, modifier: s.modifier, ...rollBonuses(mods, active) })} />
                <span className="cs-skill-label"><span className="cs-skill-name">{sentence(s.skill)}</span><span className="sr-only">, {TRAIT_NAMES[s.trait]}, {tier.toLowerCase()}</span></span>
                {kinds.map((k) => {
                  const of = effects.filter((e) => e.kind === k);
                  const word = k === "advantage" ? "Advantage" : "Disadvantage";
                  const sure = of.some((e) => !e.conditional || (!!e.state && active.includes(e.state)));
                  const label = `${word}${sure ? "" : " when the condition applies"}, from ${of.map((e) => e.source).join(", ")}`;
                  return <RollStatus key={k} kind={k} label={label} />;
                })}
              </div>
              {conditional.length > 0 && (
                <div className="cs-skill-context">
                  {conditional.map((e) => (
                    <p key={`${e.kind}-${e.source}`}><b>{e.source}:</b> {e.text}</p>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ul className="cs-tier-legend" aria-label="What the marks mean">
        {TIER_LABEL.map((l, i) => <li key={l}><SkillTier step={i} />{l}</li>)}
      </ul>
    </section>
  );
}

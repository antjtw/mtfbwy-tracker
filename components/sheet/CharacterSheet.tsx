"use client";

import Link from "next/link";
import { useState } from "react";
import { ConditionNotice, CharacterBuild, WillpowerPenalty } from "@/components/Tracker";
import { DespairChip, usePolledDespair } from "@/components/Despair";
import { RollerDrawer, type RollRequest } from "@/components/roller/RollerDrawer";
import { SlotGrid } from "@/components/SlotGrid";
import { SyncBadge, usePolledCharacters } from "@/components/usePolledCharacters";
import { DAMAGE_SEVERITIES, applyDamage } from "@/lib/damage";
import type { RuleCondition } from "@/lib/rules/conditions";
import type { Sheet } from "@/lib/hero/sheet";
import { TRAIT_NAMES, type ProficiencyStep, type Weapon } from "@/lib/hero/types";
import { despairPool, MAX_SLOTS, type Character } from "@/lib/types";
import { ActionTabs } from "./ActionTabs";
import { Breakdown } from "./Breakdown";
import { ConditionsTile } from "./ConditionsTile";
import { Panel, Plain, Rollable, sign } from "./parts";
import { Marks, ProfMark, STEP_LABEL, type RollAsk } from "./StatsTab";
import { CharacterLockup } from "./CharacterLockup";
import { SkillTier } from "./SkillTier";
import { UseBoxes } from "./AbilitiesTab";
import { usePlay } from "./usePlay";
import { useSheetSave } from "./useSheetSave";

/**
 * The character sheet: everything about a Hero on one page. Traits and the slots that change in play run across the top;
 * below, a quarter of the width for bonuses, saving rolls and proficiencies, a quarter for skills, and half for
 * weapons and everything the Hero can do. Anything that can be rolled is a button that opens the dice roller.
 */
/** The order the design lists the skills in */
const SKILL_ORDER = ["Athletics", "Astrogation", "Animal Handling", "Coercion", "Coordination", "Deception", "History", "Insight", "Investigation", "Medicine", "Negotiation", "Perception", "Piloting", "Religion", "Skulduggery", "Stealth", "Survival", "Technology"];
const skillsInOrder = <T extends { skill: string }>(skills: readonly T[]) =>
  [...skills].sort((a, b) => {
    const i = SKILL_ORDER.indexOf(a.skill);
    const j = SKILL_ORDER.indexOf(b.skill);
    return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.skill.localeCompare(b.skill);
  });

export function CharacterSheet({ initial, despair, sheet, conditions }: { initial: Character; despair: Record<string, number>; playerName: string; sheet: Sheet; conditions: RuleCondition[] }) {
  const { chars, patch, sync } = usePolledCharacters([initial], `/api/characters/${initial.id}`);
  const ch = chars[0] ?? initial;
  const pool = despairPool(ch);
  const { values, add: addDespair } = usePolledDespair(despair);
  const play = usePlay(initial.id, sheet.used);
  const { save, error: saveError } = useSheetSave(initial.id);
  const [view, setView] = useState<"sheet" | "breakdown">("sheet");
  const [flash, setFlash] = useState(0);
  const [damageMsg, setDamageMsg] = useState("");
  const [weapons, setWeapons] = useState<Weapon[]>(sheet.loadout);
  const [activeConditions, setActiveConditions] = useState<string[]>(sheet.conditions);
  const [rollRequest, setRollRequest] = useState<RollRequest | null>(null);
  const askRoll = (ask: RollAsk) => setRollRequest((r) => ({ ...ask, id: (r?.id ?? 0) + 1 }));

  const traitMods = Object.fromEntries(sheet.traits.map((t) => [t.trait, t.modifier])) as Record<(typeof sheet.traits)[number]["trait"], number>;
  const spendable = sheet.resources.filter((r) => r.spendable);
  const dice = sheet.resources.filter((r) => !r.spendable);
  const fury = sheet.resources.find((r) => r.name === "Fury");

  const buzz = (marking: boolean) => {
    try {
      navigator.vibrate?.(marking ? 20 : 10);
    } catch {
      /* no vibration */
    }
  };
  const takeDamage = (severity: (typeof DAMAGE_SEVERITIES)[number]["key"]) => {
    const r = applyDamage(ch.hp_used, ch.hp_max, severity);
    if (r.marked === 0) return setDamageMsg(ch.hp_max === 0 ? "No hit point slots are unlocked." : "No hit points left to mark.");
    buzz(true);
    setFlash((n) => n + 1);
    patch(ch.id, { hp_used: r.used });
    setDamageMsg(`${r.marked} hit ${r.marked === 1 ? "point" : "points"} marked; ${r.remaining} remaining.`);
  };

  const rollRow = (kind: "skill" | "saving", name: string, modifier: number, mods?: { advantage: string[]; disadvantage: string[] }) => () =>
    askRoll({ kind, label: name, modifier, advantage: mods?.advantage, disadvantage: mods?.disadvantage });

  return (
    <div className="cs">
      <CharacterLockup name={ch.name} build={<CharacterBuild ch={ch} />} editHref={`/c/${ch.id}/edit`} />

      <div className="cs-toolbar">
        <div className="tab-bar" role="group" aria-label="Which view">
          <button type="button" className="tab-item" aria-pressed={view === "sheet"} onClick={() => setView("sheet")}>Sheet</button>
          <button type="button" className="tab-item" aria-pressed={view === "breakdown"} onClick={() => setView("breakdown")}>Breakdown</button>
        </div>
        <p className="cs-links">
          <Link className="edit-link" href={`/c/${ch.id}/level-up`}>Level up</Link>
        </p>
      </div>

      {!sheet.complete && (
        <div className="note unfinished" role="note">
          This Hero isn’t finished, so some numbers may be missing. <Link className="standalone" href={`/c/${ch.id}/edit`}>Finish {sheet.name || "your Hero"}</Link>
        </div>
      )}

      {view === "breakdown" ? (
        <Breakdown sheet={sheet} />
      ) : (
        <>
          <ConditionNotice ch={ch} />

          <div className="cs-layout">
            <div className="cs-left">
              <ul className="cs-traits" aria-label="Trait scores">
                {sheet.traits.map((t) => (
                  <li key={t.trait}>
                    <button type="button" className="cs-trait" onClick={() => askRoll({ kind: "trait", label: TRAIT_NAMES[t.trait], modifier: t.modifier })} aria-label={`Roll ${TRAIT_NAMES[t.trait]}, ${sign(t.modifier)}`}>
                      <span className="cs-trait-name">{t.trait}</span>
                      <span className="cs-trait-value">{sign(t.modifier)}</span>
                    </button>
                  </li>
                ))}
              </ul>

              <div className="cs-left-cols">
                <div className="cs-col">
                  <Panel title="Bonuses" id="cs-bonuses">
                    <ul className="cs-rows">
                      <li><span>Level</span><Plain value={sheet.level} /></li>
                      <li><span>Proficiency bonus</span><Plain value={sign(sheet.proficiencyBonus)} /></li>
                      {dice.map((r) => (
                        <li key={r.key}>
                          <span>{r.name}</span>
                          <Rollable value={`${r.count}d4`} label={`Roll ${r.name}, ${r.count}d4`} onRoll={() => askRoll({ kind: "die", label: r.name, modifier: 0, dice: { d4: r.count } })} />
                        </li>
                      ))}
                      {fury && <li><span>Fury bonus</span><Plain value={sign(Number((fury.note ?? "").match(/\d+/)?.[0] ?? 0))} /></li>}
                      {sheet.casting.map((c) => (
                        <li key={c.kind}>
                          <span>{c.kind} modifier</span>
                          <Rollable value={sign(c.modifier)} label={`Roll ${c.kind}, ${sign(c.modifier)}`} onRoll={() => askRoll({ kind: "casting", label: c.kind, modifier: c.modifier })} />
                        </li>
                      ))}
                    </ul>
                    {spendable.map((r) => (
                      <div key={r.key} className="use-row">
                        <p className="use-name">{r.name === "Fury" ? "Fury usages" : r.name}{r.refresh ? <span className="muted"> · back after a {r.refresh === "short" ? "short" : "full"} rest</span> : null}</p>
                        <UseBoxes label={r.name} count={r.count} used={play.used[r.key] ?? 0} onChange={(n) => play.set(r.key, n)} />
                      </div>
                    ))}
                  </Panel>

                  <Panel title="Saving rolls" id="cs-saves">
                    <ul className="cs-rows cs-prof-rows">
                      {sheet.saves.map((s) => (
                        <li key={s.trait}>
                          <span className="cs-skill-name"><ProfMark step={s.proficient ? 2 : 0} /><b className="cs-abbr">{s.trait}</b><span className="sr-only">{TRAIT_NAMES[s.trait]}, {s.proficient ? "proficient" : "not proficient"}</span></span>
                          <Marks mods={sheet.rollMods.saves[s.trait]} />
                          <Rollable value={sign(s.modifier)} label={`Roll ${TRAIT_NAMES[s.trait]} saving roll, ${sign(s.modifier)}`} onRoll={rollRow("saving", TRAIT_NAMES[s.trait], s.modifier, sheet.rollMods.saves[s.trait])} />
                        </li>
                      ))}
                    </ul>
                  </Panel>

                  <Panel title="Passive skills" id="cs-passives">
                    <ul className="cs-rows">
                      {sheet.passives.map((p) => (
                        <li key={p.name}><span className="cs-skill-name"><b className="cs-abbr">{p.trait}</b>{p.name}</span><Plain value={p.value} /></li>
                      ))}
                    </ul>
                  </Panel>

                  <Panel title="Proficiencies and languages" id="cs-prof">
                    <dl className="cs-prof">
                      <div><dt>Weapons and armour</dt><dd>{sheet.proficiencies.weapons.join(", ") || "None yet"}</dd></div>
                      <div><dt>Tools and kits</dt><dd>{sheet.proficiencies.tools.join(", ") || "None yet"}</dd></div>
                      <div>
                        <dt>Languages</dt>
                        <dd>
                          {[...sheet.proficiencies.speaks, ...sheet.proficiencies.understands.map((l) => `${l} (understands only)`)].join(", ") || "None yet"}
                          {sheet.proficiencies.other && !sheet.proficiencies.speaks.length ? sheet.proficiencies.other : ""}
                        </dd>
                      </div>
                    </dl>
                  </Panel>
                </div>

                <div className="cs-col">
                  <section className="cs-skills" aria-labelledby="cs-skills-h">
                    <h2 id="cs-skills-h" className="sr-only">Skills</h2>
                    <ul className="cs-skill-list">
                      {skillsInOrder(sheet.skills).map((s) => (
                        <li key={s.skill} className="cs-skill">
                          <SkillTier step={s.step} />
                          <b className="cs-skill-trait" aria-hidden="true">{s.trait}</b>
                          <span className="cs-skill-label">{s.skill}<span className="sr-only">, {TRAIT_NAMES[s.trait]}, {STEP_LABEL[s.step].toLowerCase()}</span></span>
                          <Marks mods={sheet.rollMods.skills[s.skill]} />
                          <Rollable target value={sign(s.modifier)} label={`Roll ${s.skill}, ${sign(s.modifier)}`} onRoll={rollRow("skill", s.skill, s.modifier, sheet.rollMods.skills[s.skill])} />
                        </li>
                      ))}
                    </ul>
                    <ul className="cs-tier-legend" aria-label="What the marks mean">
                      {STEP_LABEL.map((l, i) => <li key={l}><SkillTier step={i as ProficiencyStep} />{l}</li>)}
                    </ul>
                  </section>
                </div>
              </div>
            </div>

            <div className="cs-right">
              <div className="cs-status" aria-label="Status">
                <section className="cs-tile cs-wp" aria-labelledby="cs-wp-h">
                  <div className="cs-tile-head"><h2 id="cs-wp-h" className="cs-tile-title">Willpower</h2><span className="count" aria-hidden>{ch.wp_max - ch.wp_used} / {ch.wp_max}</span></div>
                  <SlotGrid penalties label="Willpower slots" max={ch.wp_max} used={ch.wp_used} onChange={(n) => { buzz(n > ch.wp_used); patch(ch.id, { wp_used: n }); }} />
                  <WillpowerPenalty used={ch.wp_used} />
                </section>

                <ConditionsTile all={conditions} active={activeConditions} immunities={sheet.immunities} resistances={sheet.resistances} onChange={(ids) => { setActiveConditions(ids); save({ conditions: ids }); }} />

                <section className="cs-tile cs-despair" aria-label="Despair">
                  <h2 className="cs-tile-title">Despair</h2>
                  <DespairChip value={values[pool] ?? 0} adventure={pool} />
                </section>

                <div className="cs-stack">
                  <section className="cs-tile cs-evasion" aria-labelledby="cs-eva-h">
                    <h2 id="cs-eva-h" className="cs-tile-title">Evasion</h2>
                    <p className="cs-big">{sheet.evasion}</p>
                  </section>

                  <section className="cs-tile cs-speed" aria-labelledby="cs-speed-h">
                    <h2 id="cs-speed-h" className="cs-tile-title">Speed</h2>
                    <p className="cs-big" title={`${sheet.speed.note}. One grid square is 1.5m.`}>{sheet.speed.metres}m</p>
                    <p className="cs-tile-note">{sheet.speed.squares} squares</p>
                  </section>
                </div>

                <section className="cs-tile cs-armour" aria-labelledby="cs-arm-h">
                  <h2 id="cs-arm-h" className="cs-tile-title">Armour</h2>
                  {sheet.armour && <p className="cs-tile-note">{sheet.armour.name}</p>}
                  {ch.ar_max > 0 ? (
                    <SlotGrid onlyMax label="Armour slots" max={ch.ar_max} used={ch.ar_used} onChange={(n) => { buzz(n > ch.ar_used); patch(ch.id, { ar_used: n }); }} />
                  ) : (
                    <p className="cs-tile-note">No armour slots</p>
                  )}
                  <span className="cs-stepper" role="group" aria-label="Armour slots you have">
                    <button type="button" className="cs-step" aria-label="One fewer armour slot" disabled={ch.ar_max <= 0} onClick={() => patch(ch.id, { ar_max: ch.ar_max - 1, ar_used: Math.min(ch.ar_used, ch.ar_max - 1) })}>−</button>
                    <span aria-hidden>{ch.ar_max}</span>
                    <button type="button" className="cs-step" aria-label="One more armour slot" disabled={ch.ar_max >= MAX_SLOTS} onClick={() => patch(ch.id, { ar_max: ch.ar_max + 1 })}>+</button>
                  </span>
                </section>

                <section className="cs-tile cs-hp" aria-labelledby="cs-hp-h">
                  <div className="cs-tile-head"><h2 id="cs-hp-h" className="cs-tile-title">Hit points</h2><span className="count" aria-hidden>{ch.hp_max - ch.hp_used} / {ch.hp_max}</span></div>
                  <SlotGrid label="Hit point slots" max={ch.hp_max} used={ch.hp_used} onChange={(n) => { buzz(n > ch.hp_used); if (n > ch.hp_used) setFlash((f) => f + 1); patch(ch.id, { hp_used: n }); }} />
                  <div className="cs-damage">
                    {DAMAGE_SEVERITIES.map((d) => (
                      <button key={d.key} type="button" className="cs-hit" aria-label={`${d.label} damage, threshold ${sheet.thresholds[d.key]}. Mark ${d.cost} hit ${d.cost === 1 ? "point" : "points"}.`} onClick={() => takeDamage(d.key)}>
                        <span>{d.label}</span>
                        <b>{sheet.thresholds[d.key]}</b>
                      </button>
                    ))}
                  </div>
                  <p className="cs-tile-note">Press a damage level to mark its hit points. Twice your Massive threshold in one hit kills you.</p>
                  <p className="sr-only" role="status">{damageMsg}</p>
                </section>
              </div>

              <ActionTabs
                characterId={ch.id}
                sheet={sheet}
                play={play}
                save={save}
                loadout={{ weapons, traits: traitMods, proficiencyBonus: sheet.proficiencyBonus, onChange: (next) => { setWeapons(next); save({ loadout: next }); }, onRoll: askRoll }}
              />
            </div>
          </div>
          {saveError && <p className="err-text" role="alert">{saveError}</p>}
        </>
      )}

      <SyncBadge sync={sync} />
      <RollerDrawer characterId={ch.id} wpUsed={ch.wp_used} wpMax={ch.wp_max} request={rollRequest} setWillpower={(n) => patch(ch.id, { wp_used: n })} addDespair={(body) => addDespair(body, pool)} />
      {flash > 0 && <div className="mark-flash" key={flash} aria-hidden="true" />}
    </div>
  );
}

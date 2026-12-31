"use client";

import { Stepper } from "@/components/ui/Stepper";
import Link from "next/link";
import { useState } from "react";
import { ConditionNotice, CharacterBuild, WillpowerPenalty } from "@/components/Tracker";
import { DespairChip, usePolledDespair } from "@/components/Despair";
import { RollerDrawer, type RollRequest } from "@/components/roller/RollerDrawer";
import { NotificationFeed } from "@/components/sheet/NotificationFeed";
import { SlotGrid } from "@/components/SlotGrid";
import { SyncBadge, usePolledCharacters } from "@/components/usePolledCharacters";
import { DAMAGE_SEVERITIES, applyDamage } from "@/lib/damage";
import type { RuleCondition } from "@/lib/rules/conditions";
import type { Sheet } from "@/lib/hero/sheet";
import { TRAIT_NAMES, type InventoryItem, type ProficiencyStep, type Weapon } from "@/lib/hero/types";
import { despairPool, MAX_SLOTS, type Character } from "@/lib/types";
import { Inventory, MovesPanel, Notes, PassivesPanel } from "./ActionTabs";
import { HeroTabBar } from "./HeroTabBar";
import { HERO_TABS, largeTabOf, type HeroTab } from "./heroTabs";
import { LoadoutTab } from "./LoadoutTab";
import { VitalsStrip } from "./VitalsStrip";
import { useCarried } from "./useCarried";
import { Breakdown } from "./Breakdown";
import { ConditionsTile } from "./ConditionsTile";
import { Panel, Plain, Rollable, sign } from "./parts";
import { stateLabel, withStates } from "@/lib/hero/effectsApply";
import { rollBonuses, type RollAsk } from "./StatsTab";
import { CharacterLockup } from "./CharacterLockup";
import { ConditionBlocks, SkillList } from "./SkillList";
import { SkillTier } from "./SkillTier";
import { stateGains } from "@/lib/hero/rollModifiers";
import { furyAmount } from "@/lib/hero/furyBonus";
import { RestView } from "./RestView";
import { useSmallScreen } from "./useSmallScreen";
import { UseBoxes } from "./AbilitiesTab";
import { usePlay } from "./usePlay";
import { useSheetSave } from "./useSheetSave";

/**
 * The character sheet: everything about a Hero on one page. Traits and the slots that change in play run across the top;
 * below, a quarter of the width for bonuses, saving rolls and proficiencies, a quarter for skills, and half for
 * weapons and everything the Hero can do. Anything that can be rolled is a button that opens the dice roller.
 */
/** The order the rules list saving rolls in. The grid fills down the columns, so it reads STR, AGI, RES on the left and FOR, INT, PRE on the right. */
/** "Mystic Die" is stored with capitals; the sheet says "Mystic die" */
const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

const SAVE_ORDER = ["STR", "AGI", "RES", "FOR", "INT", "PRE"] as const;

export function CharacterSheet({ initial, despair, sheet, conditions, readOnly = false, readerNote, pool: shared }: { /** The adventure whose Despair this Hero feeds, when it is in one */ pool?: { key: string; label: string; /** The adventure is the Hero's current one: the feed is on */ live?: boolean }; initial: Character; despair: Record<string, number>; playerName: string; sheet: Sheet; conditions: RuleCondition[]; /** Someone reading another player's sheet: nothing they do here is saved, and the edit and rest links are left out */ readOnly?: boolean; readerNote?: string }) {
  const { chars, patch, sync } = usePolledCharacters([initial], `/api/characters/${initial.id}`, 2000, readOnly);
  const ch = chars[0] ?? initial;
  const pool = shared?.key ?? despairPool(ch);
  const poolLabel = shared?.label ?? pool;
  const { values, add: addDespair } = usePolledDespair(despair);
  const play = usePlay(initial.id, sheet.used, readOnly);
  const { save, error: saveError } = useSheetSave(initial.id, readOnly);
  const [view, setView] = useState<"sheet" | "breakdown" | "short" | "full" | "notes" | "imagery">("sheet");
  const [tab, setTab] = useState<HeroTab>("foundations"); // the open tab. Large screens always show Foundations and Skills on the left, so there it only picks the right half.
  const small = useSmallScreen();
  const [notes, setNotes] = useState(sheet.notes); // kept here so a rest can write into them
  const [flash, setFlash] = useState(0);
  const [damageMsg, setDamageMsg] = useState("");
  const [weapons, setWeapons] = useState<Weapon[]>(sheet.loadout);
  const [weaponLevels, setWeaponLevels] = useState<Record<string, number>>(sheet.weaponLevels);
  const [activeConditions, setActiveConditions] = useState<string[]>(sheet.conditions);
  const [rollRequest, setRollRequest] = useState<RollRequest | null>(null);
  // Every roll button opens a configure panel, ready for that roll. Nothing rolls until Roll is pressed there.
  const askRoll = (ask: RollAsk) => setRollRequest((r) => ({ ...ask, id: (r?.id ?? 0) + 1 }));
  const carried = useCarried({ characterId: initial.id, sheet, save: (b) => { if (!readOnly) save(b); } });
  const largeTab = largeTabOf(tab);

  const traitMods = Object.fromEntries(sheet.traits.map((t) => [t.trait, t.modifier])) as Record<(typeof sheet.traits)[number]["trait"], number>;
  const linked = new Set(sheet.abilities.map((a) => a.resourceKey)); // uses shown on their feature, not as boxes
  const spendable = sheet.resources.filter((r) => r.spendable && !linked.has(r.key));
  const dice = sheet.resources.filter((r) => !r.spendable);
  const fury = sheet.resources.find((r) => r.name === "Fury");

  // Defiant (humans and half-humans): offered in the roll dialogue on action rolls, and marked on the same use count the Passives list shows
  const defiantAb = sheet.abilities.find((a) => a.key === "species:defiant");
  const defiantKey = "ability:species:defiant";
  const defiantOffer = defiantAb
    ? {
        text: defiantAb.text,
        used: (play.used[defiantKey] ?? 0) >= (defiantAb.uses ?? 1),
        use: () => play.set(defiantKey, (play.used[defiantKey] ?? 0) + 1, true),
        giveBack: () => void play.set(defiantKey, Math.max(0, (play.used[defiantKey] ?? 0) - 1)),
      }
    : null;

  const buzz = (marking: boolean) => {
    try {
      navigator.vibrate?.(marking ? 20 : 10);
    } catch {
      /* no vibration */
    }
  };
  const mark = (kind: "hp" | "wp" | "ar", n: number) => {
    const used = kind === "hp" ? ch.hp_used : kind === "wp" ? ch.wp_used : ch.ar_used;
    buzz(n > used);
    if (kind === "hp" && n > used) setFlash((f) => f + 1);
    patch(ch.id, kind === "hp" ? { hp_used: n } : kind === "wp" ? { wp_used: n } : { ar_used: n });
  };
  const takeDamage = (severity: (typeof DAMAGE_SEVERITIES)[number]["key"]) => {
    const r = applyDamage(ch.hp_used, ch.hp_max, severity);
    if (r.marked === 0) return setDamageMsg(ch.hp_max === 0 ? "No hit point slots are unlocked." : "No hit points left to mark.");
    buzz(true);
    setFlash((n) => n + 1);
    patch(ch.id, { hp_used: r.used }, { level: severity });
    setDamageMsg(`${r.marked} hit ${r.marked === 1 ? "point" : "points"} marked; ${r.remaining} remaining.`);
  };

  const inFury = !!play.used["state:fury"];
  const active = inFury ? ["fury"] : [];
  // Abilities that add to Evasion or the thresholds only in a state: the ones switched on count, the rest wait
  const effectStates = [...new Set(sheet.effects.map((r) => r.state).filter((x): x is string => !!x))];
  const onStates = effectStates.filter((x) => !!play.used[`state:${x}`]);
  const evasion = withStates(sheet.evasion, sheet.effects, "evasion", onStates);
  const major = withStates(sheet.thresholds.major, sheet.effects, "threshold.major", onStates);
  const thresholds = { minor: withStates(sheet.thresholds.minor, sheet.effects, "threshold.minor", onStates), major, severe: major * 2, massive: major * 4 };
  const toggleStates = effectStates.filter((x) => x !== "fury");
  const gains = inFury ? sheet.abilities.map((a) => stateGains(a.text)).find((g) => g?.state.toLowerCase() === "fury")?.items : undefined;
  const rollRow = (kind: "skill" | "saving", name: string, modifier: number, mods?: Parameters<typeof rollBonuses>[0]) => () =>
    askRoll({ kind, label: name, modifier, ...rollBonuses(mods, active) });

  const loadoutProps = { weapons, traits: traitMods, proficiencyBonus: sheet.proficiencyBonus, levels: weaponLevels, /** Levels travel with the loadout, so a saved level and the weapons never disagree */ onChange: (next: Weapon[], levels?: Record<string, number>, inventory?: InventoryItem[]) => { if (readOnly) return; setWeapons(next); if (levels) setWeaponLevels(levels); save({ loadout: next, ...(levels ? { weaponLevels: levels } : {}), ...(inventory ? { inventory } : {}) }); }, onRoll: askRoll, /** The Fury damage to add while the Hero is in Fury */ furyDamage: inFury && fury ? furyAmount(fury) : 0 };
  /** Each tab's content is drawn once and shown or hidden by the stylesheet from data-active and data-large, so nothing jumps when the window changes size. On small screens every panel is a tab panel. On large screens only the four on the right are; Foundations and Skills are ordinary sections. */
  const right = new Set<HeroTab>(["passives", "moves", "loadout", "inventory"]);
  const panelProps = (key: HeroTab) => {
    const isPanel = small || right.has(key);
    return { id: `cs-panel-${key}`, "data-sec": key, role: isPanel ? ("tabpanel" as const) : undefined, "aria-labelledby": isPanel ? `${small ? "cs-tab-i" : "cs-tab-t"}-${key}` : undefined };
  };
  const evasionStates = toggleStates.length > 0 ? (
    <div className="cs-states" role="group" aria-label="States that change Evasion and thresholds">
      {toggleStates.map((x) => {
        const on = !!play.used[`state:${x}`];
        const rows = sheet.effects.filter((r) => r.state === x);
        const tip = rows.map((r) => `${r.source}: ${r.amount > 0 ? "+" : ""}${r.amount} ${r.target.replace("threshold.", "").replace("evasion", "Evasion")}`).join(", ");
        return <button key={x} type="button" className="cs-state" aria-pressed={on} title={tip} disabled={readOnly} onClick={() => play.set(`state:${x}`, on ? 0 : 1)}>{stateLabel(x)}</button>;
      })}
    </div>
  ) : null;

  return (
    <div className="cs" data-readonly={readOnly || undefined} data-fury={inFury || undefined} data-active={tab} data-large={largeTab}>
      <CharacterLockup name={ch.name} portrait={sheet.portrait} build={<CharacterBuild ch={ch} />} editHref={readOnly ? undefined : `/c/${ch.id}/edit`} />

      {readOnly && <p className="note cs-readonly-note" role="note">{readerNote ?? "You are reading this sheet. You can look around and roll, but nothing you do here is saved."}</p>}

      <section className="cs-despair-solo" aria-label="Despair">
        <h2 className="sr-only">Despair</h2>
        <DespairChip value={values[pool] ?? 0} adventure={poolLabel} />
      </section>

      {inFury && (
        <div className="cs-fury" role="status">
          <div>
            <p><strong>You are in Fury.</strong> Fury lasts 1 minute, and ends early if you run out of Hit Points, fall unconscious or fail to maintain it.</p>
            {gains && (
              <ul>{gains.map((g) => <li key={g}>{g}</li>)}</ul>
            )}
          </div>
          <button type="button" className="cs-fury-end" onClick={() => play.set("state:fury", 0)}>End Fury</button>
        </div>
      )}

      {!sheet.complete && !readOnly && (
        <div className="note unfinished" role="note">
          This Hero isn’t finished, so some numbers may be missing. <Link className="standalone" href={`/c/${ch.id}/edit`}>Finish {sheet.name || "your Hero"}</Link>
        </div>
      )}

      {view === "short" || view === "full" ? (
        <RestView
          kind={view}
          sheet={sheet}
          ch={ch}
          patch={patch}
          play={play}
          notes={notes}
          onNotes={(text) => { setNotes(text); save({ notes: text }); }}
          onDone={() => setView("sheet")}
        />
      ) : view === "breakdown" ? (
        <>
          <p className="cs-back"><button type="button" className="link-action" onClick={() => setView("sheet")}>Back to the hero sheet</button></p>
          <Breakdown sheet={sheet} />
        </>
      ) : view === "notes" ? (
        <>
          <p className="cs-back"><button type="button" className="link-action" onClick={() => setView("sheet")}>Back to the hero sheet</button></p>
          <Notes sheet={{ ...sheet, notes }} save={(b) => { if (readOnly) return; if (typeof b.notes === "string") setNotes(b.notes); save(b); }} />
        </>
      ) : view === "imagery" ? (
        <>
          <p className="cs-back"><button type="button" className="link-action" onClick={() => setView("sheet")}>Back to the hero sheet</button></p>
          <section className="cs-imagery" aria-labelledby="cs-imagery-h">
            <h2 id="cs-imagery-h" className="cs-rest-title">Imagery</h2>
            <p className="muted">No images for this Hero yet.</p>
          </section>
        </>
      ) : (
        <>
          <ConditionNotice ch={ch} />

          <div className="cs-layout">
            <div className="cs-right">
              <VitalsStrip
                ch={ch}
                mark={mark}
                setArmourMax={(n) => patch(ch.id, { ar_max: n, ar_used: Math.min(ch.ar_used, n) })}
                thresholds={thresholds}
                onDamage={takeDamage}
                damageMsg={damageMsg}
                evasion={evasion}
                speed={sheet.speed}
                evasionStates={evasionStates}
              />
              <HeroTabBar variant="icons" value={tab} onChange={setTab} />

              <div className="cs-status" aria-label="Status">
                <section className="cs-tile cs-wp" aria-labelledby="cs-wp-h">
                  <div className="cs-tile-head"><h2 id="cs-wp-h" className="cs-tile-title">Willpower</h2><span className="count" aria-hidden>{ch.wp_max - ch.wp_used} / {ch.wp_max}</span></div>
                  <SlotGrid penalties label="Willpower slots" max={ch.wp_max} used={ch.wp_used} onChange={(n) => mark("wp", n)} />
                  <WillpowerPenalty used={ch.wp_used} />
                </section>

                <ConditionsTile all={conditions} active={activeConditions} immunities={sheet.immunities} resistances={sheet.resistances} onChange={(ids) => { if (readOnly) return; setActiveConditions(ids); save({ conditions: ids }); }} />

                <div className="cs-stack">
                  <section className="cs-tile cs-evasion" aria-labelledby="cs-eva-h">
                    <h2 id="cs-eva-h" className="cs-tile-title">Evasion</h2>
                    <p className="cs-big">{evasion}</p>
                    {evasionStates}
                  </section>

                  <section className="cs-tile cs-speed" aria-labelledby="cs-speed-h">
                    <h2 id="cs-speed-h" className="cs-tile-title">Speed</h2>
                    <p className="cs-big" title={`${sheet.speed.note}. One grid square is 1.5m.`}>{sheet.speed.metres}m</p>
                    <p className="cs-tile-note">{sheet.speed.squares} squares</p>
                  </section>
                </div>

                <section className="cs-tile cs-armour" aria-labelledby="cs-arm-h">
                  <h2 id="cs-arm-h" className="cs-tile-title">Armour</h2>
                  {sheet.armour && <p className="cs-tile-note">{sheet.armour.name}{sheet.shield ? ` and ${sheet.shield.name}` : ""}</p>}
                  {!sheet.armour && sheet.shield && <p className="cs-tile-note">{sheet.shield.name}</p>}
                  {ch.ar_max > 0 ? (
                    <SlotGrid onlyMax label="Armour slots" max={ch.ar_max} used={ch.ar_used} onChange={(n) => mark("ar", n)} />
                  ) : (
                    <p className="cs-tile-note">No armour slots</p>
                  )}
                  <Stepper group="Armour slots you have" value={ch.ar_max} max={MAX_SLOTS} fewer="One fewer armour slot" more="One more armour slot" onChange={(n) => patch(ch.id, n < ch.ar_max ? { ar_max: n, ar_used: Math.min(ch.ar_used, n) } : { ar_max: n })} />
                </section>

                <section className="cs-tile cs-hp" aria-labelledby="cs-hp-h">
                  <div className="cs-tile-head"><h2 id="cs-hp-h" className="cs-tile-title">Hit points</h2><span className="count" aria-hidden>{ch.hp_max - ch.hp_used} / {ch.hp_max}</span></div>
                  <SlotGrid label="Hit point slots" max={ch.hp_max} used={ch.hp_used} onChange={(n) => mark("hp", n)} />
                  <div className="cs-damage">
                    {DAMAGE_SEVERITIES.map((d) => (
                      <button key={d.key} type="button" className="cs-hit" aria-label={`${d.label} damage, threshold ${thresholds[d.key]}. Mark ${d.cost} hit ${d.cost === 1 ? "point" : "points"}.`} onClick={() => takeDamage(d.key)}>
                        <span>{d.label}</span>
                        <b>{thresholds[d.key]}</b>
                      </button>
                    ))}
                  </div>
                  <p className="cs-tile-note">Press a damage level to mark its hit points. Twice your Massive threshold in one hit kills you.</p>
                  {!small && <p className="sr-only" role="status">{damageMsg}</p>}
                </section>
              </div>

              <HeroTabBar variant="text" value={largeTab} onChange={setTab} />
              <section className="cs-panel" {...panelProps("passives")}><PassivesPanel sheet={sheet} play={play} /></section>
              <section className="cs-panel" {...panelProps("moves")}><MovesPanel sheet={sheet} play={play} /></section>
              <section className="cs-panel" {...panelProps("loadout")}><LoadoutTab sheet={sheet} loadout={loadoutProps} carried={carried} tab={setTab} /></section>
              <section className="cs-panel" {...panelProps("inventory")}>
                <Inventory characterId={ch.id} sheet={{ ...sheet, notes }} save={(b) => { if (readOnly) return; save(b); }} loadout={loadoutProps} carried={carried} />
              </section>
            </div>

            <div className="cs-left">
              <section className="cs-found" {...panelProps("foundations")}>
                <h2 className="sr-only">Foundations</h2>
                <h3 className="sr-only">Trait scores</h3>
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

                <div className="cs-col cs-found-col">
                  <Panel title="Saving rolls" id="cs-saves">
                    <ul className="cs-save-grid">
                      {SAVE_ORDER.map((t) => sheet.saves.find((x) => x.trait === t)).filter((x): x is (typeof sheet.saves)[number] => !!x).map((sv) => {
                        const mods = sheet.rollMods.saves[sv.trait];
                        return (
                          <li key={sv.trait} className="cs-save">
                            <SkillTier step={sv.proficient ? 2 : 0} />
                            <b className="cs-skill-trait" aria-hidden="true">{sv.trait}</b>
                            <Rollable target value={sign(sv.modifier)} label={`Roll ${TRAIT_NAMES[sv.trait]} saving roll, ${sign(sv.modifier)}`} onRoll={rollRow("saving", TRAIT_NAMES[sv.trait], sv.modifier, mods)} />
                            <span className="sr-only">{TRAIT_NAMES[sv.trait]} saving roll, {sv.proficient ? "proficient" : "not proficient"}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <ConditionBlocks all markers active={active} effects={Object.values(sheet.rollMods.saves).flatMap((m) => m?.effects ?? [])} />
                  </Panel>

                  <Panel title="Bonuses" id="cs-bonuses">
                    <ul className="cs-rows cs-bonus-rows">
                      <li><span>Proficiency bonus</span><Plain value={sign(sheet.proficiencyBonus)} /></li>
                      {/* Casting is not a roll: each power that needs one has its own button, which adds this */}
                      {sheet.casting.map((c) => (
                        <li key={c.kind}>
                          <span>{c.kind} modifier</span>
                          <Plain value={sign(c.modifier)} />
                        </li>
                      ))}
                      {dice.map((r) => (
                        <li key={r.key}>
                          <span>{sentence(r.name)}</span>
                          <Rollable target value={`${r.count}d4`} label={`Roll ${sentence(r.name)}, ${r.count}d4`} onRoll={() => askRoll({ kind: "die", label: r.name, modifier: 0, dice: { d4: r.count } })} />
                        </li>
                      ))}
                      {fury && <li className={inFury ? "cs-fury-row" : undefined}><span>Fury damage bonus</span><Plain value={sign(furyAmount(fury))} /></li>}
                    </ul>
                    {spendable.map((r) => (
                      <div key={r.key} className="use-row">
                        <p className="use-name">{r.name === "Fury" ? "Fury usages" : r.name}{r.refresh ? <span className="muted"> · back after a {r.refresh === "short" ? "short" : "full"} rest</span> : null}</p>
                        <UseBoxes label={r.name} count={r.count} used={play.used[r.key] ?? 0} onChange={(n) => play.set(r.key, n)} />
                      </div>
                    ))}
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
              </section>

              <section className="cs-skills-tab" {...panelProps("skills")}>
                <h2 className="sr-only">Skills</h2>
                <SkillList sheet={sheet} onRoll={askRoll} active={active} />
              </section>
            </div>
          </div>
          <p className="cs-more-links">
            {!readOnly && <button type="button" className="link-action" onClick={() => setView("short")}>Short rest</button>}
            {!readOnly && <button type="button" className="link-action" onClick={() => setView("full")}>Full rest</button>}
            <button type="button" className="link-action" onClick={() => setView("breakdown")}>Breakdown</button>
            <button type="button" className="link-action" onClick={() => setView("notes")}>Background and notes</button>
            <button type="button" className="link-action" onClick={() => setView("imagery")}>Imagery</button>
          </p>
          {saveError && <p className="err-text" role="alert">{saveError}</p>}
        </>
      )}

      <SyncBadge sync={sync} />
      <NotificationFeed adventureId={shared?.live ? shared.key : null} />
      <RollerDrawer feed={!readOnly ? { adventureId: shared?.live ? shared.key : null, name: ch.name, avatar: sheet.portrait ?? null } : undefined} characterId={ch.id} wpUsed={ch.wp_used} wpMax={ch.wp_max} request={rollRequest} readOnly={readOnly} pathSheet={sheet} dying={activeConditions.includes("dying")} spent={play.used} markUse={(k) => play.set(`ability:${k}`, 1, true)} defiant={defiantOffer} setWillpower={(n) => patch(ch.id, { wp_used: n }, { quiet: true })} addDespair={(body) => addDespair(body, pool)} />
      {flash > 0 && <div className="mark-flash" key={flash} aria-hidden="true" />}
    </div>
  );
}

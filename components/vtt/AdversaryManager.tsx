"use client";

import { useMemo, useState } from "react";
import { StatBlock } from "@/components/vtt/StatBlock";
import type { Adversary, Kind } from "@/lib/groups/adversaries";
import { toolChoices, toolFromCard, weaponFromCard, weaponGroups } from "@/lib/vtt/itemPick";
import { ADVERSARY_TYPES, blankEnvironment, blankSheet, FEATURE_CATEGORIES, suggest, TIERS, typeDef, type Feature, type Sheet, type Tool, type Weapon } from "@/lib/vtt/adversaries";

const send = (url: string, method: string, body?: unknown) => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);

function Field({ id, label, hint, className, children }: { id: string; label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`field${className ? ` ${className}` : ""}`}>
      <label htmlFor={id}>{label}</label>
      {hint ? <p className="hint" id={`${id}-hint`}>{hint}</p> : null}
      {children}
    </div>
  );
}

/** A whole-number field that lets you clear it while typing and only reports a value when it is a number */
function NumField({ id, label, hint, value, onChange, min = 0, max = 240 }: { id: string; label: string; hint?: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <Field id={id} label={label} hint={hint} className="num">
      <input id={id} inputMode="numeric" aria-describedby={hint ? `${id}-hint` : undefined} value={text ?? String(value)} onFocus={() => setText(String(value))} onBlur={() => setText(null)}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isInteger(n) && n >= min && n <= max) onChange(n);
        }} />
    </Field>
  );
}

/** Which numbers still match what the type and tier would suggest, so they follow a change of type or tier but never overwrite an edit */
const followsSuggestion = (s: Sheet) => {
  const g = suggest(s.type, s.tier);
  return { difficulty: s.difficulty === g.difficulty, major: s.major === g.major && s.severe === g.severe && s.massive === g.massive, hp: s.hp === g.hp, triggerPool: s.triggerPool === g.triggerPool };
};

const facts = (a: Adversary) => (a.kind === "adversary" ? `${typeDef(a.sheet.type)?.label} · ${TIERS[a.sheet.tier]?.label} · Difficulty ${a.sheet.difficulty} · HP ${a.sheet.hp}` : a.sheet.features.length ? `${a.sheet.features.length} feature${a.sheet.features.length === 1 ? "" : "s"}` : "No features yet");

function Editor({ adventureId, kind, item, onSaved, onCancel }: { adventureId: string; kind: Kind; item: Adversary | null; onSaved: (a: Adversary) => void; onCancel: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [s, setS] = useState<Sheet>(item?.sheet ?? (kind === "adversary" ? blankSheet() : blankEnvironment()));
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState("");
  const [changing, setChanging] = useState<number | null>(null);
  const [toolPick, setToolPick] = useState("");
  const [changingTool, setChangingTool] = useState<number | null>(null);
  const tools = useMemo(toolChoices, []);
  const groups = useMemo(weaponGroups, []);
  const adv = kind === "adversary";
  const noun = adv ? "adversary" : "environment";
  const set = <K extends keyof Sheet>(k: K, v: Sheet[K]) => setS((p) => ({ ...p, [k]: v }));

  function retype(type: string, tier: number) {
    setS((p) => {
      const keep = followsSuggestion(p);
      const g = suggest(type, tier);
      const was = suggest(p.type, p.tier).attack;
      return { ...p, type, tier, weapons: p.weapons.map((w) => (w.attack === was ? { ...w, attack: g.attack } : w)), difficulty: keep.difficulty ? g.difficulty : p.difficulty, ...(keep.major ? { major: g.major, severe: g.severe, massive: g.massive } : {}), hp: keep.hp ? g.hp : p.hp, triggerPool: keep.triggerPool ? g.triggerPool : p.triggerPool };
    });
  }
  function resetNumbers() {
    const g = suggest(s.type, s.tier);
    setS((p) => ({ ...p, difficulty: g.difficulty, major: g.major, severe: g.severe, massive: g.massive, hp: g.hp, triggerPool: g.triggerPool }));
  }
  const setWeapon = (i: number, patch: Partial<Weapon>) => set("weapons", s.weapons.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  const setTool = (i: number, patch: Partial<Tool>) => set("tools", s.tools.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const setFeature = (i: number, patch: Partial<Feature>) => set("features", s.features.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const proficient = suggest(s.type, s.tier).attack;

  async function save() {
    if (busy) return;
    if (!name.trim()) return setStatus("Enter a name.");
    setBusy(true);
    setStatus("");
    const res = await send(`/api/adventures/${adventureId}/adversaries${item ? `/${item.id}` : ""}`, item ? "PUT" : "POST", { kind, name: name.trim(), sheet: s });
    setBusy(false);
    if (!res?.ok) return setStatus("That did not save. Check the name is 60 characters or fewer, then try again.");
    onSaved(((await res.json()) as { item: Adversary }).item);
  }

  return (
    <form className="opp-form stack" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
      <button type="button" className="link-action" onClick={onCancel}>Back</button>
      <h2 className="opp-h">{item ? `Edit ${item.name}` : `New ${noun}`}</h2>

      <fieldset className="opp-set">
        <legend>About</legend>
        <Field id="opp-name" label="Name"><input id="opp-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={status === "Enter a name." || undefined} /></Field>
        <Field id="opp-desc" label="What the Heroes see" hint="A short, vivid paragraph."><textarea id="opp-desc" rows={3} maxLength={1500} value={s.description} onChange={(e) => set("description", e.target.value)} /></Field>
      </fieldset>

      {adv ? (
        <>
          <fieldset className="opp-set">
            <legend>Type and tier</legend>
            <Field id="opp-type" label="Type" hint={typeDef(s.type)?.role}>
              <select id="opp-type" value={s.type} onChange={(e) => retype(e.target.value, s.tier)}>
                {ADVERSARY_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label} ({t.bp} Battle Point{t.bp === 1 ? "" : "s"})</option>)}
              </select>
            </Field>
            <Field id="opp-tier" label="Tier" hint="Compared with the party's level.">
              <select id="opp-tier" value={s.tier} onChange={(e) => retype(s.type, Number(e.target.value))}>
                {TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.label} ({t.levels})</option>)}
              </select>
            </Field>
          </fieldset>

          <fieldset className="opp-set">
            <legend>Numbers</legend>
            <p className="note">These start from the rules for the type and tier. Change any of them; they stay as you set them. Print final values, so nobody does sums at the table.</p>
            <div className="opp-numbers">
              <NumField id="opp-diff" label="Difficulty" value={s.difficulty} min={1} max={40} onChange={(n) => set("difficulty", n)} />
              <NumField id="opp-hp" label="HP slots" value={s.hp} min={1} max={40} onChange={(n) => set("hp", n)} />
              <NumField id="opp-trig" label="Trigger moves" value={s.triggerPool} min={0} max={12} onChange={(n) => set("triggerPool", n)} />
              <NumField id="opp-maj" label="Major threshold" value={s.major} min={1} max={60} onChange={(n) => set("major", n)} />
              <NumField id="opp-sev" label="Severe threshold" value={s.severe} min={1} max={120} onChange={(n) => set("severe", n)} />
              <NumField id="opp-mas" label="Massive threshold" value={s.massive} min={1} max={240} onChange={(n) => set("massive", n)} />
            </div>
            <Field id="opp-xd" label="Other Difficulties" hint="Only if the fiction splits them, for example Mental 20."><input id="opp-xd" value={s.extraDifficulties} maxLength={60} onChange={(e) => set("extraDifficulties", e.target.value)} /></Field>
            <button type="button" className="link-action" onClick={resetNumbers}>Reset the numbers to the rules</button>
          </fieldset>

          <fieldset className="opp-set">
            <legend>Weapons</legend>
            <p className="note">Take weapons from the item cards: damage, type, distance and properties come with them. Attack is {proficient >= 0 ? "+" : ""}{proficient} for a weapon it is proficient with, +0 without.</p>
            {s.weapons.length > 0 ? (
              <ul className="opp-list">
                {s.weapons.map((w, i) => (
                  <li key={i}>
                    <div className="opp-row">
                      <p className="opp-name">{w.name || "New weapon"}</p>
                      <p className="opp-links">
                        <button type="button" className="link-action" aria-expanded={changing === i} onClick={() => setChanging(changing === i ? null : i)}>{changing === i ? "Done" : "Change"}<span className="sr-only"> {w.name || `weapon ${i + 1}`}</span></button>
                        <button type="button" className="link-action" onClick={() => { set("weapons", s.weapons.filter((_, j) => j !== i)); setChanging(null); }}>Remove<span className="sr-only"> {w.name || `weapon ${i + 1}`}</span></button>
                      </p>
                    </div>
                    <p className="opp-facts">{w.attack >= 0 ? "+" : ""}{w.attack} · {w.damage || "no damage set"}{w.damageType ? ` ${w.damageType}` : ""}{w.range ? ` · ${w.range}` : ""}{w.properties ? ` · ${w.properties}` : ""}</p>
                    <label className="check"><input type="checkbox" checked={w.attack === proficient && proficient !== 0} onChange={(e) => setWeapon(i, { attack: e.target.checked ? proficient : 0 })} /> <span>Proficient with it</span></label>
                    {changing === i ? (
                      <div className="opp-item">
                        <p className="note">{w.itemId ? "This weapon comes from an item card. Change a number only if this adversary's own features alter it, and fold the bonus in." : "Build it here. Print final numbers."}</p>
                        <Field id={`w-n-${i}`} label="Name"><input id={`w-n-${i}`} value={w.name} maxLength={60} onChange={(e) => setWeapon(i, { name: e.target.value })} /></Field>
                        <div className="opp-numbers">
                          <NumField id={`w-a-${i}`} label="Attack" value={w.attack} min={-10} max={40} onChange={(n) => setWeapon(i, { attack: n })} />
                          <Field id={`w-d-${i}`} label="Damage" className="num"><input id={`w-d-${i}`} value={w.damage} maxLength={24} placeholder="2d8+4" onChange={(e) => setWeapon(i, { damage: e.target.value })} /></Field>
                          <Field id={`w-t-${i}`} label="Damage type" className="num"><input id={`w-t-${i}`} value={w.damageType} maxLength={8} placeholder="PHY" onChange={(e) => setWeapon(i, { damageType: e.target.value })} /></Field>
                          <Field id={`w-r-${i}`} label="Range" className="num"><input id={`w-r-${i}`} value={w.range} maxLength={24} placeholder="Far" onChange={(e) => setWeapon(i, { range: e.target.value })} /></Field>
                        </div>
                        <Field id={`w-p-${i}`} label="Properties" hint="For example Reload 2, Powercell."><input id={`w-p-${i}`} value={w.properties} maxLength={120} onChange={(e) => setWeapon(i, { properties: e.target.value })} /></Field>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {s.weapons.length < 12 ? (
              <>
                <Field id="w-pick" label="Add a weapon from the item cards">
                  <select id="w-pick" value={pick} onChange={(e) => setPick(e.target.value)}>
                    <option value="">Choose a weapon</option>
                    {groups.map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.weapons.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </Field>
                <p className="opp-links">
                  {pick ? <button type="button" className="link-action" onClick={() => { const w = weaponFromCard(pick, proficient); if (w) { set("weapons", [...s.weapons, w]); setPick(""); } }}>Add this weapon</button> : null}
                  <button type="button" className="link-action" onClick={() => { set("weapons", [...s.weapons, { name: "", attack: proficient, damage: "", damageType: "", range: "", properties: "", itemId: "" }]); setChanging(s.weapons.length); }}>Build a new weapon instead</button>
                </p>
              </>
            ) : null}
          </fieldset>

          <fieldset className="opp-set">
            <legend>Proficient tools</legend>
            <p className="note">Optional. A proficient tool changes a number, such as the Difficulty to undo its work. Say what it changes, as a final number.</p>
            {s.tools.length > 0 ? (
              <ul className="opp-list">
                {s.tools.map((t, i) => (
                  <li key={i}>
                    <div className="opp-row">
                      <p className="opp-name">{t.name || "New tool"}</p>
                      <p className="opp-links">
                        <button type="button" className="link-action" aria-expanded={changingTool === i} onClick={() => setChangingTool(changingTool === i ? null : i)}>{changingTool === i ? "Done" : "Say what it changes"}<span className="sr-only"> for {t.name || `tool ${i + 1}`}</span></button>
                        <button type="button" className="link-action" onClick={() => { set("tools", s.tools.filter((_, j) => j !== i)); setChangingTool(null); }}>Remove<span className="sr-only"> {t.name || `tool ${i + 1}`}</span></button>
                      </p>
                    </div>
                    <p className="opp-facts">{t.effect || "Nothing says what it changes yet"}</p>
                    {changingTool === i ? (
                      <div className="opp-item">
                        {!t.itemId ? <Field id={`t-n-${i}`} label="Name"><input id={`t-n-${i}`} value={t.name} maxLength={60} onChange={(e) => setTool(i, { name: e.target.value })} /></Field> : null}
                        <Field id={`t-e-${i}`} label="What it changes" hint="For example: Difficulty 20 to undo its slicing."><input id={`t-e-${i}`} value={t.effect} maxLength={160} onChange={(e) => setTool(i, { effect: e.target.value })} /></Field>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {s.tools.length < 8 ? (
              <>
                <Field id="t-pick" label="Add a tool from the item cards">
                  <select id="t-pick" value={toolPick} onChange={(e) => setToolPick(e.target.value)}>
                    <option value="">Choose a tool</option>
                    {tools.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </Field>
                <p className="opp-links">
                  {toolPick ? <button type="button" className="link-action" onClick={() => { const t = toolFromCard(toolPick); if (t) { set("tools", [...s.tools, t]); setChangingTool(s.tools.length); setToolPick(""); } }}>Add this tool</button> : null}
                  <button type="button" className="link-action" onClick={() => { set("tools", [...s.tools, { name: "", effect: "", itemId: "" }]); setChangingTool(s.tools.length); }}>Add a tool that has no card</button>
                </p>
              </>
            ) : null}
          </fieldset>

          <fieldset className="opp-set">
            <legend>Motivations</legend>
            {(["goal", "method", "anchor", "attitude"] as const).map((k) => (
              <Field key={k} id={`opp-${k}`} label={k[0].toUpperCase() + k.slice(1)}><input id={`opp-${k}`} value={s[k]} maxLength={200} onChange={(e) => set(k, e.target.value)} /></Field>
            ))}
          </fieldset>
        </>
      ) : null}

      <fieldset className="opp-set">
        <legend>Features</legend>
        <p className="note">{adv ? "Aim for three to five. Give each a category so the action economy is clear at a glance." : "One or two: Passives, Trigger moves, Despair Features or Countdowns. An environment never waits for the Focus."}</p>
        {s.features.map((f, i) => (
          <div className="opp-item" key={i}>
            <Field id={`f-n-${i}`} label="Feature"><input id={`f-n-${i}`} value={f.name} maxLength={60} onChange={(e) => setFeature(i, { name: e.target.value })} /></Field>
            <Field id={`f-c-${i}`} label="Category">
              <select id={`f-c-${i}`} value={f.category} onChange={(e) => setFeature(i, { category: e.target.value as Feature["category"] })}>
                {FEATURE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field id={`f-x-${i}`} label="Cost" hint="Leave empty if free. Despair Features: say whether it uses the Move."><input id={`f-x-${i}`} value={f.cost} maxLength={40} placeholder="1 Despair" onChange={(e) => setFeature(i, { cost: e.target.value })} /></Field>
            <Field id={`f-t-${i}`} label="What it does"><textarea id={`f-t-${i}`} rows={2} maxLength={1200} value={f.text} onChange={(e) => setFeature(i, { text: e.target.value })} /></Field>
            <button type="button" className="link-action" onClick={() => set("features", s.features.filter((_, j) => j !== i))}>Remove<span className="sr-only"> feature {f.name || i + 1}</span></button>
          </div>
        ))}
        {s.features.length < 16 ? <button type="button" className="link-action" onClick={() => set("features", [...s.features, { name: "", category: "Passive", cost: "", text: "" }])}>{s.features.length ? "Add another feature" : "Add a feature"}</button> : null}
      </fieldset>

      <fieldset className="opp-set">
        <legend>Information</legend>
        <Field id="opp-info" label="What the Heroes can learn" hint="Freely available, hidden, additional. Optional."><textarea id="opp-info" rows={3} maxLength={1200} value={s.info} onChange={(e) => set("info", e.target.value)} /></Field>
      </fieldset>

      {status ? <p className="err-text" role="status">{status}</p> : null}
      <div className="actions opp-actions">
        <button type="submit" className="btn" disabled={busy}>Save {noun}</button>
        <button type="button" className="link-action" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

type Mode = { t: "list" } | { t: "view"; id: string } | { t: "edit"; item: Adversary | null } | { t: "remove"; id: string };

/** The searchable list of adversaries or environments, one at a time to read, edit or remove */
export function AdversaryManager({ adventureId, kind, initial }: { adventureId: string; kind: Kind; initial: Adversary[] }) {
  const [items, setItems] = useState(initial);
  const [mode, setMode] = useState<Mode>({ t: "list" });
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [status, setStatus] = useState("");
  const adv = kind === "adversary";
  const noun = adv ? "adversary" : "environment";
  const plural = adv ? "adversaries" : "environments";

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => (!q || i.name.toLowerCase().includes(q) || i.sheet.description.toLowerCase().includes(q) || i.sheet.features.some((f) => f.name.toLowerCase().includes(q))) && (!typeFilter || i.sheet.type === typeFilter) && (tierFilter === "" || String(i.sheet.tier) === tierFilter));
  }, [items, query, typeFilter, tierFilter]);

  const upsert = (a: Adversary) => {
    setItems((all) => [...all.filter((x) => x.id !== a.id), a].sort((x, y) => x.name.localeCompare(y.name, "en", { sensitivity: "base" })));
    setMode({ t: "view", id: a.id });
  };

  async function duplicate(a: Adversary) {
    const res = await send(`/api/adventures/${adventureId}/adversaries`, "POST", { kind, name: `${a.name} copy`.slice(0, 60), sheet: a.sheet });
    if (res?.ok) upsert(((await res.json()) as { item: Adversary }).item);
    else setStatus("That did not copy. Try again.");
  }
  async function remove(a: Adversary) {
    const res = await send(`/api/adventures/${adventureId}/adversaries/${a.id}`, "DELETE");
    if (!res?.ok) return setStatus("That did not remove. Try again.");
    setItems((all) => all.filter((x) => x.id !== a.id));
    setMode({ t: "list" });
    setStatus(`${a.name} removed.`);
  }

  if (mode.t === "edit") return <Editor adventureId={adventureId} kind={kind} item={mode.item} onSaved={upsert} onCancel={() => setMode(mode.item ? { t: "view", id: mode.item.id } : { t: "list" })} />;

  const current = mode.t === "view" || mode.t === "remove" ? items.find((i) => i.id === mode.id) : undefined;
  if (mode.t === "remove" && current) {
    return (
      <div className="opp-page stack">
        <h2 className="opp-h">Remove {current.name}?</h2>
        <p className="delete-warning">This also removes every token of it from the scenes in this adventure. It cannot be undone.</p>
        <div className="actions opp-actions">
          <button type="button" className="btn danger" onClick={() => void remove(current)}>Remove {noun}</button>
          <button type="button" className="link-action" onClick={() => setMode({ t: "view", id: current.id })}>Cancel</button>
        </div>
        {status ? <p className="err-text" role="status">{status}</p> : null}
      </div>
    );
  }
  if (mode.t === "view" && current) {
    return (
      <div className="opp-page stack">
        <button type="button" className="link-action" onClick={() => { setStatus(""); setMode({ t: "list" }); }}>Back to {plural}</button>
        <StatBlock name={current.name} kind={kind} sheet={current.sheet} level={2} />
        <p className="opp-links">
          <button type="button" className="link-action" onClick={() => setMode({ t: "edit", item: current })}>Edit<span className="sr-only"> {current.name}</span></button>
          <button type="button" className="link-action" onClick={() => void duplicate(current)}>Make a copy<span className="sr-only"> of {current.name}</span></button>
          <button type="button" className="link-action" onClick={() => setMode({ t: "remove", id: current.id })}>Remove<span className="sr-only"> {current.name}</span></button>
        </p>
        {status ? <p className="err-text" role="status">{status}</p> : null}
      </div>
    );
  }

  return (
    <div className="opp-page stack">
      {items.length > 0 ? (
        <div className="opp-filters">
          <Field id="opp-q" label={`Search ${plural}`}><input id="opp-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></Field>
          {adv ? (
            <>
              <Field id="opp-ft" label="Type">
                <select id="opp-ft" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="">Any</option>
                  {ADVERSARY_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </Field>
              <Field id="opp-fr" label="Tier">
                <select id="opp-fr" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
                  <option value="">Any</option>
                  {TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.label}</option>)}
                </select>
              </Field>
            </>
          ) : null}
        </div>
      ) : null}
      <p className="note" role="status">{status || (items.length === 0 ? `You have no ${plural} yet.` : `Showing ${shown.length} of ${items.length}.`)}</p>
      {shown.length > 0 ? (
        <ul className="opp-list">
          {shown.map((a) => (
            <li key={a.id}>
              <button type="button" className="link-action" onClick={() => { setStatus(""); setMode({ t: "view", id: a.id }); }}>{a.name}</button>
              <p className="opp-facts">{facts(a)}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="actions opp-actions">
        <button type="button" className="btn" onClick={() => setMode({ t: "edit", item: null })}>Add an {noun}</button>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { StatBlock } from "@/components/vtt/StatBlock";
import type { Adversary, Kind } from "@/lib/groups/adversaries";
import { ADVERSARY_TYPES, blankEnvironment, blankSheet, FEATURE_CATEGORIES, suggest, TIERS, typeDef, type Feature, type Sheet, type Weapon } from "@/lib/vtt/adversaries";

const send = (url: string, method: string, body?: unknown) => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);

/** A whole-number field that lets you clear it while typing and only reports a value when it is a number */
function NumField({ id, label, value, onChange, min = 0, max = 240 }: { id: string; label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <div className="adv-field">
      <label className="dash-label" htmlFor={id}>{label}</label>
      <input id={id} className="dash-input" inputMode="numeric" value={text ?? String(value)} onFocus={() => setText(String(value))} onBlur={() => setText(null)}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isInteger(n) && n >= min && n <= max) onChange(n);
        }} />
    </div>
  );
}

/** Which numbers still match what the type and tier would suggest, so they follow a change of type or tier but never overwrite an edit */
const followsSuggestion = (s: Sheet) => {
  const g = suggest(s.type, s.tier);
  return { difficulty: s.difficulty === g.difficulty, major: s.major === g.major && s.severe === g.severe && s.massive === g.massive, hp: s.hp === g.hp, triggerPool: s.triggerPool === g.triggerPool };
};

function Editor({ adventureId, kind, item, onSaved, onCancel }: { adventureId: string; kind: Kind; item: Adversary | null; onSaved: (a: Adversary) => void; onCancel: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [s, setS] = useState<Sheet>(item?.sheet ?? (kind === "adversary" ? blankSheet() : blankEnvironment()));
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const adv = kind === "adversary";
  const set = <K extends keyof Sheet>(k: K, v: Sheet[K]) => setS((p) => ({ ...p, [k]: v }));

  function retype(type: string, tier: number) {
    setS((p) => {
      const keep = followsSuggestion(p);
      const g = suggest(type, tier);
      return { ...p, type, tier, difficulty: keep.difficulty ? g.difficulty : p.difficulty, ...(keep.major ? { major: g.major, severe: g.severe, massive: g.massive } : {}), hp: keep.hp ? g.hp : p.hp, triggerPool: keep.triggerPool ? g.triggerPool : p.triggerPool };
    });
  }
  function resetNumbers() {
    const g = suggest(s.type, s.tier);
    setS((p) => ({ ...p, difficulty: g.difficulty, major: g.major, severe: g.severe, massive: g.massive, hp: g.hp, triggerPool: g.triggerPool }));
  }
  const setWeapon = (i: number, patch: Partial<Weapon>) => set("weapons", s.weapons.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  const setFeature = (i: number, patch: Partial<Feature>) => set("features", s.features.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const proficient = suggest(s.type, s.tier).attack;

  async function save() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setStatus("");
    const res = await send(`/api/adventures/${adventureId}/adversaries${item ? `/${item.id}` : ""}`, item ? "PUT" : "POST", { kind, name: name.trim(), sheet: s });
    setBusy(false);
    if (!res?.ok) return setStatus("That did not save. Check the name (up to 60 characters) and try again.");
    onSaved(((await res.json()) as { item: Adversary }).item);
  }

  return (
    <form className="adv-editor" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h2 className="dash-h">{item ? `Edit ${item.name}` : adv ? "New adversary" : "New environment"}</h2>
      <div className="adv-field wide">
        <label className="dash-label" htmlFor="adv-name">Name</label>
        <input id="adv-name" className="dash-input wide" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="adv-field wide">
        <label className="dash-label" htmlFor="adv-desc">Physical description</label>
        <textarea id="adv-desc" className="dash-input wide" rows={3} maxLength={1500} value={s.description} onChange={(e) => set("description", e.target.value)} />
      </div>
      {adv ? (
        <>
          <div className="adv-row">
            <div className="adv-field">
              <label className="dash-label" htmlFor="adv-type">Type</label>
              <select id="adv-type" className="dash-input" value={s.type} onChange={(e) => retype(e.target.value, s.tier)}>
                {ADVERSARY_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label} ({t.bp} BP)</option>)}
              </select>
            </div>
            <div className="adv-field">
              <label className="dash-label" htmlFor="adv-tier">Tier</label>
              <select id="adv-tier" className="dash-input" value={s.tier} onChange={(e) => retype(s.type, Number(e.target.value))}>
                {TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.label} ({t.levels})</option>)}
              </select>
            </div>
          </div>
          <p className="hint">{typeDef(s.type)?.role}. Numbers start from the rules for this type and tier. Change any you like; they stay as you set them.</p>
          <div className="adv-row">
            <NumField id="adv-diff" label="Difficulty" value={s.difficulty} min={1} max={40} onChange={(n) => set("difficulty", n)} />
            <div className="adv-field">
              <label className="dash-label" htmlFor="adv-xd">Other Difficulties</label>
              <input id="adv-xd" className="dash-input" value={s.extraDifficulties} maxLength={60} placeholder="Mental 20" onChange={(e) => set("extraDifficulties", e.target.value)} />
            </div>
            <NumField id="adv-maj" label="Major" value={s.major} min={1} max={60} onChange={(n) => set("major", n)} />
            <NumField id="adv-sev" label="Severe" value={s.severe} min={1} max={120} onChange={(n) => set("severe", n)} />
            <NumField id="adv-mas" label="Massive" value={s.massive} min={1} max={240} onChange={(n) => set("massive", n)} />
            <NumField id="adv-hp" label="HP slots" value={s.hp} min={1} max={40} onChange={(n) => set("hp", n)} />
            <NumField id="adv-trig" label="Trigger moves" value={s.triggerPool} min={0} max={12} onChange={(n) => set("triggerPool", n)} />
          </div>
          <button type="button" className="btn quiet" onClick={resetNumbers}>Reset the numbers to the rules</button>

          <h3 className="adv-sub">Weapons</h3>
          <p className="hint">Print the final attack bonus: {proficient >= 0 ? "+" : ""}{proficient} with a weapon it is proficient with, +0 without. Damage comes from the weapon card.</p>
          {s.weapons.map((w, i) => (
            <div className="adv-row" key={i}>
              <div className="adv-field"><label className="dash-label" htmlFor={`w-n-${i}`}>Weapon</label><input id={`w-n-${i}`} className="dash-input" value={w.name} maxLength={60} onChange={(e) => setWeapon(i, { name: e.target.value })} /></div>
              <NumField id={`w-a-${i}`} label="Attack" value={w.attack} min={-10} max={40} onChange={(n) => setWeapon(i, { attack: n })} />
              <div className="adv-field"><label className="dash-label" htmlFor={`w-d-${i}`}>Damage</label><input id={`w-d-${i}`} className="dash-input" value={w.damage} maxLength={24} placeholder="2d8+4" onChange={(e) => setWeapon(i, { damage: e.target.value })} /></div>
              <div className="adv-field"><label className="dash-label" htmlFor={`w-t-${i}`}>Type</label><input id={`w-t-${i}`} className="dash-input" value={w.damageType} maxLength={8} placeholder="PHY" onChange={(e) => setWeapon(i, { damageType: e.target.value })} /></div>
              <div className="adv-field"><label className="dash-label" htmlFor={`w-r-${i}`}>Range</label><input id={`w-r-${i}`} className="dash-input" value={w.range} maxLength={24} placeholder="Standard" onChange={(e) => setWeapon(i, { range: e.target.value })} /></div>
              <button type="button" className="btn quiet" onClick={() => set("weapons", s.weapons.filter((_, j) => j !== i))}>Remove<span className="sr-only"> weapon {w.name || i + 1}</span></button>
            </div>
          ))}
          <button type="button" className="btn quiet" disabled={s.weapons.length >= 12} onClick={() => set("weapons", [...s.weapons, { name: "", attack: proficient, damage: "", damageType: "", range: "" }])}>Add a weapon</button>
          <div className="adv-field wide">
            <label className="dash-label" htmlFor="adv-tools">Proficient tools</label>
            <input id="adv-tools" className="dash-input wide" value={s.tools} maxLength={200} placeholder="Slicer kit (Difficulty 20 to undo its work)" onChange={(e) => set("tools", e.target.value)} />
          </div>
          <h3 className="adv-sub">Motivations</h3>
          <div className="adv-row">
            {(["goal", "method", "anchor", "attitude"] as const).map((k) => (
              <div className="adv-field" key={k}><label className="dash-label" htmlFor={`adv-${k}`}>{k[0].toUpperCase() + k.slice(1)}</label><input id={`adv-${k}`} className="dash-input" value={s[k]} maxLength={200} onChange={(e) => set(k, e.target.value)} /></div>
            ))}
          </div>
        </>
      ) : null}

      <h3 className="adv-sub">Features</h3>
      <p className="hint">{adv ? "Aim for 3 to 5. Label each one so the action economy is clear at a glance." : "One or two: Passives, Trigger moves, Despair Features and Countdowns. An environment never waits for the Focus."}</p>
      {s.features.map((f, i) => (
        <div className="adv-feature" key={i}>
          <div className="adv-row">
            <div className="adv-field"><label className="dash-label" htmlFor={`f-n-${i}`}>Feature</label><input id={`f-n-${i}`} className="dash-input" value={f.name} maxLength={60} onChange={(e) => setFeature(i, { name: e.target.value })} /></div>
            <div className="adv-field">
              <label className="dash-label" htmlFor={`f-c-${i}`}>Category</label>
              <select id={`f-c-${i}`} className="dash-input" value={f.category} onChange={(e) => setFeature(i, { category: e.target.value as Feature["category"] })}>
                {FEATURE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="adv-field"><label className="dash-label" htmlFor={`f-x-${i}`}>Cost</label><input id={`f-x-${i}`} className="dash-input" value={f.cost} maxLength={40} placeholder="1 Despair" onChange={(e) => setFeature(i, { cost: e.target.value })} /></div>
          </div>
          <div className="adv-field wide"><label className="dash-label" htmlFor={`f-t-${i}`}>What it does</label><textarea id={`f-t-${i}`} className="dash-input wide" rows={2} maxLength={1200} value={f.text} onChange={(e) => setFeature(i, { text: e.target.value })} /></div>
          <button type="button" className="btn quiet" onClick={() => set("features", s.features.filter((_, j) => j !== i))}>Remove<span className="sr-only"> feature {f.name || i + 1}</span></button>
        </div>
      ))}
      <button type="button" className="btn quiet" disabled={s.features.length >= 16} onClick={() => set("features", [...s.features, { name: "", category: "Passive", cost: "", text: "" }])}>Add a feature</button>
      <div className="adv-field wide">
        <label className="dash-label" htmlFor="adv-info">Information available</label>
        <textarea id="adv-info" className="dash-input wide" rows={2} maxLength={1200} value={s.info} placeholder="Freely available, hidden, additional" onChange={(e) => set("info", e.target.value)} />
      </div>
      <div className="scene-row-btns">
        <button type="submit" className="btn quiet" disabled={busy || !name.trim()}>Save</button>
        <button type="button" className="btn quiet" onClick={onCancel}>Cancel</button>
      </div>
      <p className="hint" role="status">{status}</p>
    </form>
  );
}

/** The searchable list of adversaries or environments, with a builder */
export function AdversaryManager({ adventureId, kind, initial }: { adventureId: string; kind: Kind; initial: Adversary[] }) {
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState<Adversary | "new" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const adv = kind === "adversary";

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => (!q || i.name.toLowerCase().includes(q) || i.sheet.description.toLowerCase().includes(q) || i.sheet.features.some((f) => f.name.toLowerCase().includes(q))) && (!typeFilter || i.sheet.type === typeFilter) && (tierFilter === "" || String(i.sheet.tier) === tierFilter));
  }, [items, query, typeFilter, tierFilter]);

  const upsert = (a: Adversary) => {
    setItems((all) => [...all.filter((x) => x.id !== a.id), a].sort((x, y) => x.name.localeCompare(y.name, "en", { sensitivity: "base" })));
    setEditing(null);
    setOpen(a.id);
  };

  async function duplicate(a: Adversary) {
    const res = await send(`/api/adventures/${adventureId}/adversaries`, "POST", { kind, name: `${a.name} copy`.slice(0, 60), sheet: a.sheet });
    if (res?.ok) upsert(((await res.json()) as { item: Adversary }).item);
    else setStatus("That did not copy. Try again.");
  }
  async function remove(a: Adversary) {
    const res = await send(`/api/adventures/${adventureId}/adversaries/${a.id}`, "DELETE");
    if (res?.ok) setItems((all) => all.filter((x) => x.id !== a.id));
    else setStatus("That did not remove. Try again.");
    setConfirm(null);
  }

  if (editing) return <Editor adventureId={adventureId} kind={kind} item={editing === "new" ? null : editing} onSaved={upsert} onCancel={() => setEditing(null)} />;
  return (
    <div className="adv-list">
      <div className="scene-row-btns">
        <label className="sr-only" htmlFor="adv-q">Search {adv ? "adversaries" : "environments"}</label>
        <input id="adv-q" type="search" className="dash-input wide" placeholder={`Search ${adv ? "adversaries" : "environments"}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        {adv ? (
          <>
            <label className="sr-only" htmlFor="adv-ft">Type</label>
            <select id="adv-ft" className="dash-input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">Any type</option>
              {ADVERSARY_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <label className="sr-only" htmlFor="adv-fr">Tier</label>
            <select id="adv-fr" className="dash-input" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
              <option value="">Any tier</option>
              {TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.label}</option>)}
            </select>
          </>
        ) : null}
        <button type="button" className="btn quiet" onClick={() => setEditing("new")}>{adv ? "New adversary" : "New environment"}</button>
      </div>
      <p className="hint" role="status">{status || (items.length === 0 ? `No ${adv ? "adversaries" : "environments"} yet. Build the first one.` : `${shown.length} of ${items.length}`)}</p>
      <ul className="scene-list">
        {shown.map((a) => (
          <li className="scene-row" key={a.id}>
            <div className="scene-row-head">
              <p className="scene-row-name">
                {a.name}
                {adv ? <span className="adv-meta"> {typeDef(a.sheet.type)?.label} · {TIERS[a.sheet.tier]?.label} · HP {a.sheet.hp}</span> : null}
              </p>
              <div className="scene-row-btns">
                <button type="button" className="btn quiet" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>{open === a.id ? "Hide" : "View"}<span className="sr-only"> {a.name}</span></button>
                <button type="button" className="btn quiet" onClick={() => setEditing(a)}>Edit<span className="sr-only"> {a.name}</span></button>
                <button type="button" className="btn quiet" onClick={() => void duplicate(a)}>Copy<span className="sr-only"> {a.name}</span></button>
                {confirm === a.id ? (
                  <>
                    <button type="button" className="btn quiet" onClick={() => void remove(a)}>Confirm: remove, and its tokens in every scene</button>
                    <button type="button" className="btn quiet" onClick={() => setConfirm(null)}>Keep it</button>
                  </>
                ) : (
                  <button type="button" className="btn quiet" onClick={() => setConfirm(a.id)}>Remove<span className="sr-only"> {a.name}</span></button>
                )}
              </div>
            </div>
            {open === a.id ? <StatBlock name={a.name} kind={kind} sheet={a.sheet} /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

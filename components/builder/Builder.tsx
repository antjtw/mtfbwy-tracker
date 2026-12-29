"use client";
import { speciesOf } from "@/lib/hero/halfHuman";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import { CAREER_BLURBS, ORIGIN_BLURBS, SPECIES_BLURBS } from "@/lib/hero/data/blurbs";
import { CAREER_FEATURES, ORIGIN_FEATURES, SPECIES_FEATURES } from "@/lib/hero/data/features";
import { ancestryOf } from "@/lib/hero/ancestry";
import { bookOf, SPECIES_BY_BOOK, type Book } from "@/lib/hero/data/species";
import { HalfHumanPicker } from "./HalfHumanPicker";
import { AncestryPicker } from "./AncestryPicker";
import { careerAllowed, originAllowed, packOfBook, pathAllowed } from "@/lib/hero/packs";
import { ARCHETYPE_FEATURES, archetypeKey, CAREERS, ORIGINS, PATHS, PATH_BY_ID, SPECIES_BY_ID, CAREER_BY_ID, ORIGIN_BY_ID } from "@/lib/hero/data";
import { describeGrants, grantTags, oneLine, playerNotes } from "@/lib/hero/describe";
import { archetypeSource, pathSource } from "@/lib/hero/data/pathSource";
import { byBookThenName, CAREER_GROUP, ORIGIN_GROUP, SPECIES_IMAGE } from "@/lib/hero/data/pickInfo";
import { arrayLeft, careerKey, choiceKey, cleanTraitArray, computeHero, emptyHero, originKey, pathKey, speciesKey, subspeciesKey, TIER0_KEY } from "@/lib/hero/engine";
import { tier0Pool } from "@/lib/hero/powers";
import { armourById, weaponById } from "@/lib/hero/data/itemSource";
import { EquipmentStep } from "./EquipmentStep";
import { STEPS, type StepKey, stepProblems } from "@/lib/hero/steps";
import { partCopy, partProblems, partsFor } from "@/lib/hero/parts";
import { ALL_SKILLS } from "@/lib/hero/steps";
import { isLanguageChoice, SPECIES_LANGUAGES } from "@/lib/hero/data/languages";
import { LanguagePicker } from "./LanguagePicker";
import { LanguageChecklist } from "./LanguageChecklist";
import { SKILL_TEXT, TRAIT_TEXT } from "@/lib/hero/data/skillInfo";
import { type Card, type Hero, SKILLS, STEP_NAMES, TRAIT_NAMES, TRAITS, type Trait } from "@/lib/hero/types";
import { CheckList, ChoiceFields, Gain, RadioList } from "./fields";
import { PickRows, SpeciesCards } from "./PickLists";
import { EditOverview, LOCKED_AT_LEVEL_2 } from "./EditOverview";
import { tasksFor } from "@/lib/hero/overview";

const sign = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

const pathMore = (p: (typeof PATHS)[number]) => [
  `Saving roll proficiency: ${p.saves.map((t) => TRAIT_NAMES[t]).join(" and ")}`,
  `Weapon proficiency: ${p.weaponProficiency}`,
  ...(p.casting ? [`${p.casting.kind} (${TRAIT_NAMES[p.casting.trait]} + proficiency)`] : []),
  ...(p.resource.kind === "die" ? [`${p.resource.name}: 1d4`] : p.resource.kind === "fury" ? ["Fury: +2 damage, 2 uses"] : p.resource.kind === "assess" ? ["Assess stances"] : []),
  `Archetypes: ${p.archetypes.filter((a) => !a.locked).map((a) => a.name).join(", ")}`,
];

interface EditMode {
  characterId: string;
  hero: Hero;
}

export function Builder({ playerId, playerName, adventures, edit, cards, mine, packs }: { playerId: string; playerName: string; adventures: readonly string[]; edit?: EditMode; cards: Card[]; /** An account's own Hero: no player or adventure to choose, saved to the account */ mine?: boolean; /** Content packs this account has on; species from other books are hidden (the Hero's current species always stays) */ packs?: readonly string[] }) {
  const router = useRouter();
  const params = useSearchParams();
  /** Creating an account Hero: each step is a task from the overview, and finishing one returns there */
  const hub = !!mine && !edit;
  /** Each step is a task from an overview page: the create overview, or the edit overview */
  const hubbed = hub || !!edit;
  const storageKey = edit ? `mtfbwy-edit-${edit.characterId}` : `mtfbwy-draft-${playerId}`;
  const [hero, setHero] = useState<Hero>(() => (edit ? { ...emptyHero(), ...edit.hero, traitArray: cleanTraitArray(edit.hero.traitArray) } : emptyHero()));
  // Editing an existing Hero skips the adventure, which the tracker already has; Powers only appears when there's a pick to make
  const extraPowers = useMemo(() => computeHero(hero).powers.extraTier0Force, [hero]);
  // Everything is grouped by content pack: without a pack on, its species, origins, careers and paths are not offered
  const packSet = useMemo(() => (packs ? new Set(packs) : null), [packs]);
  const steps = useMemo(() => STEPS.filter((s) => !((edit || mine) && s.key === "adventure") && !(hubbed && (s.key === "identity" || s.key === "review")) && !(s.key === "powers" && extraPowers === 0)), [edit, mine, hub, extraPowers]);
  const step: StepKey = steps.find((s) => s.key === params.get("step"))?.key ?? steps[0].key;
  const index = steps.findIndex((s) => s.key === step);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [adventure, setAdventure] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  // A refresh shouldn't lose the draft, so it lives in this tab's session storage
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as { hero?: Hero; adventure?: string };
        if (saved.hero) setHero(edit ? { ...emptyHero(), ...saved.hero, traitArray: cleanTraitArray(saved.hero.traitArray ?? emptyHero().traitArray), startingLevel: edit.hero.startingLevel, levelLog: edit.hero.levelLog, imported: edit.hero.imported, equipment: edit.hero.equipment } : { ...emptyHero(), ...saved.hero, traitArray: cleanTraitArray(saved.hero.traitArray ?? emptyHero().traitArray) });
        if (typeof saved.adventure === "string") setAdventure(saved.adventure);
      }
    } catch {
      // No storage available: the draft just lives in memory
    }
    setLoaded(true);
  }, [storageKey, edit]);
  useEffect(() => {
    if (!loaded) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ hero, adventure }));
    } catch {
      // Ignore
    }
  }, [hero, adventure, loaded, storageKey]);

  // Each step is its own screen: put focus on its heading so a screen reader starts there
  useEffect(() => {
    setShowProblems(false);
    setSaved(null);
    const h1 = document.querySelector("h1");
    h1?.setAttribute("tabindex", "-1");
    h1?.focus();
    window.scrollTo({ top: 0 });
  }, [step, params]);

  const d = useMemo(() => computeHero(hero), [hero]);
  // One decision per page: a step can be several pages (the choice, its kind, then each further decision)
  const parts = useMemo(() => partsFor(hero, step), [hero, step]);
  const part = parts.find((p) => p.key === params.get("part")) ?? parts[0];
  const partIndex = parts.indexOf(part);
  const problems = step === "species" || step === "origin" || step === "career" || step === "path" ? partProblems(hero, step, part) : stepProblems(hero, step);

  const patch = useCallback((fn: (h: Hero) => Hero) => setHero((h) => fn(h)), []);
  const setChoice = (key: string, v: string | string[]) => patch((h) => ({ ...h, choices: { ...h.choices, [key]: v } }));
  const dropChoices = (h: Hero, ...prefixes: string[]) => Object.fromEntries(Object.entries(h.choices).filter(([k]) => !prefixes.some((p) => k.startsWith(p))));

  // Only the address changes, so this stays in the browser: router.push would ask the server to render the whole page again for every step
  const go = (key: StepKey, partKey?: string) => window.history.pushState(null, "", `?step=${key}${partKey && partKey !== "pick" ? `&part=${partKey}` : ""}`);
  /** Move on from this page: the next page of the step, or the overview (or the next step) when that was the last */
  const advanceFrom = (h: Hero) => {
    const ps = partsFor(h, step);
    const i = ps.findIndex((p) => p.key === part.key);
    if (i >= 0 && i < ps.length - 1) return go(step, ps[i + 1].key);
    if (edit) return router.push(`/c/${edit.characterId}/edit`);
    if (hub && step !== "review") return router.push("/heroes/new");
    go(steps[Math.min(index + 1, steps.length - 1)].key);
  };
  /** A choice made with a "Select this ..." link: make it, save the draft, and move on */
  const choose = (fn: (h: Hero) => Hero) => {
    const nh = fn(hero);
    setHero(nh);
    try { sessionStorage.setItem(storageKey, JSON.stringify({ hero: nh, adventure })); } catch { /* the draft just isn't kept */ }
    advanceFrom(nh);
  };
  const next = (e: React.FormEvent) => {
    e.preventDefault();
    if (problems.length) {
      setShowProblems(true);
      setTimeout(() => summaryRef.current?.focus(), 0);
      return;
    }
    advanceFrom(hero);
  };

  async function create() {
    setBusy(true);
    setSaveError(null);
    try {
      const res = await fetch(mine ? "/api/my/heroes" : "/api/heroes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mine ? { hero } : { playerId, hero, adventure }) });
      if (res.status === 201) {
        const { id } = (await res.json()) as { id: string };
        try { sessionStorage.removeItem(storageKey); } catch { /* ignore */ }
        router.push(`/c/${id}`);
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { issues?: { message: string }[] };
      setSaveError(body.issues?.length ? body.issues.map((i) => i.message).join(". ") : "Couldn’t save your Hero. Try again.");
    } catch {
      setSaveError("Couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!edit) return;
    setBusy(true);
    setSaveError(null);
    try {
      const res = await fetch(`/api/heroes/${edit.characterId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hero }) });
      const body = (await res.json().catch(() => ({}))) as { complete?: boolean; issues?: { message: string }[] };
      if (res.ok) {
        try { sessionStorage.removeItem(storageKey); } catch { /* ignore */ }
        if (body.complete) {
          router.push(`/c/${edit.characterId}`);
          router.refresh();
          return;
        }
        setSaved((body.issues ?? []).map((i) => i.message));
        return;
      }
      setSaveError(body.issues?.length ? body.issues.map((i) => i.message).join(". ") : "Couldn’t save your Hero. Try again.");
    } catch {
      setSaveError("Couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const species = speciesOf(hero.species);
  const sub = species?.subspecies?.find((s) => s.id === hero.species.subspeciesId);
  const origin = ORIGIN_BY_ID[hero.origin.id];
  const path = PATH_BY_ID[hero.path.id];
  const career = CAREER_BY_ID[hero.career.id];
  const archetypeFeature = path && hero.path.archetypeId ? ARCHETYPE_FEATURES[archetypeKey(path.id, hero.path.archetypeId)]?.find((f) => f.level === 1) : undefined;

  const titles: Record<StepKey, string> = {
    adventure: "Choose an adventure",
    species: "Select a species",
    origin: "Select an origin",
    path: "Select a path",
    career: "Select a career",
    equipment: "Select equipment",
    powers: "Choose your powers",
    traits: "Assign your traits",
    identity: "Name your Hero",
    review: edit ? "Review and save" : "Review your Hero",
  };
  const lede: Record<StepKey, string> = {
    adventure: "Which story is this Hero part of? You can leave it for now and add it later.",
    species: "Where you come from shapes your body, your senses and your threshold for pain.",
    origin: "What you lived through before the story began.",
    path: "How you fight, and what you believe in. You’ll pick your archetype and two skills.",
    career: "The work that kept you alive. A skill you already have becomes Expertise.",
    equipment: "What you carry into the story. This step is optional, and you can come back to it.",
    powers: "Your origin, path and career each open up an extra Tier 0 Force power. Basic Force powers come with you already.",
    traits: "Place the array +2, +1, +1, +0, +0, −1 across your six traits. Everything you’ve chosen so far is added on top.",
    identity: "Who is your Hero?",
    review: edit ? "Check everything, then save. You can save a half-finished Hero and come back to it." : "Check everything, then create your Hero and start tracking.",
  };

  /** Several languages on one page. Pantoran-style (two separate answers) fills each answer in turn; a list answer (a droid's five) is kept as a list. */
  const languagesPage = (p: Extract<typeof part, { kind: "languages" }>) => {
    const keys = p.choices.map((c) => choiceKey(p.sourceKey, c.id));
    const mine = SPECIES_LANGUAGES[species?.name ?? ""] ?? { speaks: [] as string[] };
    const values = keys.length > 1 ? keys.map((k) => hero.choices[k]).filter((v): v is string => typeof v === "string" && !!v) : ((v) => (Array.isArray(v) ? v : typeof v === "string" && v ? v.split(/\s*,\s*/) : []))(hero.choices[keys[0]]);
    const taken = Object.entries(hero.choices).filter(([k, v]) => !keys.includes(k) && /language(-\d+)?$/.test(k) && typeof v === "string" && v).map(([, v]) => v as string);
    const set = (names: string[]) =>
      patch((h) => ({
        ...h,
        choices: keys.length > 1 ? { ...h.choices, ...Object.fromEntries(keys.map((k, i) => [k, names[i] ?? ""])) } : { ...h.choices, [keys[0]]: names },
      }));
    return <LanguageChecklist values={values} n={p.n} onChange={set} speaks={mine.speaks} understands={mine.understands ?? []} taken={taken} packs={packs} />;
  };

  /** One choice on its own page. A single pick is a list with a "Select this ..." link; several picks, or typed answers, use fields and Continue. */
  const choicePage = (p: Extract<typeof part, { kind: "choice" }>) => {
    const key = choiceKey(p.sourceKey, p.choice.id);
    const c = p.choice;
    const current = hero.choices[key];
    const currentId = Array.isArray(current) ? current[0] : current;
    const pick = (id: string | string[]) => choose((h) => ({ ...h, choices: { ...h.choices, [key]: id } }));
    if (c.kind === "text" && isLanguageChoice(c.id)) {
      const mine = SPECIES_LANGUAGES[species?.name ?? ""] ?? { speaks: [] as string[] };
      const taken = Object.entries(hero.choices).filter(([k, v]) => k !== key && /language(-\d+)?$/.test(k) && typeof v === "string" && v).map(([, v]) => v as string);
      return <LanguagePicker value={typeof current === "string" ? current : ""} onSelect={(name) => pick(name)} speaks={mine.speaks} understands={mine.understands ?? []} taken={taken} packs={packs} />;
    }
    if (c.kind === "skill" && c.n === 1) {
      return <PickRows legend={c.label} noun="skill" value={currentId} onSelect={(id) => pick([id])} items={(c.options ?? ALL_SKILLS).map((s) => ({ id: s, name: `${s} (${SKILLS.find((x) => x.name === s)?.trait ?? ""})`, blurb: SKILL_TEXT[s] }))} />;
    }
    if (c.kind === "trait") {
      return <PickRows legend={c.label} noun="trait" value={currentId} onSelect={(id) => pick(id)} items={(c.options ?? TRAITS).map((t) => ({ id: t, name: `${TRAIT_NAMES[t]} (${t})`, blurb: TRAIT_TEXT[t] }))} />;
    }
    if (c.kind === "bundle") {
      return <PickRows legend={c.label} noun="option" value={currentId} onSelect={(id) => pick(id)} items={c.options.map((o) => ({ id: o.id, name: o.label, blurb: describeGrants(o.grants).join(". ") || undefined }))} />;
    }
    return <ChoiceFields hero={hero} setChoice={setChoice} sourceKey={p.sourceKey} choices={[c]} />;
  };

  /** Pages where picking an option is the whole decision: no Continue button, the link moves on */
  const autoAdvance =
    ((step === "species" || step === "origin" || step === "career") && part.kind !== "languages" && part.kind !== "otherhalf" && (part.kind !== "choice" || (part.choice.kind === "skill" ? part.choice.n === 1 : part.choice.kind === "text" ? isLanguageChoice(part.choice.id) : true))) ||
    (step === "path" && part.kind !== "pathskills") ||
    step === "adventure";

  const copy = step === "species" || step === "origin" || step === "career" || step === "path" ? partCopy(part, hero, step) : null;

  // A Hero that has taken a level keeps its build, unless it was brought in from the old tracker and is not finished yet (it still needs choices made)
  const lockedEdit = !!edit && edit.hero.levelLog.length > 0 && !edit.hero.imported;
  if (edit && (!params.get("step") || (lockedEdit && LOCKED_AT_LEVEL_2.includes(step)))) {
    return (
      <EditOverview
        characterId={edit.characterId}
        name={hero.identity.name}
        onName={(v) => patch((h) => ({ ...h, identity: { ...h.identity, name: v } }))}
        tasks={tasksFor(hero).filter((t) => t.step !== "levels")}
        locked={lockedEdit}
        busy={busy}
        saveError={saveError}
        saved={saved}
        onSave={saveEdit}
      />
    );
  }

  return (
    <>
      <PageHeading title={copy?.title ?? titles[step]}>
        <p className="lede">{copy?.lede ?? lede[step]}</p>
        {!hubbed && <p className="step-count">Step {index + 1} of {steps.length}: {steps[index].label} · {playerName}</p>}
      </PageHeading>

      {showProblems && problems.length > 0 && (
        <div className="error-summary" role="alert" tabIndex={-1} ref={summaryRef}>
          <strong>There’s something to sort first</strong>
          <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}

      <form onSubmit={next} noValidate className="builder-form">
        {step === "adventure" && (
          <PickRows
            legend="Adventure"
            noun="adventure"
            value={adventure || "__none"}
            items={[{ id: "__none", name: "None for now", blurb: "You can add an adventure later." }, ...adventures.map((a) => ({ id: a, name: a }))]}
            onSelect={(id) => {
              const a = id === "__none" ? "" : id;
              setAdventure(a);
              try { sessionStorage.setItem(storageKey, JSON.stringify({ hero, adventure: a })); } catch { /* the draft just isn't kept */ }
              advanceFrom(hero);
            }}
          />
        )}

        {step === "species" && (
          part.kind === "otherhalf" ? (
            <HalfHumanPicker value={hero.species} onChange={(next, reset) => patch((h) => ({ ...h, species: next, ...(reset ? { choices: dropChoices(h, "species:", "subspecies:") } : {}) }))} />
          ) : part.kind === "kind" && species?.subspecies ? (
            <AncestryPicker
              species={species}
              value={hero.species}
              available={species.subspecies.filter((s) => !s.book || !packs || packs.includes(packOfBook(s.book as Book)) || s.id === hero.species.subspeciesId || s.id === hero.species.mixedWithId)}
              onChange={(next) => choose((h) => (next.subspeciesId === h.species.subspeciesId && next.mixedWithId === h.species.mixedWithId ? h : { ...h, species: next, choices: dropChoices(h, "subspecies:") }))}
            />
          ) : part.kind === "languages" ? (
            languagesPage(part)
          ) : part.kind === "choice" ? (
            choicePage(part)
          ) : (
            <SpeciesCards
              legend="Species"
              value={hero.species.id}
              items={SPECIES_BY_BOOK.filter((s) => !packs || packs.includes(packOfBook(bookOf(s))) || s.id === hero.species.id).map((s) => {
                const features = SPECIES_FEATURES[s.id] ?? [];
                const subTrait = !s.grants.some((g) => g.type === "trait_increase") && s.subspecies?.some((x) => x.grants.some((g) => g.type === "trait_increase"));
                return {
                  id: s.id,
                  name: s.name,
                  group: bookOf(s),
                  blurb: SPECIES_BLURBS[s.id],
                  tags: [...grantTags(s.grants, true), ...(subTrait ? ["Trait depends on kind"] : [])],
                  features,
                  details: [`Species damage threshold ${s.threshold}`, ...playerNotes(s.notes).filter((n) => !features.some((f) => f.name.toLowerCase() === n.toLowerCase()))],
                  image: SPECIES_IMAGE[s.id],
                };
              })}
              onSelect={(id) => choose((h) => (id === h.species.id ? h : { ...h, species: { id }, choices: dropChoices(h, "species:", "subspecies:") }))}
            />
          )
        )}

        {step === "origin" && (
          part.kind === "languages" ? (
            languagesPage(part)
          ) : part.kind === "choice" ? (
            choicePage(part)
          ) : (
            <PickRows
              legend="Origin"
              noun="origin"
              value={hero.origin.id}
              items={[...ORIGINS].filter((o) => !packSet || originAllowed(o.id, packSet) || o.id === hero.origin.id).sort(byBookThenName(ORIGIN_GROUP)).map((o) => ({
                id: o.id,
                name: o.name,
                group: ORIGIN_GROUP[o.id],
                blurb: ORIGIN_BLURBS[o.id],
                tags: grantTags(o.grants),
                features: ORIGIN_FEATURES[o.id],
              }))}
              onSelect={(id) => choose((h) => (id === h.origin.id ? h : { ...h, origin: { id }, choices: dropChoices(h, "origin:") }))}
            />
          )
        )}

        {step === "path" && (
          part.kind === "archetype" && path ? (
            <PickRows
              legend="Archetype"
              noun="archetype"
              value={hero.path.archetypeId}
              onSelect={(id) => choose((h) => ({ ...h, path: { ...h.path, archetypeId: id } }))}
              items={path.archetypes.filter((a) => !a.locked).map((a) => ({
                id: a.id,
                name: a.name,
                blurb: archetypeSource(path.id, a.id)?.blurb || undefined,
                features: (ARCHETYPE_FEATURES[archetypeKey(path.id, a.id)] ?? []).filter((f) => f.level === 1).map((f) => ({ name: f.name, text: f.text })),
              }))}
            />
          ) : part.kind === "pathskills" && path ? (
            <CheckList
              legend="Two skills"
              name="path-skills"
              n={2}
              options={path.skillOptions.map((s) => ({ id: s, label: `${s} (${SKILLS.find((x) => x.name === s)?.trait ?? ""})`, blurb: SKILL_TEXT[s] }))}
              value={Array.isArray(hero.choices[choiceKey(pathKey(path.id), "skills")]) ? (hero.choices[choiceKey(pathKey(path.id), "skills")] as string[]) : []}
              onChange={(ids) => setChoice(choiceKey(pathKey(path.id), "skills"), ids)}
            />
          ) : (
            <PickRows
              legend="Path"
              noun="path"
              value={hero.path.id}
              onSelect={(id) => choose((h) => (id === h.path.id ? h : { ...h, path: { id, archetypeId: "" }, choices: dropChoices(h, "path:") }))}
              items={PATHS.filter((p) => !packSet || pathAllowed(p.id, packSet) || p.id === hero.path.id).map((p) => ({
                id: p.id,
                name: p.name,
                blurb: pathSource(p.id)?.blurb || undefined,
                tags: [...p.traits, ...(p.casting ? [p.casting.kind] : p.resource.kind === "fury" ? ["Fury"] : [])],
                details: pathMore(p),
              }))}
            />
          )
        )}

        {step === "career" && (
          part.kind === "languages" ? (
            languagesPage(part)
          ) : part.kind === "choice" ? (
            choicePage(part)
          ) : (
            <PickRows
              legend="Career"
              noun="career"
              value={hero.career.id}
              items={[...CAREERS].filter((c) => !packSet || careerAllowed(c.id, packSet) || c.id === hero.career.id).sort(byBookThenName(CAREER_GROUP)).map((c) => ({
                id: c.id,
                group: CAREER_GROUP[c.id],
                name: c.name,
                blurb: CAREER_BLURBS[c.id],
                tags: [...grantTags(c.grants), `Tool: ${c.tool}`],
                features: CAREER_FEATURES[c.id],
                details: [`Starting equipment: ${c.equipment}`, ...c.fixedKit, `Starter pack: ${c.pack}`, ...(c.notes && !(CAREER_FEATURES[c.id] ?? []).some((f) => c.notes!.toLowerCase().startsWith(f.name.toLowerCase())) ? [c.notes] : [])],
              }))}
              onSelect={(id) => choose((h) => (id === h.career.id ? h : { ...h, career: { id }, choices: dropChoices(h, "career:"), equipment: undefined }))}
            />
          )
        )}

        {step === "equipment" && <EquipmentStep hero={hero} onChange={(equipment) => patch((h) => ({ ...h, equipment }))} />}

        {step === "powers" && (
          <CheckList
            legend="Extra Tier 0 Force powers"
            name="tier0"
            n={extraPowers}
            value={Array.isArray(hero.choices[TIER0_KEY]) ? (hero.choices[TIER0_KEY] as string[]) : []}
            onChange={(ids) => setChoice(TIER0_KEY, ids)}
            hint="From your path, your archetype, or the general Force powers."
            options={tier0Pool(hero, cards).map((c) => ({
              id: c.id,
              label: c.name,
              hint: c.prerequisiteText ? `Requires ${c.prerequisiteText}` : undefined,
              text: c.content,
              inline: true,
            }))}
          />
        )}

        {step === "traits" && <TraitStep hero={hero} d={d} setHero={setHero} />}

        {step === "identity" && (
          <>
            <div className="field">
              <label htmlFor="name">Name</label>
              <input id="name" value={hero.identity.name} maxLength={80} onChange={(e) => patch((h) => ({ ...h, identity: { ...h.identity, name: e.target.value } }))} autoComplete="off" />
            </div>
            <div className="field">
              <label htmlFor="languages">Languages</label>
              <input id="languages" value={hero.identity.languages} onChange={(e) => patch((h) => ({ ...h, identity: { ...h.identity, languages: e.target.value } }))} />
            </div>
            <div className="field">
              <label htmlFor="backstory">Backstory</label>
              <textarea id="backstory" rows={6} value={hero.identity.backstory} onChange={(e) => patch((h) => ({ ...h, identity: { ...h.identity, backstory: e.target.value } }))} />
            </div>
            <div className="field">
              <label htmlFor="notes">Notes</label>
              <textarea id="notes" rows={3} value={hero.identity.notes} onChange={(e) => patch((h) => ({ ...h, identity: { ...h.identity, notes: e.target.value } }))} />
            </div>
          </>
        )}

        {step === "review" && <Review hero={hero} d={d} adventure={adventure} onChange={(k) => go(k)} editing={!!edit} characterId={edit?.characterId} hideAdventure={mine} />}

        {saveError && <p className="err-text" role="alert">{saveError}</p>}
        {saved && (
          <div className="note" role="status">
            <strong>Saved.</strong> {saved.length ? "Still to sort before this Hero is complete:" : ""}
            <ul>{saved.map((m, n) => <li key={n}>{m}</li>)}</ul>
          </div>
        )}

        {(partIndex > 0 || (!hubbed && index > 0) || step === "review" || !autoAdvance) && (
          <div className="step-nav">
            {partIndex > 0 ? (
              <button type="button" className="btn quiet" onClick={() => go(step, parts[partIndex - 1].key)}>Back</button>
            ) : !hubbed && index > 0 ? (
              <button type="button" className="btn quiet" onClick={() => go(steps[index - 1].key)}>Back</button>
            ) : (
              <span />
            )}
            {step === "review" && edit ? (
              <button type="button" className="btn" disabled={busy || !hero.identity.name.trim()} onClick={saveEdit}>
                {busy ? "Saving…" : "Save changes"}
              </button>
            ) : step === "review" ? (
              <button type="button" className="btn" disabled={busy || d.issues.length > 0 || !hero.identity.name.trim()} onClick={create}>
                {busy ? "Creating…" : "Create Hero"}
              </button>
            ) : autoAdvance ? (
              <span />
            ) : (
              <button type="submit" className="btn">Continue</button>
            )}
          </div>
        )}
      </form>

      <p className="section"><Link className="standalone" href={edit ? `/c/${edit.characterId}/edit` : hub ? "/heroes/new" : mine ? "/heroes" : `/p/${playerId}`}>{edit ? "Back to overview" : hub ? "Back to overview" : mine ? "Back to my Heroes" : "Back to characters"}</Link></p>
      {edit && !mine && !edit.characterId.startsWith("u-") && <p className="danger-zone"><Link className="danger-link" href={`/c/${edit.characterId}/delete`}>Delete this character</Link></p>}
    </>
  );
}

function TraitStep({ hero, d, setHero }: { hero: Hero; d: ReturnType<typeof computeHero>; setHero: (fn: (h: Hero) => Hero) => void }) {
  const left = arrayLeft(hero.traitArray);
  const bonus = (t: Trait) => d.traitLedger[t].filter((r) => r.source !== "Starting array").reduce((n, r) => n + r.amount, 0);
  // One of each value in the array: a value another trait has taken isn't offered here, and a trait can be cleared to hand its value back
  return (
    <>
      <p className="note" aria-live="polite">To place: {left.length ? left.map(sign).join(", ") : "nothing, all placed"}</p>
      <div className="trait-grid">
        {TRAITS.map((t) => {
          const own = hero.traitArray[t];
          const offered = [...new Set(arrayLeft(hero.traitArray, t))].sort((a, b) => b - a);
          return (
            <div className="trait-row" key={t}>
              <label htmlFor={`trait-${t}`}>{TRAIT_NAMES[t]} <span className="abbr">({t})</span><span className="trait-desc">{TRAIT_TEXT[t]}</span></label>
              <select
                id={`trait-${t}`}
                value={own ?? ""}
                onChange={(e) => setHero((h) => ({ ...h, traitArray: { ...h.traitArray, [t]: e.target.value === "" ? null : Number(e.target.value) } }))}
              >
                <option value="">Choose</option>
                {offered.map((v) => <option key={v} value={v}>{sign(v)}</option>)}
              </select>
              <span className="trait-bonus">{bonus(t) ? `${sign(bonus(t))} from your choices` : "no bonuses"}</span>
              <strong className="trait-total" aria-label={`${TRAIT_NAMES[t]} total ${sign(d.traits[t])}`}>{sign(d.traits[t])}</strong>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Review({ hero, d, adventure, editing, characterId, hideAdventure, onChange }: { onChange: (step: StepKey) => void; hero: Hero; d: ReturnType<typeof computeHero>; adventure: string; hideAdventure?: boolean; editing: boolean; characterId?: string }) {
  const species = speciesOf(hero.species);
  const sub = species?.subspecies?.find((s) => s.id === hero.species.subspeciesId);
  const path = PATH_BY_ID[hero.path.id];
  const arch = path?.archetypes.find((a) => a.id === hero.path.archetypeId);
  return (
    <>
      <h2 className="review-name">{hero.identity.name || "Unnamed Hero"}</h2>
      <dl className="summary-list">
        {([
          ["species", "Species", sub ? `${species?.name} (${ancestryOf(hero).name})` : species?.name],
          ["origin", "Origin", ORIGIN_BY_ID[hero.origin.id]?.name],
          ["path", "Path", path ? `${path.name} (${arch?.name ?? "no archetype"} 1)` : undefined],
          ["career", "Career", CAREER_BY_ID[hero.career.id]?.name],
          ["equipment", "Equipment", [hero.equipment?.weaponId && weaponById(hero.equipment.weaponId)?.name, hero.equipment?.armourId && armourById(hero.equipment.armourId)?.name].filter(Boolean).join(", ") || "None picked yet"],
          ["traits", "Traits", TRAITS.map((t) => `${t} ${sign(d.traits[t])}`).join(", ")],
          ...(!editing && !hideAdventure ? [["adventure", "Adventure", adventure || "None yet, add later"]] : []),
        ] as [StepKey, string, string | undefined][]).map(([k, label, value]) => (
          <div key={k}>
            <dt>{label}</dt>
            <dd>{value || "Not chosen"}</dd>
            <dd className="summary-action"><button type="button" className="link-action" onClick={() => onChange(k)}>Change<span className="sr-only"> {label.toLowerCase()}</span></button></dd>
          </div>
        ))}
      </dl>
      {d.issues.length > 0 && (
        <div className="error-summary" role="alert">
          <strong>{editing ? "Still to sort" : "Not ready yet"}</strong>
          <ul>{d.issues.map((i, n) => <li key={n}>{i.message}</li>)}</ul>
          {editing && characterId && d.issues.some((i) => i.level !== undefined) && <p><Link className="standalone" href={`/c/${characterId}/level-up`}>Fill in the missing levels</Link></p>}
        </div>
      )}
      <section className="track">
        <h2>Saving rolls</h2>
        <ul className="plain-list">{d.saves.map((s) => <li key={s.trait}>{TRAIT_NAMES[s.trait]} {sign(s.modifier)}{s.proficient ? " (proficient)" : ""}</li>)}</ul>
      </section>
      <section className="track">
        <h2>Skills</h2>
        <ul className="plain-list">
          {d.skills.filter((s) => s.step > 0).map((s) => <li key={s.skill}>{s.skill} {sign(s.modifier)} · {STEP_NAMES[s.step]}</li>)}
        </ul>
      </section>
      <section className="track">
        <h2>Powers and features</h2>
        <ul className="plain-list">
          {d.casting.map((c) => <li key={c.kind}>{c.kind} {sign(c.modifier)}</li>)}
          {d.powers.traditions.map((t) => <li key={t}>Basic {t === "force" ? "Force" : t === "magick" ? "Magick" : "Tech"} powers</li>)}
          {d.powers.extraTier0Force > 0 && <li>{d.powers.extraTier0Force} extra Tier 0 Force power{d.powers.extraTier0Force === 1 ? "" : "s"} to choose</li>}
          {d.resources.map((r) => <li key={r.pathId}>{r.text}</li>)}
          {d.features.map((f, i) => <li key={i}>{f.name} <span className="muted">({f.source})</span></li>)}
        </ul>
      </section>
      <p className="note">{editing ? "Equipment, cards and level-ups come next." : "Equipment and cards come next. Your Hero starts at level 1 with no armour."}</p>
    </>
  );
}

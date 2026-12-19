import { conditionDef } from "@/lib/vtt/conditions";
import { TIERS, typeDef, type Sheet } from "@/lib/vtt/adversaries";

/** A stat block as it reads at the table: every number is final, so nobody does sums mid-fight */
export function StatBlock({ name, kind, sheet, marked, level = 3 }: { name: string; kind: "adversary" | "environment"; sheet: Sheet; marked?: number; level?: 2 | 3 }) {
  const Heading = `h${level}` as const;
  const adv = kind === "adversary";
  const type = typeDef(sheet.type);
  const motivations = [["Goal", sheet.goal], ["Method", sheet.method], ["Anchor", sheet.anchor], ["Attitude", sheet.attitude]].filter(([, v]) => v);
  return (
    <article className="statblock" aria-label={`Stat block: ${name}`}>
      <Heading className="statblock-name">{name}</Heading>
      {adv ? (
        <p className="statblock-line">
          {type?.label ?? "Adversary"} · {TIERS[sheet.tier]?.label ?? "Tier ?"} · Difficulty {sheet.difficulty}
          {sheet.extraDifficulties ? ` (${sheet.extraDifficulties})` : ""} · Thresholds {sheet.major}/{sheet.severe}/{sheet.massive} · HP {marked === undefined ? sheet.hp : `${marked}/${sheet.hp}`} · Trigger moves {sheet.triggerPool}
        </p>
      ) : null}
      {sheet.description ? <p className="statblock-text">{sheet.description}</p> : null}
      {motivations.length ? (
        <p className="statblock-text">
          {motivations.map(([k, v]) => (
            <span key={k}><strong>{k}:</strong> {v}{" "}</span>
          ))}
        </p>
      ) : null}
      {sheet.weapons.length ? (
        <ul className="statblock-list">
          {sheet.weapons.map((w, i) => (
            <li key={i}><strong>{w.name}:</strong> {w.attack >= 0 ? "+" : ""}{w.attack} · {w.damage}{w.damageType ? ` ${w.damageType}` : ""}{w.range ? ` · ${w.range}` : ""}{w.properties ? ` · ${w.properties}` : ""}</li>
          ))}
        </ul>
      ) : null}
      {sheet.tools.length ? <p className="statblock-text"><strong>Proficient tools:</strong> {sheet.tools.map((t) => (t.effect ? `${t.name} (${t.effect})` : t.name)).join(", ")}</p> : null}
      {sheet.features.length ? (
        <ul className="statblock-list">
          {sheet.features.map((f, i) => (
            <li key={i}><strong>{f.name}</strong> ({f.category}{f.cost ? `, ${f.cost}` : ""}){f.text ? `: ${f.text}` : ""}</li>
          ))}
        </ul>
      ) : null}
      {sheet.info ? <p className="statblock-text"><strong>Information:</strong> {sheet.info}</p> : null}
    </article>
  );
}

export const conditionList = (keys: string[]) => keys.map((k) => conditionDef(k)?.label).filter(Boolean).join(", ");

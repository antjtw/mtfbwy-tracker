import type { RuleSection } from "@/lib/rules/data";

/** One section of the rulebook and everything inside it. The heading level follows how deeply it is nested: parts, sections, sub-sections. */
export function SectionView({ s, depth = 0 }: { s: RuleSection; depth?: number }) {
  // One level for each step of nesting, so a heading never skips a level
  const Tag = `h${Math.min(2 + depth, 6)}` as "h2" | "h3" | "h4" | "h5" | "h6";
  return (
    <section id={s.id} className={`rules-section lvl-${s.level}`} aria-labelledby={`${s.id}-h`}>
      <Tag id={`${s.id}-h`} className="rules-h" data-spy={s.id}>
        {s.title}
      </Tag>
      {s.html && <div className="rules-body" dangerouslySetInnerHTML={{ __html: s.html }} />}
      {s.children.map((c) => (
        <SectionView key={c.id} s={c} depth={depth + 1} />
      ))}
    </section>
  );
}

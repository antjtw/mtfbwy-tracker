import type { RuleSection } from "@/lib/rules/data";

/** One section of the rulebook and everything inside it. The heading level follows the depth: parts, sections, sub-sections. */
export function SectionView({ s }: { s: RuleSection }) {
  const Tag = (s.level === 1 ? "h2" : s.level === 2 ? "h3" : s.level === 3 ? "h4" : "h5") as "h2" | "h3" | "h4" | "h5";
  return (
    <section id={s.id} className={`rules-section lvl-${s.level}`} aria-labelledby={`${s.id}-h`}>
      <Tag id={`${s.id}-h`} className="rules-h" data-spy={s.id}>
        {s.title}
      </Tag>
      {s.html && <div className="rules-body" dangerouslySetInnerHTML={{ __html: s.html }} />}
      {s.children.map((c) => (
        <SectionView key={c.id} s={c} />
      ))}
    </section>
  );
}

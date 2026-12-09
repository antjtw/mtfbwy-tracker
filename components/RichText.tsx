import { parseRichText } from "../lib/hero/richText";

/** A feature's rules text laid out as paragraphs, lists and tables */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRichText(text).map((b, i) => {
        if (b.type === "p") return <p key={i}>{b.text}</p>;
        if (b.type === "table")
          return (
            <table key={i} className="feature-table">
              <thead><tr>{b.rows[0].map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
              <tbody>{b.rows.slice(1).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
            </table>
          );
        const List = b.type;
        return (
          <List key={i}>
            {b.items.map((it, j) => (
              <li key={j}>
                {it.text}
                {it.sub.length > 0 && <ul>{it.sub.map((x, k) => <li key={k}>{x}</li>)}</ul>}
              </li>
            ))}
          </List>
        );
      })}
    </>
  );
}


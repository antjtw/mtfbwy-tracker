/**
 * Feature text is stored as plain lines: "- " for a bullet (two spaces more for a nested one), "1. " for a numbered step,
 * "a | b" for a table row, anything else a paragraph. This turns it into blocks a page can lay out properly.
 */
export type Block =
  | { type: "p"; text: string }
  | { type: "ul" | "ol"; items: { text: string; sub: string[] }[] }
  | { type: "table"; rows: string[][] };

export function parseRichText(raw: string): Block[] {
  const out: Block[] = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    const bullet = line.match(/^(\s*)[-•] (.*)$/);
    const step = line.match(/^\s*\d+\. (.*)$/);
    const last = out[out.length - 1];
    if (bullet || step) {
      const type = bullet ? "ul" : "ol";
      const text = (bullet ? bullet[2] : step![1]).trim();
      const nested = !!bullet && bullet[1].length >= 2 && last?.type === "ul" && last.items.length > 0;
      if (nested && last.type === "ul") last.items[last.items.length - 1].sub.push(text);
      else if (last && last.type === type) last.items.push({ text, sub: [] });
      else out.push({ type, items: [{ text, sub: [] }] });
    } else if (line.includes(" | ")) {
      const cells = line.split(" | ").map((c) => c.trim());
      if (last?.type === "table") last.rows.push(cells);
      else out.push({ type: "table", rows: [cells] });
    } else {
      out.push({ type: "p", text: line.trim() });
    }
  }
  return out;
}

import type { Sheet } from "@/lib/hero/sheet";
import { TRAITS, TRAIT_NAMES, type LedgerRow } from "@/lib/hero/types";
import { stateLabel } from "@/lib/hero/effectsApply";
import { Panel, sign } from "./parts";

/** "Starting array" reads as the base score; each source after that is a line of its own */
const label = (r: LedgerRow) => (r.source === "Starting array" ? "Base score" : r.source);

function Ledger({ title, rows, total, id, unit }: { title: string; rows: LedgerRow[]; total: number; id: string; unit?: "plain" }) {
  const shown = rows.filter((r) => r.amount !== 0 || r.source === "Starting array" || r.source === "Base");
  return (
    <section className="cs-ledger" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <table>
        <tbody>
          {shown.map((r, i) => (
            <tr key={`${r.source}-${i}`}>
              <th scope="row">{label(r)}</th>
              <td>{unit === "plain" ? r.amount : sign(r.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td>{unit === "plain" ? total : sign(total)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}

/** What each number on the sheet is made of, and what each level added (the second page of the printed sheet) */
export function Breakdown({ sheet }: { sheet: Sheet }) {
  const mod = (t: (typeof TRAITS)[number]) => sheet.traits.find((x) => x.trait === t)!.modifier;
  return (
    <div className="cs-breakdown">
      <Panel title="Trait scores" id="bd-traits">
        <div className="cs-ledger-grid">
          {TRAITS.map((t) => <Ledger key={t} id={`bd-${t}`} title={`${TRAIT_NAMES[t]} • ${t}`} rows={sheet.ledgers.traits[t]} total={mod(t)} />)}
        </div>
      </Panel>
      <Panel title="Damage and evasion" id="bd-damage">
        <div className="cs-ledger-grid">
          <Ledger id="bd-minor" title="Minor damage threshold" rows={sheet.ledgers.minor} total={sheet.thresholds.minor} unit="plain" />
          <Ledger id="bd-major" title="Major damage threshold" rows={sheet.ledgers.major} total={sheet.thresholds.major} unit="plain" />
          <Ledger id="bd-evasion" title="Evasion score" rows={sheet.ledgers.evasion} total={sheet.evasion} unit="plain" />
          <Ledger id="bd-pb" title="Proficiency bonus" rows={sheet.ledgers.proficiency} total={sheet.proficiencyBonus} />
        </div>
        <p className="hint cs-derived">Severe is twice Major, so {sheet.thresholds.severe}. Massive is twice Severe, so {sheet.thresholds.massive}.</p>
        {sheet.effects.some((r) => r.state) && (
          <>
            <h3 className="cs-derived">Only in a state</h3>
            <ul className="row-list">
              {sheet.effects.filter((r) => r.state).map((r, i) => (
                <li key={i}><span>{r.source}: {r.target === "evasion" ? "Evasion" : r.target === "attack" ? "Attack rolls" : r.target === "threshold.major" ? "Major threshold" : "Minor threshold"}</span><span>{r.amount > 0 ? "+" : ""}{r.amount} while {stateLabel(r.state!).toLowerCase()}</span></li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      <Panel title="Path progress" id="bd-progress">
        {sheet.progress.length === 0 ? (
          <p className="muted">No levels gained yet. Level {sheet.level} so far.</p>
        ) : (
          <ol className="cs-progress">
            {sheet.progress.map((p) => (
              <li key={p.level}>
                <h3>Level {p.level} <span className="muted">· {p.path}</span></h3>
                <ul>{p.picks.map((pick, i) => <li key={`${pick}-${i}`}>{pick}</li>)}</ul>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

/*
 * What the whole table shares during an adventure: who holds the Focus, the Countdowns, a rest being voted on, and whether ammunition is
 * tracked. Kept in v2.adventures.state, changed only through `reduce` so the rules live in one tested place.
 */
export type Holder = "heroes" | "gm";

export interface SharedCountdown {
  id: string;
  label: string;
  value: number;
  /** The Hero that started it */
  by: string;
}

export interface RestState {
  kind: "short" | "full";
  proposedBy: string;
  /** user id -> yes or no */
  votes: Record<string, boolean>;
  status: "voting" | "started" | "interrupted";
  /** Heroes (by owner's user id) who have taken their moves */
  done: string[];
  /** What an interrupted rest gives: a short rest gives nothing, a full rest counts as a short one */
  gives?: "short" | "none";
}

/** An adversary's attack the GM has sent at a Hero, waiting on that Hero's sheet */
export interface IncomingAttack {
  id: string;
  heroId: string;
  attack: number;
  /** The damage if it hits, when the GM has rolled it */
  damage: number | null;
}

/** An area power in progress at the table: the Hero names how many adversaries are in range, the GM sets their Difficulties, the Hero rolls once, and the GM can correct the hits */
export interface AreaCast {
  id: string;
  heroId: string;
  power: string;
  range: string;
  count: number;
  /** Set by the GM; the player's sheet never shows them */
  difficulties: number[] | null;
  total: number | null;
  outcome: string | null;
  hits: boolean[] | null;
}

/** Something one Hero offers another, who accepts or declines it on their own sheet (Patch Up clearing a Hit Point slot, for example) */
export interface AllyOffer {
  id: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  kind: "hp" | "wp" | "condition";
  amount: number;
  source: string;
}

/** A Vanguard's Assess stance, held for a Countdown. Allies see what it gives them. */
export interface AssessState {
  heroId: string;
  heroName: string;
  stance: "target" | "threat" | "weakness";
  /** The enemy, threat or opening named */
  subject: string;
  /** The Vanguard's Presence modifier: damage on an ally's first hit against the Priority Target */
  bonus: number;
  /** The Countdown that times it */
  cdId: string;
  /** Allies who have already used the Priority Target bonus */
  spent: string[];
}

/** A Hero who holds control of a system after a Security spike ritual. The GM can spend 3 Despair to end it. */
export interface SystemControl { heroId: string; heroName: string }

/** Something that happened by another person's hand, for the sheets it touches to put in their feed */
export interface LogEntry {
  n: number;
  /** The user who did it: their own sheet already has its line */
  by: string;
  text: string;
  /** Only this Hero's sheet shows it */
  to?: string;
  /** A Countdown that ended, so the Hero who started it can put it back */
  restore?: SharedCountdown;
}

export interface AdventureState {
  focus: { holder: Holder };
  countdowns: SharedCountdown[];
  rest: RestState | null;
  /** The GM can switch ammunition tracking off for the whole adventure */
  ammo: boolean;
  /** Attacks waiting on Heroes' sheets, oldest first */
  incoming: IncomingAttack[];
  area: AreaCast | null;
  offers: AllyOffer[];
  /** Offers already accepted, newest last, so the sender can't take the cost back afterwards */
  accepted: string[];
  log: LogEntry[];
  /** The number of the newest log entry */
  seq: number;
  assess: AssessState | null;
  controls: SystemControl[];
}

export const emptyState = (): AdventureState => ({ focus: { holder: "heroes" }, countdowns: [], rest: null, ammo: true, incoming: [], area: null, offers: [], accepted: [], log: [], seq: 0, assess: null, controls: [] });
export const MAX_COUNTDOWNS = 12;
export const MAX_INCOMING = 12;
const MAX_LOG = 20;
export const MAX_CD_VALUE = 20;

export type Action =
  | { type: "focus"; holder: Holder }
  /** A Hero's roll settled: every standard Countdown ticks, and a failure passes the Focus to the GM */
  | { type: "roll"; failed: boolean }
  | { type: "countdown.add"; id: string; label: string; value: number; by: string }
  | { type: "countdown.end"; id: string }
  | { type: "countdown.set"; id: string; value: number }
  | { type: "rest.propose"; kind: "short" | "full" }
  | { type: "rest.vote"; yes: boolean }
  | { type: "rest.start"; kind: "short" | "full" }
  | { type: "rest.interrupt" }
  | { type: "rest.done" }
  | { type: "rest.clear" }
  | { type: "ammo"; on: boolean }
  | { type: "incoming.send"; id: string; heroId: string; attack: number; damage: number | null }
  | { type: "incoming.clear"; id: string }
  | { type: "area.open"; id: string; heroId: string; power: string; range: string; count: number }
  | { type: "area.targets"; difficulties: number[] }
  | { type: "area.result"; total: number; outcome: string; hits: boolean[] }
  | { type: "area.override"; hits: boolean[] }
  | { type: "area.clear" }
  | { type: "assess.set"; assess: Omit<AssessState, "spent"> }
  | { type: "assess.clear" }
  | { type: "control.set"; heroId: string; heroName: string }
  | { type: "control.end"; heroId: string; byGm?: boolean }
  | { type: "assess.spend"; heroId: string }
  | { type: "offer.send"; offer: AllyOffer }
  | { type: "offer.resolve"; id: string; accepted: boolean }
  /** The sender takes an unanswered offer back */
  | { type: "offer.withdraw"; id: string };

/** Who is acting and what the table looks like right now */
export interface Ctx {
  user: string;
  gm: boolean;
  /** Players with a Hero in the adventure: the people who vote on a rest */
  electorate: number;
  /** The Heroes in the adventure that belong to this user */
  heroes: string[];
}

export type Result = { ok: true; state: AdventureState; notes: string[] } | { ok: false; error: string };

/** Reads whatever is stored into a full state, tolerating an empty or older record */
export function normalise(raw: unknown): AdventureState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AdventureState>;
  return {
    focus: { holder: r.focus?.holder === "gm" ? "gm" : "heroes" },
    countdowns: Array.isArray(r.countdowns) ? r.countdowns.filter((c) => c && typeof c.id === "string" && Number.isInteger(c.value)) : [],
    rest: r.rest && typeof r.rest === "object" ? (r.rest as RestState) : null,
    ammo: r.ammo !== false,
    // Older records held one attack rather than a list
    incoming: ([] as IncomingAttack[]).concat(r.incoming ?? []).filter((i) => i && typeof i.heroId === "string"),
    assess: r.assess && typeof r.assess === "object" && typeof (r.assess as AssessState).heroId === "string" ? (r.assess as AssessState) : null,
    controls: Array.isArray(r.controls) ? r.controls.filter((c) => c && typeof c.heroId === "string") : [],
    offers: Array.isArray(r.offers) ? r.offers.filter((o) => o && typeof o.id === "string") : [],
    log: Array.isArray(r.log) ? r.log.filter((e) => e && Number.isInteger(e.n) && typeof e.text === "string") : [],
    seq: Number.isInteger(r.seq) ? (r.seq as number) : 0,
    accepted: Array.isArray(r.accepted) ? r.accepted.filter((x) => typeof x === "string") : [],
    area: r.area && typeof r.area === "object" && typeof (r.area as AreaCast).heroId === "string" ? (r.area as AreaCast) : null,
  };
}

/** A rest starts on a majority of yes votes, or a tie, the proposer counting as a yes. It is called off once no can no longer lose. */
export function restOutcome(votes: Record<string, boolean>, electorate: number): "voting" | "started" | "refused" {
  const n = Math.max(1, electorate);
  const yes = Object.values(votes).filter(Boolean).length;
  const no = Object.values(votes).filter((v) => !v).length;
  if (yes * 2 >= n) return "started";
  if (no * 2 > n) return "refused";
  return "voting";
}

export function reduce(prev: AdventureState, a: Action, ctx: Ctx): Result {
  const s: AdventureState = JSON.parse(JSON.stringify(prev));
  const notes: string[] = [];
  const tell = (text: string, more: Pick<LogEntry, "to" | "restore"> = {}) => { s.log = [...s.log, { n: ++s.seq, by: ctx.user, text, ...more }].slice(-MAX_LOG); };
  // A player changes only what belongs to their own Heroes; the GM may change anyone's
  const mayTouch = (heroId: string) => ctx.gm || ctx.heroes.includes(heroId);
  switch (a.type) {
    case "focus":
      s.focus.holder = a.holder;
      break;
    case "roll": {
      // GM rolls never tick; only Hero rolls reach here
      s.countdowns = s.countdowns.flatMap((c) => {
        const value = c.value - 1;
        if (value <= 0) {
          notes.push(`${c.label} ended`);
          tell(`${c.label} ended`, { restore: { ...c, value: 1 } });
          if (s.assess && s.assess.cdId === c.id) { s.assess = null; notes.push("The Assess stance ended with its Countdown"); tell("The Assess stance ended with its Countdown"); }
          return [];
        }
        return [{ ...c, value }];
      });
      if (a.failed && s.focus.holder !== "gm") {
        s.focus.holder = "gm";
        notes.push("The Focus passes to the GM");
        tell("The Focus passes to the GM");
      }
      break;
    }
    case "countdown.add": {
      const label = a.label.trim().slice(0, 30);
      if (!label || !Number.isInteger(a.value) || a.value < 1 || a.value > MAX_CD_VALUE) return { ok: false, error: "invalid" };
      if (s.countdowns.length >= MAX_COUNTDOWNS) return { ok: false, error: "too_many" };
      if (s.countdowns.some((c) => c.id === a.id)) return { ok: false, error: "duplicate" };
      if (!mayTouch(a.by)) return { ok: false, error: "forbidden" };
      s.countdowns.push({ id: a.id, label, value: a.value, by: a.by });
      break;
    }
    case "countdown.end": {
      const ending = s.countdowns.find((c) => c.id === a.id);
      if (ending && !mayTouch(ending.by)) return { ok: false, error: "forbidden" };
      if (ending && ctx.gm) tell(`The GM ended the ${ending.label} Countdown`, { restore: ending });
      s.countdowns = s.countdowns.filter((c) => c.id !== a.id);
      if (s.assess && s.assess.cdId === a.id) s.assess = null;
      break;
    }
    case "assess.set": {
      const x = a.assess;
      if (!x || !x.heroId || !["target", "threat", "weakness"].includes(x.stance) || !Number.isInteger(x.bonus) || x.bonus < -5 || x.bonus > 10) return { ok: false, error: "invalid" };
      // Only one Assess stance at a time at the table per Vanguard: assessing again replaces it
      s.assess = { heroId: x.heroId, heroName: String(x.heroName).slice(0, 40), stance: x.stance, subject: String(x.subject ?? "").slice(0, 60), bonus: x.bonus, cdId: String(x.cdId), spent: [] };
      notes.push(`${s.assess.heroName} assessed: ${x.stance}${s.assess.subject ? ` (${s.assess.subject})` : ""}`);
      break;
    }
    case "control.set":
      if (!a.heroId || typeof a.heroName !== "string") return { ok: false, error: "invalid" };
      if (!s.controls.some((c) => c.heroId === a.heroId)) s.controls.push({ heroId: a.heroId, heroName: a.heroName.slice(0, 40) });
      if (s.controls.length > 12) s.controls = s.controls.slice(-12);
      break;
    case "control.end": {
      const had = s.controls.find((c) => c.heroId === a.heroId);
      if (!had) break;
      s.controls = s.controls.filter((c) => c.heroId !== a.heroId);
      // Only the GM ends it early, and that costs them 3 Despair, which the table tracks outside the app
      if (ctx.gm) { notes.push(`The GM ended ${had.heroName}'s control of the system (3 Despair)`); tell("The GM ended your control of the system (3 Despair)", { to: a.heroId }); }
      else notes.push(`${had.heroName} let go of the system`);
      break;
    }
    case "assess.clear":
      s.assess = null;
      break;
    case "assess.spend":
      if (s.assess && s.assess.stance === "target" && !s.assess.spent.includes(a.heroId)) s.assess.spent.push(a.heroId);
      break;
    case "countdown.set": {
      if (!Number.isInteger(a.value) || a.value < 1 || a.value > MAX_CD_VALUE) return { ok: false, error: "invalid" };
      if (s.countdowns.some((c) => c.id === a.id && !mayTouch(c.by))) return { ok: false, error: "forbidden" };
      s.countdowns = s.countdowns.map((c) => (c.id === a.id ? { ...c, value: a.value } : c));
      break;
    }
    case "rest.propose": {
      if (s.rest && s.rest.status !== "interrupted") return { ok: false, error: "rest_in_progress" };
      if (ctx.gm) return { ok: false, error: "gm_starts" }; // the GM starts a rest directly
      const votes = { [ctx.user]: true };
      const outcome = restOutcome(votes, ctx.electorate);
      s.rest = { kind: a.kind, proposedBy: ctx.user, votes, status: outcome === "started" ? "started" : "voting", done: [] };
      if (outcome === "started") notes.push(`A ${a.kind} rest has started`);
      break;
    }
    case "rest.vote": {
      if (!s.rest || s.rest.status !== "voting") return { ok: false, error: "no_vote" };
      if (ctx.gm) return { ok: false, error: "gm_does_not_vote" };
      s.rest.votes[ctx.user] = a.yes;
      const outcome = restOutcome(s.rest.votes, ctx.electorate);
      if (outcome === "started") { s.rest.status = "started"; notes.push(`A ${s.rest.kind} rest has started`); }
      else if (outcome === "refused") { s.rest = null; notes.push("The rest vote did not pass"); }
      break;
    }
    case "rest.start":
      if (!ctx.gm) return { ok: false, error: "gm_only" };
      s.rest = { kind: a.kind, proposedBy: ctx.user, votes: {}, status: "started", done: [] };
      notes.push(`The GM started a ${a.kind} rest`);
      break;
    case "rest.interrupt":
      if (!ctx.gm) return { ok: false, error: "gm_only" };
      if (!s.rest || s.rest.status !== "started") return { ok: false, error: "no_rest" };
      s.rest = { ...s.rest, status: "interrupted", gives: s.rest.kind === "full" ? "short" : "none" };
      notes.push(s.rest.gives === "short" ? "The full rest was interrupted: it counts as a short rest" : "The short rest was interrupted: it gives nothing");
      break;
    case "rest.done":
      if (s.rest && !s.rest.done.includes(ctx.user)) s.rest.done.push(ctx.user);
      // Once every player has rested, the rest closes on its own
      if (s.rest && ctx.electorate > 0 && s.rest.done.length >= ctx.electorate) { notes.push(`Everyone has taken the ${s.rest.kind} rest`); s.rest = null; }
      break;
    case "rest.clear":
      if (!ctx.gm && !(s.rest && s.rest.proposedBy === ctx.user) && s.rest?.status !== "interrupted") return { ok: false, error: "forbidden" };
      s.rest = null;
      break;
    case "ammo":
      if (!ctx.gm) return { ok: false, error: "gm_only" };
      s.ammo = a.on;
      break;
    case "incoming.send": {
      if (!ctx.gm) return { ok: false, error: "gm_only" };
      const bad = (n: unknown) => !Number.isInteger(n) || (n as number) < 0 || (n as number) > 99;
      if (!a.heroId || bad(a.attack) || (a.damage !== null && bad(a.damage))) return { ok: false, error: "invalid" };
      if (s.incoming.length >= MAX_INCOMING) return { ok: false, error: "too_many" };
      s.incoming.push({ id: a.id, heroId: a.heroId, attack: a.attack, damage: a.damage });
      break;
    }
    case "incoming.clear": {
      const found = s.incoming.find((i) => i.id === a.id);
      if (found && !mayTouch(found.heroId)) return { ok: false, error: "forbidden" };
      s.incoming = s.incoming.filter((i) => i.id !== a.id);
      break;
    }
    case "area.open": {
      if (!a.heroId || !a.power || !Number.isInteger(a.count) || a.count < 1 || a.count > 8) return { ok: false, error: "invalid" };
      s.area = { id: a.id, heroId: a.heroId, power: a.power.slice(0, 40), range: a.range.slice(0, 12), count: a.count, difficulties: null, total: null, outcome: null, hits: null };
      break;
    }
    case "area.targets": {
      if (!ctx.gm) return { ok: false, error: "gm_only" };
      if (!s.area || a.difficulties.length !== s.area.count || a.difficulties.some((d) => !Number.isInteger(d) || d < 1 || d > 40)) return { ok: false, error: "invalid" };
      s.area.difficulties = a.difficulties;
      break;
    }
    case "area.result": {
      if (!s.area || !s.area.difficulties || a.hits.length !== s.area.count || !Number.isInteger(a.total)) return { ok: false, error: "invalid" };
      s.area.total = a.total;
      s.area.outcome = String(a.outcome).slice(0, 40);
      s.area.hits = a.hits.map(Boolean);
      break;
    }
    case "area.override": {
      if (!ctx.gm) return { ok: false, error: "gm_only" };
      if (!s.area || !s.area.hits || a.hits.length !== s.area.count) return { ok: false, error: "invalid" };
      s.area.hits = a.hits.map(Boolean);
      break;
    }
    case "area.clear":
      s.area = null;
      break;
    case "offer.send": {
      const o = a.offer;
      if (!o || !o.id || !o.from || !o.to || o.from === o.to || !["hp", "wp", "condition"].includes(o.kind) || !Number.isInteger(o.amount) || o.amount < 1 || o.amount > 4) return { ok: false, error: "invalid" };
      if (s.offers.length >= 12) return { ok: false, error: "too_many" };
      s.offers.push({ id: o.id, from: o.from, fromName: o.fromName.slice(0, 40), to: o.to, toName: o.toName.slice(0, 40), kind: o.kind, amount: o.amount, source: o.source.slice(0, 40) });
      break;
    }
    case "offer.resolve": {
      const found = s.offers.find((o) => o.id === a.id);
      if (!found) return { ok: false, error: "no_offer" };
      s.offers = s.offers.filter((o) => o.id !== a.id);
      if (a.accepted) s.accepted = [...s.accepted, a.id].slice(-30);
      notes.push(`${found.toName} ${a.accepted ? "accepted" : "declined"} ${found.source} from ${found.fromName}`);
      tell(`${found.toName} ${a.accepted ? "accepted" : "declined"} your ${found.source}`, { to: found.from });
      break;
    }
    case "offer.withdraw":
      if (s.accepted.includes(a.id)) notes.push("accepted");
      else s.offers = s.offers.filter((o) => o.id !== a.id);
      break;
    default:
      return { ok: false, error: "invalid" };
  }
  return { ok: true, state: s, notes };
}

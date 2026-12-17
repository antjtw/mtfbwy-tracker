export const ERAS = ["BBY", "ABY"] as const;
export type Era = (typeof ERAS)[number];

export const TITLE_MAX = 80;
export const BLURB_MAX = 500;
export const YEAR_MAX = 99999;

export interface GroupInput {
  title: string;
  year: number;
  era: Era;
  blurb: string;
  /** Where the game runs (a virtual tabletop); empty when there is none */
  vttUrl: string;
}

export type GroupProblems = Partial<Record<"title" | "year" | "era" | "blurb" | "vttUrl", string>>;

export const VTT_MAX = 300;

/** Check what someone typed; empty means it is fine. Wording is what the form shows. */
export function groupProblems(raw: { title?: unknown; year?: unknown; era?: unknown; blurb?: unknown; vttUrl?: unknown }, noun = "adventure group"): GroupProblems {
  const out: GroupProblems = {};
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title) out.title = `Give your ${noun} a title`;
  else if (title.length > TITLE_MAX) out.title = `Keep the title to ${TITLE_MAX} characters or fewer`;
  const year = typeof raw.year === "number" ? raw.year : typeof raw.year === "string" && /^\d+$/.test(raw.year.trim()) ? Number(raw.year.trim()) : NaN;
  if (!Number.isInteger(year)) out.year = "Enter the year as a whole number, for example 19";
  else if (year < 0 || year > YEAR_MAX) out.year = `Enter a year between 0 and ${YEAR_MAX}`;
  if (!ERAS.includes(raw.era as Era)) out.era = "Choose BBY (before the Battle of Yavin) or ABY (after it)";
  if (typeof raw.blurb === "string" && raw.blurb.trim().length > BLURB_MAX) out.blurb = `Keep the description to ${BLURB_MAX} characters or fewer`;
  const vtt = typeof raw.vttUrl === "string" ? raw.vttUrl.trim() : "";
  if (vtt && (vtt.length > VTT_MAX || !/^https:\/\/[^\s/$.?#][^\s]*$/i.test(vtt))) out.vttUrl = "Enter a full web address that starts with https://";
  return out;
}

/** A group (a table of players) has no year of its own: its adventures do */
export function groupOnlyProblems(raw: { title?: unknown; blurb?: unknown; vttUrl?: unknown }): GroupProblems {
  const { year: _y, era: _e, ...rest } = groupProblems({ ...raw, year: 0, era: "BBY" }, "group");
  return rest;
}

/** A cleaned copy of the input. Call groupProblems first. */
export function cleanGroup(raw: { title?: unknown; year?: unknown; era?: unknown; blurb?: unknown; vttUrl?: unknown }): GroupInput {
  return {
    title: String(raw.title ?? "").trim().slice(0, TITLE_MAX),
    year: Number.isInteger(Number(typeof raw.year === "string" ? raw.year.trim() : raw.year)) && raw.year !== undefined && raw.year !== "" ? Number(typeof raw.year === "string" ? raw.year.trim() : raw.year) : 0,
    era: raw.era === "ABY" ? "ABY" : "BBY",
    blurb: String(raw.blurb ?? "").trim().slice(0, BLURB_MAX),
    vttUrl: String(raw.vttUrl ?? "").trim().slice(0, VTT_MAX),
  };
}

/** "19 BBY", "3 ABY" */
export const formatYear = (year: number, era: Era) => `${year} ${era}`;

export const looksLikeInviteCode = (s: string) => /^[a-z0-9]{8,32}$/.test(s);

/** Where an adventure sits on the timeline: 200 BBY comes before 100 BBY, then 0, then 100 ABY */
export const timelineKey = (year: number, era: Era) => (era === "BBY" ? -year : year);

/** An adventure's own details: the same checks as a group had, plus whether it is running */
export interface AdventureInput extends GroupInput {
  active: boolean;
}
export const adventureProblems = (raw: Parameters<typeof groupProblems>[0]) => groupProblems(raw, "adventure");
export const cleanAdventure = (raw: Parameters<typeof cleanGroup>[0] & { active?: unknown }): AdventureInput => ({ ...cleanGroup(raw), active: raw.active === false ? false : true });

/** "19 BBY", "3aby" or a bare "19" (BBY) into a year and era; null when it is not a year */
export function parseYear(text: string): { year: number; era: Era } | null {
  const m = /^\s*(\d{1,5})\s*(bby|aby)?\s*$/i.exec(text);
  if (!m) return null;
  return { year: Number(m[1]), era: (m[2]?.toUpperCase() as Era | undefined) ?? "BBY" };
}

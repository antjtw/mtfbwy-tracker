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
export function groupProblems(raw: { title?: unknown; year?: unknown; era?: unknown; blurb?: unknown; vttUrl?: unknown }): GroupProblems {
  const out: GroupProblems = {};
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title) out.title = "Give your adventure group a title";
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

/** A cleaned copy of the input. Call groupProblems first. */
export function cleanGroup(raw: { title?: unknown; year?: unknown; era?: unknown; blurb?: unknown; vttUrl?: unknown }): GroupInput {
  return {
    title: String(raw.title ?? "").trim().slice(0, TITLE_MAX),
    year: Number(typeof raw.year === "string" ? raw.year.trim() : raw.year),
    era: raw.era === "ABY" ? "ABY" : "BBY",
    blurb: String(raw.blurb ?? "").trim().slice(0, BLURB_MAX),
    vttUrl: String(raw.vttUrl ?? "").trim().slice(0, VTT_MAX),
  };
}

/** "19 BBY", "3 ABY" */
export const formatYear = (year: number, era: Era) => `${year} ${era}`;

export const looksLikeInviteCode = (s: string) => /^[a-z0-9]{8,32}$/.test(s);

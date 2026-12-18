/** Token sizes in map pixels. The scene grid is 64px, and artwork is made to match it, so a medium token is smaller than a square. */
export const GRID_DEFAULT = 64;

export const TOKEN_SIZES = [
  { key: "tiny", label: "Tiny", px: 24 },
  { key: "small", label: "Small", px: 32 },
  { key: "medium", label: "Medium", px: 48 },
  { key: "large", label: "Large", px: 96 },
  { key: "huge", label: "Huge", px: 160 },
] as const;

export type TokenSize = (typeof TOKEN_SIZES)[number]["key"];

export const isTokenSize = (v: unknown): v is TokenSize => typeof v === "string" && TOKEN_SIZES.some((s) => s.key === v);
export const sizePx = (key: string | null | undefined) => TOKEN_SIZES.find((s) => s.key === key)?.px ?? 48;

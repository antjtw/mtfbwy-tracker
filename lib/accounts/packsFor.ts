import { packOverrides } from "./admin";
import { BASE_PACK, enabledPacks } from "../hero/packs";

/** The packs an account has on. If the table can't be read (e.g. the database update hasn't been run yet) it's just the base rules. */
export async function packsFor(userId: string): Promise<Set<string>> {
  try {
    return enabledPacks(await packOverrides(userId));
  } catch (e) {
    console.error("pack lookup failed", (e as Error).message);
    return new Set([BASE_PACK]);
  }
}

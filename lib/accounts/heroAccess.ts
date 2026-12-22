import { getRole, type Role } from "@/lib/auth";
import type { Hero } from "@/lib/hero/types";
import { getStore, type Store } from "@/lib/store";
import type { Character } from "@/lib/types";
import { getAccount } from "./session";
import { isOwnedHeroId, ownedHeroStore } from "./heroStore";

export interface HeroAccess {
  store: Store;
  role: Role;
  /** Set for an account's own Hero: the name to show where the player's name goes */
  ownerName?: string;
  /** Set for an account's own Hero: whose it is */
  userId?: string;
  /** Set for an account's own Hero: rewrites it with the row locked */
  changeHero?: ReturnType<typeof ownedHeroStore>["changeHero"];
}

type Change = { hero: Hero; characterPatch?: Partial<Character> } | { error: string };

/** Applies a change to the Hero as stored now. The old player Heroes have no lock, so they are read and then saved. */
export async function changeHero<T extends Change>(access: HeroAccess, id: string, change: (hero: Hero) => T): Promise<T | null> {
  if (access.changeHero) return access.changeHero(id, change);
  const hero = await access.store.hero(id);
  if (!hero) return null;
  const next = change(hero);
  if ("hero" in next) await access.store.saveHero(id, (next as { hero: Hero }).hero, (next as { characterPatch?: Partial<Character> }).characterPatch);
  return next;
}

/**
 * Who may touch this Hero, and through which store. Account-owned Heroes need their owner signed in and read through
 * the owner-scoped store (so anyone else gets "not found"); the old player Heroes keep working as they did, by role.
 */
export async function accessFor(id: string): Promise<HeroAccess | null> {
  const base = getStore();
  if (isOwnedHeroId(id)) {
    const account = await getAccount();
    if (!account) return null;
    const mine = ownedHeroStore(account.userId);
    const { character, update, hero, saveHero, createHero, addHero } = mine;
    return { store: { ...base, character, update, hero, saveHero, createHero, addHero } as Store, role: "player", ownerName: account.profile?.username ?? account.email, userId: account.userId, changeHero: mine.changeHero };
  }
  const role = await getRole();
  return role ? { store: base, role } : null;
}

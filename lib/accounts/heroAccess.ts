import { getRole, type Role } from "@/lib/auth";
import { getStore, type Store } from "@/lib/store";
import { getAccount } from "./session";
import { isOwnedHeroId, ownedHeroStore } from "./heroStore";

export interface HeroAccess {
  store: Store;
  role: Role;
  /** Set for an account's own Hero: the name to show where the player's name goes */
  ownerName?: string;
  /** Set for an account's own Hero: whose it is */
  userId?: string;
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
    return { store: { ...base, character, update, hero, saveHero, createHero, addHero } as Store, role: "player", ownerName: account.profile?.username ?? account.email, userId: account.userId };
  }
  const role = await getRole();
  return role ? { store: base, role } : null;
}

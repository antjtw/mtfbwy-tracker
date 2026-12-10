/**
 * Starter packs (rules: Equipment categories). A pack is a collection of items, not a container: every pack
 * also carries a storage item that adds inventory capacity.
 */
export interface PackItem {
  name: string;
  qty: number;
  note?: string;
}

export interface StarterPack {
  id: string;
  name: string;
  items: PackItem[];
  storage: { name: string; capacity: number };
}

const ration = (qty: number, note: string): PackItem => ({ name: "Ration portions", qty, note });

export const STARTER_PACKS: readonly StarterPack[] = [
  {
    id: "basic-survival",
    name: "Basic survival pack",
    storage: { name: "Backpack", capacity: 4 },
    items: [ration(15, "dry travel biscuits"), { name: "Healing patches", qty: 3 }, { name: "Communicator", qty: 1 }, { name: "Bedroll", qty: 1 }, { name: "Purifying canteen", qty: 1 }, { name: "Glowrod", qty: 1 }, { name: "Fibrecord", qty: 1, note: "6m" }, { name: "Multi-tool", qty: 1 }],
  },
  {
    id: "advanced-survival",
    name: "Advanced survival pack",
    storage: { name: "Large backpack", capacity: 6 },
    items: [ration(20, "field rations"), { name: "Healing stims", qty: 5 }, { name: "Long-range communicator", qty: 1 }, { name: "Bedroll", qty: 1 }, { name: "Purifying canteen", qty: 1 }, { name: "Glowrod", qty: 1 }, { name: "Fire starters", qty: 1 }, { name: "Macrobinoculars", qty: 1 }],
  },
  {
    id: "spacers",
    name: "Spacer’s pack",
    storage: { name: "Utility belt and satchel", capacity: 4 },
    items: [ration(15, "compressed ship rations"), { name: "Healing stims", qty: 3 }, { name: "Communicator", qty: 1 }, { name: "Bedroll", qty: 1 }, { name: "Canteen", qty: 1 }, { name: "Glowrod", qty: 1 }, { name: "Power cells", qty: 6 }, { name: "Fibrecord", qty: 1, note: "6m, with mag-clamps" }],
  },
  {
    id: "devotees",
    name: "Devotee’s pack",
    storage: { name: "Satchel", capacity: 4 },
    items: [ration(10, "fasting wafers"), { name: "Healing patches", qty: 3 }, { name: "Communicator", qty: 1 }, { name: "Bedroll", qty: 1 }, { name: "Purifying canteen", qty: 1 }, { name: "Glow lamp", qty: 1 }, { name: "Portable holo-projector", qty: 1 }, { name: "Field stabiliser", qty: 1, note: "1 charge" }],
  },
  {
    id: "tradespersons",
    name: "Tradesperson’s pack",
    storage: { name: "Tool belt and toolbox", capacity: 6 },
    items: [ration(10, "street food and preserves"), { name: "Healing patches", qty: 3 }, { name: "Communicator", qty: 1 }, { name: "Bedroll", qty: 1 }, { name: "Canteen", qty: 1 }, { name: "Glowrod", qty: 1 }, { name: "Spare parts pouch", qty: 1 }, { name: "Hand-held diagnostic scanner", qty: 1 }],
  },
  {
    id: "streetwise",
    name: "Streetwise pack",
    storage: { name: "Bandolier and jacket pouches", capacity: 4 },
    items: [ration(10, "street food and dried fruit"), { name: "Healing patches", qty: 3 }, { name: "Communicator", qty: 1 }, { name: "Bedroll", qty: 1 }, { name: "Canteen", qty: 1 }, { name: "Glowrod", qty: 1 }, { name: "Datapad", qty: 1 }, { name: "Lockspike", qty: 1, note: "one-use" }],
  },
];

const key = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/\s+pack$/, "").replace(/[^a-z]+/g, " ").trim();

/** Careers name their pack loosely ("Spacer’s", "Advanced survival"); find the pack either way */
export const packFor = (name: string): StarterPack | undefined => STARTER_PACKS.find((p) => key(p.name) === key(name));

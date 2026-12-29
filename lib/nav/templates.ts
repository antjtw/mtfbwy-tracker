/** Ships a Games Master can start from. Numbers are first guesses to check at the table. */
export interface ShipTemplate {
  key: string;
  label: string;
  name: string;
  hyperdrive: number;
  plotting: number;
  weapons: string;
  notes: string;
}

export const SHIP_TEMPLATES: ShipTemplate[] = [
  { key: "generous-terms", label: "Generous Terms (Campaign 2)", name: "Generous Terms", hyperdrive: 2, plotting: 1, weapons: "Two small blaster cannons", notes: "A very small ship with a Spec 2 hyperdrive: half speed, so every trip takes twice as long as a Class 1 ship." },
  { key: "quick-thing", label: "The quick thing (Campaign 3)", name: "The Quick Thing", hyperdrive: 0.5, plotting: 0.8, weapons: "", notes: "Fast. Half the travel time of a Class 1 ship, with a good navicomputer." },
  { key: "nexu", label: "The Nexu (Campaign 1)", name: "The Nexu", hyperdrive: 1, plotting: 1, weapons: "", notes: "The Nexu crew's ship. A standard Class 1 hyperdrive until the sheet says otherwise." },
  { key: "freighter", label: "Template freighter", name: "Freighter", hyperdrive: 1, plotting: 1, weapons: "One turret", notes: "A middling light freighter. Rename it and change what you need." },
];

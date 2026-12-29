/** Sub-tables for hyperspace events. Roll the die named, read the row. The Games Master can always choose instead. */
export interface TableRow {
  title: string;
  text: string;
  /** What the app can work out from the map */
  auto?: "random-system" | "overshoot" | "double-stretch" | "halve-stretch";
}
export interface SubTable {
  die: number;
  rows: TableRow[];
}

export const MISHAPS: SubTable = {
  die: 12,
  rows: [
    { title: "Torn out", text: "A mass shadow rips the ship into realspace. Mark 1 hull slot. The hyperdrive is dead until someone repairs it." },
    { title: "Motivator burnout", text: "The hyperdrive motivator fails. Limp on with a backup drive if the ship has one, or stop and fix it." },
    { title: "Coolant leak", text: "Start a Countdown (6). Fix it before it runs out, or drop out of hyperspace early." },
    { title: "Mynocks", text: "They're chewing the power cables. Someone has to go outside." },
    { title: "Lost", text: "The ship comes out at a random system within 2 squares. Plot a new route from there.", auto: "random-system" },
    { title: "Overshoot", text: "The ship arrives one system beyond the end of this stretch.", auto: "overshoot" },
    { title: "Slow drift", text: "This stretch takes twice as long.", auto: "double-stretch" },
    { title: "Ion storm", text: "Droids and sensors go haywire until the end of this stretch." },
    { title: "Purrgil", text: "A pod crosses the ship's path. Follow, flee or admire." },
    { title: "Wreckage", text: "Debris from another ship, and maybe a survivor." },
    { title: "Whispers", text: "Someone Force-sensitive hears something in hyperspace. They make a FOR save, or mark 1 Willpower and see a vision." },
    { title: "Lucky slip", text: "This stretch takes half the time, and the crew has found a shortcut worth charting.", auto: "halve-stretch" },
  ],
};

export const PATROLS: SubTable = {
  die: 6,
  rows: [
    { title: "Waved through", text: "They check the transponder and lose interest." },
    { title: "Routine stop", text: "Papers, please. Clean documents and a straight face will do." },
    { title: "Customs inspection", text: "They want to see the hold." },
    { title: "Toll", text: "An official fee, or an unofficial one." },
    { title: "Looking for someone", text: "It might be the crew. It might be who they're carrying." },
    { title: "Interdiction", text: "A gravity well pulls the ship out of hyperspace, and they're ready to board." },
  ],
};

export const ENCOUNTERS: SubTable = {
  die: 8,
  rows: [
    { title: "Distress call", text: "Someone needs help, or wants you to think so." },
    { title: "Fellow travellers", text: "A trader, pilgrim or smuggler with news to swap." },
    { title: "Derelict", text: "A dead ship, still holding air." },
    { title: "Something beautiful", text: "A nebula, a dying star or a double sunrise. Each Hero who stops to look clears 1 Willpower." },
    { title: "Uncharted world", text: "It isn't on any chart. The crew can name it.", },
    { title: "Hidden outpost", text: "Somebody doesn't want to be found." },
    { title: "Strange signal", text: "Old, repeating and not in any known language." },
    { title: "Rival crew", text: "They're after the same thing, and they've seen you." },
  ],
};

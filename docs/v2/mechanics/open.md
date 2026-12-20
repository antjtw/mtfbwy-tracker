## Part G: what to sift through together

### G.1 The picture in numbers

- 554 abilities in the rules data. The effects index holds a reviewed entry for each: 112 "done" (the sheet reads real effects from them), 428 "narrative" (reviewed, nothing for the sheet to calculate) and 14 still "to review".
- The sheet **calculates** from abilities in only these ways: Evasion and the Minor and Major thresholds (always-on or state-switched), roll Advantage and Disadvantage marks read from the wording, immunities and resistances read from the wording, per-rest use counters, the Fury and Assess counters, path dice and casting modifiers, and the unarmed overrides for Shon-Ju and Living Weapon.
- Everything else is text. In particular: **no Willpower cost is ever deducted**, no ability's effect is applied when its Use button is pressed, no condition has an effect, no state other than Evasion and thresholds changes a number, and the Battle Points budget stops nothing.

### G.2 Use counters

See the generated list at the end of this part. The sheet reads "once", "twice" or a number from the words. Where the rules say a use count equals a trait modifier, the counter is wrong (it says 1). Fixing this means giving those abilities a count worked out from the trait.

### G.3 Questions to decide

1. **Companions.** Spending two picks on a companion is a valid build, but the engine does not know the option, so it reports "choose two options" for that level. Five built heroes show this. Do we add a companion option (cost 2, no stat change), or leave it?
2. **Willpower cost on Use.** Should the Use button also mark the Willpower the ability costs? That would need a cost on each ability the app can read. The Cost column in Part F is read from the rules text and covers most abilities.
3. **Conditions.** Do conditions get any automatic effect (for example Frightened giving Disadvantage), or stay as notes?
4. **Damage thresholds.** Should the damage buttons work out Minor, Major, Severe or Massive from a damage number, with armour and "reduce by one threshold" abilities applied, or stay manual?
5. **Rest recovery.** Should a rest refill Hit Point and Willpower slots when the player confirms their rest moves?
6. **Roll flags.** Conditional Advantage (for example "when concealing items") stays a reminder. Do we want a per-roll tick for the player to say it applies?
7. **Counter fixes** in G.2: confirm we should compute counts from the trait modifier.

### G.4 Hero audit (built heroes against the build rules)

Checked 29 heroes (those built from the spec files, with live data overlaid). All pass the engine except the following, which need a decision:

- **Starting arrays that are not a permutation of +2, +1, +1, 0, 0, -1:** Gadge Millet (no +2) and Rodneh Cheekoo (no -1). Need the source sheet to correct.
- **Careers with equipment their rules do not allow:** Bingus-K'aar (labourer, wears armour), Ulon Glost (pod-racer, advanced weapon and armour), Agen Ankor (pathfinder, a kyber weapon above tier 1), Thalen Skellig (force-scholar, a combat suit above tier 1). Custom weapons (Dago's Agmin, Viya's Vibrohammer) are not on the item list.
- **Trait cap:** Orrin Vox has INT +8, above the +7 cap. Kept as specified.
- **Tier 1 picks used up:** Korpel Yurik takes a third and fourth Tier 1 trait pick at level 4. Kept as specified.
- **Proficiency:** Wee Dunga Funq shows non-proficient with a Vibrodagger, because the Tribal pick text does not grant weapon proficiency.
- **Companion levels** (G.3, question 1): Fubbroonfal L4, Gadge Millet L4, Rodneh Cheekoo L4, Drassk L4, Dago Lomek L3.
- **Fixed this session:** Bingus-K'aar's level 9 entry was filed under Technologist/Polestar although its card is an Operative card. It now sits under Wayfarer/Operative. Numbers are unchanged.
- **Not audited:** the roughly 30 heroes built by other players.

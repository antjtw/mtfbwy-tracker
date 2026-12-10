# Figma spec: three new armour cards

For the file **MTFBWY Abilities and Items** (`3H2Hoo9wPi7Nd6SJfEY8O4`), page **Beta cards (Current)** (`86:6584`). Once the cards are in, ask Claude Code to read them from Figma and add them to the website's item list. The website only reads the text layers named below, so keep those layer names and the wording exactly as given.

British English. No em dashes.

## How to build them

Duplicate an existing armour card component, rename it, change only the text layers listed, and add an instance beside it the same way the other cards have one.

- **Scholar's Robes and Traveller's Robes:** duplicate `Armour / Jedi Robes` (`482:14022`).
- **Shield:** duplicate `Armour / Synth-Leather Armour` (`482:14012`), because it already has the `#Type` line "Armour and shields".

Component names follow the pattern `Armour / <Name>`. Do not change layout, fonts, colours or variants.

## The cards

### 1. Scholar's Robes

Component name: `Armour / Scholar’s Robes`

| Text layer | Value |
|---|---|
| `#tier` | 1 |
| `#score` | 0 |
| `#Name` | Scholar’s Robes |
| `#Description` | Very flexible: +2 to Evasion |
| `#EA1` to `#EA3` | leave empty |

Same stats as Jedi Robes. The Force scholar career already says "Scholar’s robes (+2 Evasion, no protection)".

### 2. Traveller's Robes

Component name: `Armour / Traveller’s Robes`

| Text layer | Value |
|---|---|
| `#tier` | 1 |
| `#score` | 0 |
| `#Name` | Traveller’s Robes |
| `#Description` | Flexible: +1 to Evasion |
| `#EA1` to `#EA3` | leave empty |

The Jedi Outcast career lists these as fixed kit but gives no numbers. These are suggested ones, one step below the Jedi Robes. Change them if you have a different idea.

### 3. Shield

Component name: `Armour / Shield`

| Text layer | Value |
|---|---|
| `#Type` | Armour and shields |
| `#tier` | 0 |
| `#score` | 1 |
| `#Name` | Shield |
| `#Description` | One-handed: needs a free hand. Adds 1 to your armour score. |
| `#EA1` | PHY |
| `#EA2` | NRG |
| `#EA3` | leave empty |

This is new design, so treat the numbers as a first pass. Open questions for the rules: does a shield add to your armour slots or replace them, and does it cost a free hand? The text above assumes it adds one slot and needs a hand.

## Optional: higher tiers

If you would like Gladiators to have something to level into, repeat the Shield card with these values.

| Name | `#tier` | `#score` | `#Description` |
|---|---|---|---|
| Improved Shield | 1 | 2 | One-handed: needs a free hand. Adds 2 to your armour score. |
| Advanced Shield | 2 | 3 | One-handed: needs a free hand. Adds 3 to your armour score. |

## When you have finished

Check that the three cards (and any optional ones) appear on the page with an instance next to each, then ask Claude Code to bring them into the item list. Nothing on the website changes until then.

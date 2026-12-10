# Figma prompt: fix the item card typos

Paste this to the Figma agent.

## Task

In the Figma file **MTFBWY Abilities and Items** (file key `3H2Hoo9wPi7Nd6SJfEY8O4`), on the page **Beta cards (Current)** (node `86:6584`), correct the wording on the cards below. Change text only. Do not touch layout, fonts, sizes, colours, variants or layer names.

The website reads these cards as its source for weapons, armour and tools, so the wording must match exactly what is given here. British English throughout.

## Corrections

| Card (component) | Text layer | Currently | Change to |
|---|---|---|---|
| Weapon / Amban Phase-Pulse Blaster (`491:17583`) | `#Property 3` | Disintergrating | Disintegrating |
| Weapon / A280 Blaster Rifle (`491:17616`) | `#Description` | A double-barreled rifle with flexible output. | A double-barrelled rifle with flexible output. |
| Armour / Low Coverage Plastoid Armour (`482:14015`) | `#Description` | Sparse plastoid plating offer minimal protection and no movement penalties. Flexible; grants +1 to evasion | Sparse plastoid plating offers minimal protection and no movement penalties. Flexible: +1 to Evasion |

The last change also brings that card into line with the other armour cards, which all read "Flexible: +1 to Evasion".

## Other places the same text appears

A search of the page found these as well. Fix them in the same way (they may inherit from the component above, in which case there is nothing to do, but check whether each is an override):

- Instances: `491:17767` (Amban), `491:17760` (A280 Blaster Rifle), `491:17740` (Low Coverage Plastoid Armour).
- The older template card `.armour card` (`305:3902`), layer `#Feature`: "Synthetic leather patches offer minimal protection but no movement penalties. Flexible; grants +1 to evasion." Change to "Synthetic leather patches offer minimal protection but no movement penalties. Flexible: +1 to Evasion." Skip this one if the card is marked legacy or hidden and you are unsure.

## How

1. Create a session for the file, then read the text layers first. Use `figma.currentPage.findAllWithCriteria({ types: ['TEXT'] })` after `await figma.setCurrentPageAsync(page)`.
2. Load each text node's font (`await figma.loadFontAsync(node.fontName)`; read ranges if the font is `figma.mixed`) before changing `characters`.
3. Change only the characters named above.
4. Search the whole page again for `Disintergrating`, `double-barreled`, `plating offer minimal` and `grants +1 to evasion`. There should be no matches.
5. Take a screenshot of the three main cards to check nothing has wrapped, clipped or moved.
6. Report the node ids you changed.

## Do not change

- The two Improved Shotgun cards (Tier 1 and Tier 2) share a name on purpose.
- Any stats, tiers, damage or properties.

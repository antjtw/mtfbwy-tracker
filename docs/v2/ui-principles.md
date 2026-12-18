# UI principles for the tracker

Read this before building or changing any screen. It exists because phase 6 shipped as a wall of buttons and had to be redone. The aim is a calm, plain, government-grade interface (think GOV.UK Design System) in the tracker's own palette. When in doubt, take something away.

## Ask first

1. What is the one thing a person does on this screen?
2. What is the single most important action? That is the only button.
3. What can be removed, merged or moved behind a link?

## Actions

- **One primary button per screen**, at the end of the content or form: "Save adversary", "Add to scene". It is the gold pill (`.btn`).
- **Secondary buttons are rare.** If a screen has two, the second is almost certainly a link.
- **Everything else is a text link** (`.link-action`): Edit, Copy, Remove, Sheet, Cancel, Add another, Reset. Links read as quieter and let the eye find the one real action.
- **List rows carry at most two links**, and the item's name is itself the link that opens it. No button groups in rows. Never a row of pills.
- **Destructive actions get their own step.** The link goes to a question ("Remove Shield Trooper?"), says what else is lost, and offers one warning button (`.btn.danger`) and a "Cancel" link. Do not put "Confirm" buttons beside the item.
- Controls that are the content itself (a row of HP slots, a toggle) are not "buttons" in this sense. Keep them small and plainly drawn.

## Page anatomy

1. Back link (when the screen is one level down).
2. One `h1` (the dashboard supplies it), then one short lede.
3. The content: a list, a summary, or a form.
4. The primary action, then a Cancel link.

## Lists

- A plain list (`ul`): the name as a link, then one quiet line of facts under it (type, tier, HP). Not a card per row, not a table of buttons.
- Search and filters sit above, one row, labelled, never squashed (selects size to their text).
- Empty state: one sentence and the primary action.

## Forms

- One column. Label above the field. Hint text under the label, not in a placeholder.
- Group related fields in a `fieldset` with a `legend` (the legend is the section heading). Do not use unlabelled rows of inputs.
- Size a field to its answer: numbers narrow, names medium, descriptions wide. Align them on one left edge.
- Repeated items (weapons, features) are separated by a rule, each with a "Remove" link; "Add another" is a link below the last.
- Validation messages say what to change, in a sentence, next to the field.

## Words

- Use the game's words (Focus, Despair, Hero). British English, no em dashes.
- Link and button text says what it does: "Remove Shield Trooper", never "OK" or "Confirm". If the visible text is short ("Remove"), the accessible name carries the rest.

## Layout and tokens

- Spacing only from `--pad-*`, on the 4px grid. Text blocks at most 640px wide, forms and lists at most 720px. Do not invent colours; reuse `--text-gold`, `--text-subdued`, `--outline-navy`, `--surface-navy-*`.
- Existing pieces to reuse before writing CSS: `.field`, `.stack`, `.actions`, `.check`, `.link-action`, `.danger-link`, `.btn`, `.btn.danger`, `.hint`, `.lede`.
- Targets at least 44px (`--target`). Focus rings visible. Works at 390px with no sideways scroll.

## Before shipping any screen

- Count the buttons. More than one: justify each or turn it into a link.
- Render it at 1100px and 390px and look at it as a stranger would. Is the primary action obvious in two seconds? Is anything lined up by accident?
- Read every label and link out of context. Would a screen reader user know what it acts on?

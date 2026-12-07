import { describe, expect, it } from "vitest";
import { tasksFor } from "./overview";
import { emptyHero } from "./engine";
import { SPECIES } from "./data";

describe("Create your Hero task list", () => {
  it("starts with nothing selected", () => {
    const tasks = tasksFor(emptyHero());
    expect(tasks.map((t) => t.step)).toEqual(expect.arrayContaining(["species", "origin", "path", "career", "traits"]));
    for (const t of tasks) expect(t.state).toBe("none");
    expect(tasks[0]).toMatchObject({ summary: "None selected", title: "Select a Species", titleIsLink: true, tag: "Not selected" });
  });

  it("shows a chosen species with its name, and marks it done once it has nothing left to choose", () => {
    const plain = SPECIES.find((s) => !s.subspecies && s.choices.length === 0);
    if (!plain) return;
    const hero = emptyHero();
    hero.species = { ...hero.species, id: plain.id };
    const species = tasksFor(hero).find((t) => t.step === "species")!;
    expect(species.state).toBe("done");
    expect(species).toMatchObject({ title: plain.name, titleIsLink: false, tag: "Complete", linkText: "Select a different Species" });
    expect(species.summary).toContain("Damage");
  });
});

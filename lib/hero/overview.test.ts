import { describe, expect, it } from "vitest";
import { tasksFor } from "./overview";
import { emptyHero } from "./engine";
import { SPECIES } from "./data";

describe("Create your Hero task list", () => {
  it("starts with nothing selected", () => {
    const tasks = tasksFor(emptyHero());
    expect(tasks.map((t) => t.step)).toEqual(expect.arrayContaining(["species", "origin", "path", "career", "traits"]));
    for (const t of tasks) expect(t.state).toBe("none");
    expect(tasks[0].summary).toBe("None selected");
  });

  it("shows a chosen species with its name, and marks it done once it has nothing left to choose", () => {
    const plain = SPECIES.find((s) => !s.subspecies && s.choices.length === 0);
    if (!plain) return;
    const hero = emptyHero();
    hero.species = { ...hero.species, id: plain.id };
    const species = tasksFor(hero).find((t) => t.step === "species")!;
    expect(species.state).toBe("done");
    expect(species.summary).toBe(plain.name);
  });
});

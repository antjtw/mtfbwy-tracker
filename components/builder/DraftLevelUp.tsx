"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import { cleanTraitArray, emptyHero } from "@/lib/hero/engine";
import { creationIssues, levelInfo, levelToWorkOn } from "@/lib/hero/levelup";
import type { Card, Hero } from "@/lib/hero/types";
import { LevelUp } from "./LevelUp";

const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Level-up before the Hero exists: reads the draft from the browser, takes a level on it, and hands it back to "Create your Hero" */
export function DraftLevelUp({ userId, cards }: { userId: string; cards: Card[] }) {
  const storageKey = `mtfbwy-draft-${userId}`;
  const params = useSearchParams();
  const [hero, setHero] = useState<Hero | null | undefined>(undefined);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      const saved = raw ? (JSON.parse(raw) as { hero?: Hero }) : null;
      setHero(saved?.hero ? { ...emptyHero(), ...saved.hero, traitArray: cleanTraitArray(saved.hero.traitArray) } : null);
    } catch {
      setHero(null);
    }
  }, [storageKey]);

  const back = <p className="section"><Link className="standalone" href="/heroes/new">Back to your Hero</Link></p>;
  if (hero === undefined) return null;
  if (hero === null) {
    return (
      <>
        <PageHeading title="Start your Hero first"><p className="lede">There’s no Hero in progress in this browser. Begin one, then come back to progress your path.</p></PageHeading>
        {back}
      </>
    );
  }
  const unfinished = creationIssues(hero);
  if (unfinished.length) {
    return (
      <>
        <PageHeading title="Finish your Hero first"><p className="lede">Starting at a higher level builds on your first choices, and a few are still open.</p></PageHeading>
        <ul className="plain-list">{unfinished.map((i, n) => <li key={n}>{i.message}</li>)}</ul>
        {back}
      </>
    );
  }
  const level = Number(params.get("level")) || levelToWorkOn(hero);
  const info = level ? levelInfo(hero, level) : null;
  if (!level || !info) {
    return (
      <>
        <PageHeading title="Nothing more to take"><p className="lede">Your Hero has reached the highest level, or that level isn’t open yet.</p></PageHeading>
        {back}
      </>
    );
  }
  const followed = new Set(info.followed.map((f) => slug(f.pathName)));
  const pathCards = cards.filter((c) => c.sourceType === "path" && followed.has(slug(c.path)));
  const save = (next: Hero) => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      const prev = raw ? (JSON.parse(raw) as { adventure?: string }) : {};
      sessionStorage.setItem(storageKey, JSON.stringify({ ...prev, hero: next }));
    } catch {
      /* the draft just isn't kept between pages */
    }
  };
  return <LevelUp characterId="draft" characterName={hero.identity.name.trim() || "Your Hero"} hero={hero} level={level} cards={pathCards} draft={{ onSave: save }} />;
}

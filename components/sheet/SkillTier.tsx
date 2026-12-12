import { STEP_LABEL } from "./StatsTab";
import type { ProficiencyStep } from "@/lib/hero/types";

const FILES = ["untrained", "trained", "proficient", "expertise"] as const;

/**
 * The training-tier marker from the design: an outlined circle (Untrained), a half-filled circle (Trained), a filled circle
 * (Proficient) and a diamond (Expertise), 12 × 12 px. The diamond is drawn 14 px so it reads as large as the circles. The name
 * of the tier is given to assistive technology by the row or the legend it sits in, so the picture itself is hidden from it.
 */
export function SkillTier({ step }: { step: ProficiencyStep }) {
  const size = step === 3 ? 14 : 12;
  return (
    <span className={`cs-tier step-${step}`} aria-hidden="true" data-tier={STEP_LABEL[step]}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/skill-tiers/${FILES[step]}.svg`} alt="" width={size} height={size} />
    </span>
  );
}

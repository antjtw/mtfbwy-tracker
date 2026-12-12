/** The tier names in order. Mastery sits above Expertise; no data produces it yet, so only a step of 4 or more ever draws it. */
export const TIER_LABEL = ["Untrained", "Trained", "Proficient", "Expertise", "Mastery"] as const;

const FILES = ["untrained", "trained", "proficient", "expertise", "mastery"] as const;

/**
 * The training-tier marker from the design: an outlined circle (Untrained), a half-filled circle (Trained), a filled circle
 * (Proficient), a diamond (Expertise) and an eight-point star (Mastery), 12 × 12 px. The last two are drawn 14 px so they read
 * as large as the circles. The name of the tier is given to assistive technology by the row or the legend it sits in, so the
 * picture itself is hidden from it.
 */
export function SkillTier({ step }: { step: number }) {
  const at = Math.max(0, Math.min(step, FILES.length - 1));
  const size = at >= 3 ? 14 : 12;
  return (
    <span className={`cs-tier step-${at}`} aria-hidden="true" data-tier={TIER_LABEL[at]}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/skill-tiers/${FILES[at]}.svg`} alt="" width={size} height={size} />
    </span>
  );
}

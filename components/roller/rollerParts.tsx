"use client";

import { IconButton } from "@/components/ui/IconButton";

/*
 * Small pieces of the roll dialogue: the flat dice drawings (Figma "Dice illustrations"), the cream Die, and the plus and minus
 * Icon buttons. The colours all come from the --die-* properties.
 */

const D12_FILL = "M25.4928 3.39864L31.3596 11.3986L31.3596 21.2874L25.4928 29.2874L15.9996 32.343L6.50652 29.2874L0.639648 21.2874L0.639648 11.3986L6.50652 3.39864L15.9996 0.343018L25.4928 3.39864Z";
const D12_LINE = "M16.0488 0.190521L25.542 3.24619L25.5908 3.26181L25.6221 3.3038L31.5195 11.3458L31.5195 21.3399L25.6221 29.3819L25.5908 29.4239L25.542 29.4395L16.0488 32.4952L15.999 32.5108L15.9502 32.4952L6.45703 29.4395L6.4082 29.4239L6.37695 29.3819L0.479492 21.3399L0.479492 11.3458L6.37695 3.3038L6.4082 3.26181L6.45703 3.24619L15.9502 0.190521L15.999 0.174896L16.0488 0.190521ZM10.0635 24.7872L6.83594 29.2257L15.999 32.1749L25.1621 29.2257L21.9375 24.7872L10.0635 24.7872ZM0.799805 21.2345L6.54883 29.0763L9.80273 24.5977L6.13281 13.3038L0.799805 11.5714L0.799805 21.2345ZM25.8652 13.3048L22.1953 24.5977L25.4482 29.0753L31.1992 21.2345L31.1992 11.5714L25.8652 13.3048ZM6.44824 13.2393L10.0967 24.4679L21.9023 24.4679L25.5498 13.2393L15.999 6.30087L6.44824 13.2393ZM16.1602 6.02158L25.7656 13.0011L31.0713 11.2774L25.3936 3.53427L16.1602 0.562592V6.02158ZM6.60449 3.53427L0.926758 11.2765L6.23242 13.0001L15.8398 6.0206V0.561615L6.60449 3.53427Z";

/** A flat d12 showing a number: Balance in blue, Despair in red. 56 x 58px. */
export function DieFlat({ kind, value, label }: { kind: "balance" | "despair"; value: number; label?: string }) {
  return (
    <svg className="rl-die-flat" width="56" height="58" viewBox="0 0 32 32.7" role="img" aria-label={label ?? `${kind === "balance" ? "Balance" : "Despair"} die ${value}`} focusable="false">
      <path d={D12_FILL} fill={`var(--die-${kind}-surface)`} fillRule="evenodd" clipRule="evenodd" />
      <path d={D12_LINE} fill={`var(--die-${kind}-outline)`} stroke={`var(--die-${kind}-outline)`} strokeWidth="0.333333" />
      <text x="16" y="21" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="var(--font-body)" fill={`var(--die-${kind}-number)`}>{value}</text>
    </svg>
  );
}

/** A flat d20 in the cream colours: 48 x 56px */
export function D20Flat({ value }: { value: number }) {
  return (
    <svg className="rl-die-flat" width="48" height="56" viewBox="0 0 48 56" role="img" aria-label={`d20 ${value}`} focusable="false">
      <path d="M24 1.5L45.5 14V42L24 54.5L2.5 42V14Z" fill="var(--die-bonus-surface)" stroke="var(--die-bonus-outline)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 10L38.5 38.5H9.5ZM24 1.5V10M45.5 14L38.5 38.5M2.5 14L9.5 38.5M9.5 38.5L24 54.5M38.5 38.5L24 54.5" fill="none" stroke="var(--die-bonus-outline)" strokeWidth="1.5" strokeLinejoin="round" />
      <text x="24" y="33" textAnchor="middle" fontSize="15" fontWeight="700" fontFamily="var(--font-body)" fill="var(--die-bonus-number)">{value}</text>
    </svg>
  );
}

/** The cream Die: 34 x 34px, for Advantage, Disadvantage, path dice, Defiant and damage dice */
export function CreamDie({ value, label }: { value: number; label: string }) {
  return (
    <span className="rl-cream" role="img" aria-label={`${label} ${value}`}>
      {value}
    </span>
  );
}

/**
 * A row with minus and plus: label, minus, a 24px number, plus, with no gaps. 0 to `max`; the button at each limit is disabled.
 * `compact` is the 44px dice row inside Add more dice.
 */
export function IconStepper({ label, shown, value, onChange, disabled, max = 8, compact = false }: { label: string; /** The words on the row, when they differ from the accessible name */ shown?: string; value: number; onChange: (n: number) => void; disabled?: boolean; max?: number; compact?: boolean }) {
  return (
    <div className={compact ? "rl-dice-row" : "rl-row rl-control"} role="group" aria-label={label}>
      <span className="rl-row-label" aria-hidden="true">{shown ?? label}</span>
      <span className="rl-stepper">
        <IconButton icon="minus" label={`One fewer: ${label}`} disabled={disabled || value <= 0} onClick={() => onChange(value - 1)} />
        <output className="rl-stepper-value" aria-live="polite">{value}</output>
        <IconButton icon="plus" label={`One more: ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} />
      </span>
    </div>
  );
}

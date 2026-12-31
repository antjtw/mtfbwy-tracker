import { Icon } from "./Icon";

/** Minus, a number and plus: 36px circles with a 44px press area, 8px from the number. The compact stepper (Figma "Stepper"). */
export function Stepper({ value, onChange, min = 0, max, group, fewer, more, valueLabel }: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max: number;
  /** Names the pair: "Armour slots you have" */
  group?: string;
  fewer: string;
  more: string;
  /** What a screen reader says for the number, when the digit alone isn't enough */
  valueLabel?: string;
}) {
  return (
    <span className="stepper-compact" role={group ? "group" : undefined} aria-label={group}>
      <button type="button" aria-label={fewer} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" />
      </button>
      <output aria-live="polite" aria-label={valueLabel}>{value}</output>
      <button type="button" aria-label={more} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Icon name="plus" />
      </button>
    </span>
  );
}

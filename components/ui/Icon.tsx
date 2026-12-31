/** The shared 24 x 24 icons, drawn exactly as in the Luminous file (page 13:135). Decorative: pair with a text label. */
const LINES = {
  cross: "M17 7L12 12M12 12L7 17M12 12L17 17M12 12L7 7",
  plus: "M12 5.63604L12 12M12 12L12 18.364M12 12L18.364 12M12 12L5.63603 12",
  minus: "M18.364 12L12 12L5.63603 12",
  "chevron-down": "M7 10.5L12 15.5L17 10.5",
  "chevron-up": "M7 14.5L12 9.5L17 14.5",
  "chevron-right": "M10 7L15 12L10 17",
} as const;

const TICK =
  "M16.1668 7.62558C16.5586 7.30443 17.1376 7.32617 17.5047 7.69101C17.8962 8.08035 17.8987 8.71343 17.5096 9.10507L10.3494 16.3053C10.1617 16.4939 9.90654 16.6002 9.64043 16.6002C9.37431 16.6002 9.11912 16.4939 8.93144 16.3053L6.49101 13.8512L6.42265 13.775C6.10317 13.3813 6.12769 12.8013 6.49492 12.4361C6.86215 12.0712 7.44201 12.0501 7.83379 12.3717L7.90898 12.441L9.63945 14.1812L16.0906 7.69492L16.1668 7.62558Z";

const TICK_CIRCLE =
  "M3.03574 11.1959C3.47979 6.2455 7.85292 2.59211 12.8033 3.03574C17.7538 3.47965 21.4081 7.85283 20.9645 12.8033C20.5205 17.754 16.1466 21.4084 11.1959 20.9644C6.24533 20.5204 2.59182 16.1465 3.03574 11.1959ZM17.5045 7.69101C17.1374 7.32626 16.5584 7.30445 16.1666 7.62558L16.0904 7.69492L9.63926 14.1812L7.90879 12.441L7.83359 12.3717C7.44182 12.0502 6.86193 12.0713 6.49473 12.4361C6.12762 12.8013 6.10309 13.3814 6.42246 13.775L6.49082 13.8512L8.93125 16.3053C9.11888 16.4939 9.37418 16.6001 9.64024 16.6002C9.9063 16.6002 10.1615 16.4939 10.3492 16.3053L17.5094 9.10507C17.8985 8.71343 17.896 8.08035 17.5045 7.69101Z";

export type IconName = keyof typeof LINES | "tick" | "tick-circle";

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      {name === "tick" ? (
        <path d={TICK} fill="currentColor" />
      ) : name === "tick-circle" ? (
        <path fillRule="evenodd" clipRule="evenodd" d={TICK_CIRCLE} fill="currentColor" />
      ) : (
        <path d={LINES[name]} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> & {
  icon: IconName;
  /** Becomes the accessible name: there is no visible text */
  label: string;
};

/** An icon on its own: 44px to press, 24px to see. Hover, press and focus circles come from `.icon-button` */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton({ icon, label, className, type = "button", ...rest }, ref) {
  return (
    <button ref={ref} type={type} className={`icon-button${className ? ` ${className}` : ""}`} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
});

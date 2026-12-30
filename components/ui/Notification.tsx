import { IconButton } from "./IconButton";

export type NotificationType = "generic" | "error" | "success" | "warning" | "info";

/**
 * A message box (Figma "Notification"): generic, error, success, warning or info. Errors are announced at once (role alert), the
 * rest politely (role status). Give `onClose` to add a dismiss button.
 */
export function Notification({ type = "generic", title, children, onClose, role, className }: {
  type?: NotificationType;
  title?: string;
  children?: React.ReactNode;
  onClose?: () => void;
  role?: "alert" | "status" | "none";
  className?: string;
}) {
  const r = role ?? (type === "error" ? "alert" : "status");
  return (
    <div className={`notification ${type}${className ? ` ${className}` : ""}`} role={r === "none" ? undefined : r}>
      <div className="notification-text">
        {title ? <strong>{title}</strong> : null}
        {children}
      </div>
      {onClose && <IconButton icon="cross" label="Dismiss" onClick={onClose} />}
    </div>
  );
}

// Adapted from Ingot UI's Loopo components (https://ingotui.com/systems/loopo).
import type * as React from "react";
import { ScanLine } from "lucide-react";
// Empty state: duo-tone icon tile, one-line title, helpful description, one primary action.
function EmptyState({
  title,
  description,
  action,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div data-slot="empty-state" className={className} {...props}>
      <span
        data-slot="empty-state-icon"
        className="relative mb-4 flex size-12 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-fu-card"
      >
        <ScanLine size={22} />
      </span>
      <h3
        data-slot="empty-state-title"
        className="text-[15px] font-medium tracking-[-0.01em] text-foreground"
      >
        {title}
      </h3>
      <p
        data-slot="empty-state-description"
        className="mt-1 max-w-72 text-[13px] leading-relaxed text-muted-foreground"
      >
        {description}
      </p>
      {action && (
        <div data-slot="empty-state-action" className="mt-5">
          {action}
        </div>
      )}
    </div>
  );
}

export { EmptyState };

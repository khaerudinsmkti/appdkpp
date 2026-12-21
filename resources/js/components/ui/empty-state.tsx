import type { LucideIcon } from "lucide-react"
import * as React from "react"

import { cn } from "@/lib/utils"

type EmptyStateProps = React.ComponentProps<"div"> & {
  icon: LucideIcon
  title: string
  description: string
  action?: React.ReactNode
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center dark:border-border dark:bg-secondary/40",
        className
      )}
      {...props}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-blue-200/80 bg-[#EAF4FF] text-primary dark:border-primary/30 dark:bg-primary/15">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold tracking-tight text-foreground">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export { EmptyState }


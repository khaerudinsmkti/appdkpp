import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "ai-shimmer rounded-[8px] bg-muted/90 dark:bg-muted/60",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }

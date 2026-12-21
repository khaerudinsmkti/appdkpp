import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1.5 [&>svg]:pointer-events-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-[color,background-color,box-shadow] duration-200 overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "border-blue-200/80 bg-[#EAF4FF] text-primary dark:border-primary/30 dark:bg-primary/15 [a&]:hover:bg-primary/20",
        secondary:
          "border-slate-200 bg-slate-100 text-slate-700 dark:border-border dark:bg-secondary dark:text-secondary-foreground [a&]:hover:bg-accent",
        destructive:
          "border-rose-200 bg-rose-50 text-rose-700 dark:border-destructive/30 dark:bg-destructive/15 dark:text-rose-300 [a&]:hover:bg-destructive/20",
        warning:
          "border-amber-200 bg-[#FEF6D8] text-[#A16207] dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
        success:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
        info:
          "border-cyan-200 bg-[#E2F7FC] text-[#0E8A9E] dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300",
        outline:
          "border-slate-200 text-slate-700 dark:border-border dark:text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }

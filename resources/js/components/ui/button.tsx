import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out active:translate-y-[1px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-destructive aria-invalid:border-destructive cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-[#0052A3] hover:shadow-[0_4px_12px_rgba(0,102,204,0.24)]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 hover:shadow-[0_4px_12px_rgba(225,29,72,0.24)] focus-visible:ring-destructive",
        outline:
          "border border-slate-200 bg-white text-[#1E293B] hover:border-blue-200 hover:bg-[#EAF4FF]/60 hover:text-primary dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-accent",
        secondary:
          "border border-slate-200 bg-slate-50 text-[#1E293B] hover:bg-slate-100 dark:border-border dark:bg-secondary dark:text-foreground",
        ghost:
          "text-slate-600 hover:bg-[#EAF4FF]/70 hover:text-primary dark:text-muted-foreground dark:hover:bg-accent",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3.5",
        sm: "h-8.5 rounded-xl px-3 text-xs has-[>svg]:px-2.5",
        lg: "h-11 rounded-xl px-5 text-sm has-[>svg]:px-4",
        icon: "size-9 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }

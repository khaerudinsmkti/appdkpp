import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] text-sm font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out active:translate-y-[1px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-destructive aria-invalid:border-destructive cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-[#3B78E7] hover:shadow-[0_4px_12px_rgba(66,133,244,0.26)]",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-[#D33426] hover:shadow-[0_4px_12px_rgba(234,67,53,0.24)] focus-visible:ring-destructive",
        outline:
          "border-[1.5px] border-border bg-card text-primary hover:bg-primary/8 hover:border-primary/40",
        secondary:
          "border-[1.5px] border-border bg-secondary text-foreground hover:bg-accent",
        ghost:
          "text-primary hover:bg-primary/8 hover:text-primary",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10.5 px-4 py-2.5 has-[>svg]:px-3.5",
        sm: "h-9 rounded-[8px] px-3 text-xs has-[>svg]:px-2.5",
        lg: "h-12 rounded-[8px] px-6 text-base has-[>svg]:px-5",
        icon: "size-10 rounded-[8px]",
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

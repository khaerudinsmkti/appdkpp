import * as React from "react"

import { cn } from "@/lib/utils"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      role="status"
      aria-label="Loading"
      viewBox="0 0 24 8"
      fill="none"
      className={cn("h-2.5 w-6 shrink-0", className)}
      {...props}
    >
      <rect
        x="1"
        y="2"
        width="6"
        height="4"
        rx="2"
        className="fill-current animate-pulse"
      />
      <rect
        x="9"
        y="1"
        width="6"
        height="6"
        rx="2"
        className="fill-current animate-pulse [animation-delay:150ms]"
      />
      <rect
        x="17"
        y="2"
        width="6"
        height="4"
        rx="2"
        className="fill-current animate-pulse [animation-delay:300ms]"
      />
    </svg>
  )
}

export { Spinner }

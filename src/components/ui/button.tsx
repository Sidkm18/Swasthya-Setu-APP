import * as React from "react"
import { cn } from "@/lib/utils"

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'secondary' | 'destructive';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function buttonVariants({ variant = "default", size = "default" }: Pick<ButtonProps, "variant" | "size"> = {}) {
  return cn(
    "inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    {
      "bg-primary text-primary-foreground hover:bg-blue-700": variant === "default",
      "bg-destructive text-destructive-foreground hover:bg-red-700": variant === "destructive",
      "border border-border bg-background text-foreground hover:bg-muted": variant === "outline",
      "bg-secondary text-secondary-foreground hover:bg-secondary/80": variant === "secondary",
      "hover:bg-muted hover:text-foreground": variant === "ghost",
      "h-11 px-5 py-2": size === "default",
      "h-9 rounded-lg px-3": size === "sm",
      "h-12 px-6 text-base": size === "lg",
      "h-11 w-11": size === "icon",
    },
  )
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button }

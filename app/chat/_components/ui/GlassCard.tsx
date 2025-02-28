// app/chat/_components/ui/GlassCard.tsx
import { cn } from "@/lib/utils";
import { GLASS, ANIMATION } from "../constants";
import React, { forwardRef } from "react";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  intensity?: "light" | "medium" | "heavy";
  glow?: boolean;
  children: React.ReactNode;
  roundedFull?: boolean;
  interactive?: boolean;
  as?: React.ElementType;
}

/**
 * Reusable glass morphism card component
 * Features configurable blur intensity and optional glow effect
 * Enhanced with interactive states and improved accessibility
 */
export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(({ 
  children, 
  className, 
  intensity = "medium",
  glow = false,
  roundedFull = false,
  interactive = false,
  as: Component = "div",
  ...props 
}, ref) => {
  return (
    <Component 
      ref={ref}
      className={cn(
        GLASS[intensity],
        roundedFull ? "rounded-full" : "rounded-xl",
        "relative",
        interactive && [
          "transition-all",
          ANIMATION.duration.fast,
          "hover:shadow-md",
          "hover:bg-card/60",
          "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary/40",
          "active:scale-[0.99]"
        ],
        className
      )} 
      tabIndex={interactive ? 0 : undefined}
      {...props}
    >
      {glow && (
        <div className={cn(
          "absolute inset-0 -z-10 bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-full blur-xl",
          interactive ? "opacity-80 transition-opacity group-hover:opacity-100" : "opacity-80"
        )}></div>
      )}
      {children}
    </Component>
  );
}); 

GlassCard.displayName = "GlassCard"; 
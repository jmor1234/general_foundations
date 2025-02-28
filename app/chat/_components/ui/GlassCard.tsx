// app/chat/_components/ui/GlassCard.tsx
import { cn } from "@/lib/utils";
import { GLASS } from "../constants";
import React from "react";

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  intensity?: "light" | "medium" | "heavy";
  glow?: boolean;
  children: React.ReactNode;
  roundedFull?: boolean;
}

/**
 * Reusable glass morphism card component
 * Features configurable blur intensity and optional glow effect
 */
export function GlassCard({ 
  children, 
  className, 
  intensity = "medium",
  glow = false,
  roundedFull = false,
  ...props 
}: GlassCardProps) {
  return (
    <div 
      className={cn(
        GLASS[intensity],
        roundedFull ? "rounded-full" : "rounded-xl",
        "relative",
        className
      )} 
      {...props}
    >
      {glow && (
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-full blur-xl opacity-80"></div>
      )}
      {children}
    </div>
  );
} 
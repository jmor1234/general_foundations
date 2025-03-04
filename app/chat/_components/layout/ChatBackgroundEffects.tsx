// app/chat/_components/layout/ChatBackgroundEffects.tsx
import { cn } from "@/lib/utils";
import { ANIMATION } from "../constants";
import React from "react";

interface GradientData {
  position: string;
  color: string;
  blur: string;
  opacity: string;
  animation: string;
  duration: string;
  delay?: string;
}

interface ChatBackgroundEffectsProps {
  className?: string;
}

// Define a function to generate the gradients rather than hardcoding them
const createGradients = (): GradientData[] => [
  {
    position: "absolute top-0 left-1/4 w-[500px] h-[500px]",
    color: "bg-primary/5",
    blur: "blur-3xl",
    opacity: "opacity-50",
    animation: "animate-pulse-slow",
    duration: "15s",
    delay: "0s"
  },
  {
    position: "absolute bottom-1/4 right-1/3 w-[400px] h-[400px]",
    color: "bg-accent/10",
    blur: "blur-3xl",
    opacity: "opacity-60",
    animation: "animate-pulse-medium",
    duration: "20s",
    delay: "2s"
  },
  {
    position: "absolute top-1/3 right-1/4 w-[300px] h-[300px]",
    color: "bg-secondary/5",
    blur: "blur-2xl",
    opacity: "opacity-40",
    animation: "animate-pulse-medium",
    duration: "18s",
    delay: "1s"
  }
];

// Memoize the gradients so they're only created once
const gradients = createGradients();

/**
 * Decorative gradient backgrounds for the chat interface
 * Features subtle animated gradients with blur effects
 * Optimized for performance with will-change and hardware acceleration
 */
export const ChatBackgroundEffects = React.memo(function ChatBackgroundEffects(
  { className }: ChatBackgroundEffectsProps = {}
) {
  return (
    <div 
      className={cn(
        "absolute inset-0 -z-10 overflow-hidden",
        "will-change-transform",
        className
      )} 
      aria-hidden="true"
    >
      {gradients.map((gradient, index) => (
        <div 
          key={index}
          className={cn(
            gradient.position,
            gradient.color,
            gradient.blur,
            gradient.opacity,
            gradient.animation,
            "rounded-full transform-gpu"
          )}
          style={{ 
            animationDuration: gradient.duration,
            animationDelay: gradient.delay 
          }}
        />
      ))}
    </div>
  );
});

// Explicitly set display name for better debugging
ChatBackgroundEffects.displayName = "ChatBackgroundEffects"; 
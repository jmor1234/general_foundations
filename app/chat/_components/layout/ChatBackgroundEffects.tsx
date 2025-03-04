// app/chat/_components/layout/ChatBackgroundEffects.tsx
import { cn } from "@/lib/utils";
import { ANIMATION } from "../constants";
import React from "react";

/**
 * Properties that define a background gradient blob
 */
interface GradientData {
  position: string;  // Positioning classes
  color: string;     // Background color with opacity
  blur: string;      // Blur intensity
  opacity: string;   // Opacity level
  animation: string; // Animation type
  duration: string;  // Animation duration
  delay?: string;    // Optional animation delay
}

interface ChatBackgroundEffectsProps {
  className?: string;
}

/**
 * Creates an array of gradient configurations for the background effects
 */
const createGradients = (): GradientData[] => [
  {
    position: "absolute top-0 left-1/4 w-[500px] h-[500px]",
    color: "bg-primary/10",
    blur: "blur-3xl",
    opacity: "opacity-60",
    animation: "animate-pulse-slow",
    duration: "15s",
    delay: "0s"
  },
  {
    position: "absolute bottom-1/4 right-1/3 w-[400px] h-[400px]",
    color: "bg-accent/15",
    blur: "blur-3xl",
    opacity: "opacity-70",
    animation: "animate-pulse-medium",
    duration: "20s",
    delay: "2s"
  },
  {
    position: "absolute top-1/3 right-1/4 w-[300px] h-[300px]",
    color: "bg-secondary/10",
    blur: "blur-2xl",
    opacity: "opacity-50",
    animation: "animate-pulse-medium",
    duration: "18s",
    delay: "1s"
  }
];

// Create gradients once to prevent recreation on each render
const gradients = createGradients();

/**
 * Renders decorative gradient blobs in the background
 * Uses hardware acceleration and memoization for performance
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

ChatBackgroundEffects.displayName = "ChatBackgroundEffects"; 
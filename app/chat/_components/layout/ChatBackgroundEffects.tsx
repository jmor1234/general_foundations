// app/chat/_components/layout/ChatBackgroundEffects.tsx
import { cn } from "@/lib/utils";

interface ChatBackgroundEffectsProps {
  className?: string;
}

/**
 * Decorative gradient backgrounds for the chat interface
 * Features subtle animated gradients with blur effects
 */
export function ChatBackgroundEffects({ className }: ChatBackgroundEffectsProps = {}) {
  const gradients = [
    {
      position: "absolute top-0 left-1/4 w-[500px] h-[500px]",
      color: "bg-primary/5",
      blur: "blur-3xl",
      opacity: "opacity-50",
      animation: "animate-pulse",
      duration: "15s"
    },
    {
      position: "absolute bottom-1/4 right-1/3 w-[400px] h-[400px]",
      color: "bg-accent/10",
      blur: "blur-3xl",
      opacity: "opacity-60",
      animation: "animate-pulse",
      duration: "20s"
    }
  ];

  return (
    <div className={cn("absolute inset-0 -z-10 overflow-hidden", className)} aria-hidden="true">
      {gradients.map((gradient, index) => (
        <div 
          key={index}
          className={cn(
            gradient.position,
            gradient.color,
            gradient.blur,
            gradient.opacity,
            gradient.animation,
            "rounded-full"
          )}
          style={{ animationDuration: gradient.duration }}
        />
      ))}
    </div>
  );
} 
// app/chat/_components/messages/TypingIndicator.tsx
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./ChatAvatar";
import { MESSAGE, ANIMATION } from "../constants";

interface TypingIndicatorProps {
  className?: string;
}

/**
 * Animated typing indicator shown when AI is generating a response
 * Features subtle pulsing dots animation and glass morphism styling
 * Uses animation constants for consistency
 */
export function TypingIndicator({ className }: TypingIndicatorProps = {}) {
  return (
    <div className={cn("flex items-start gap-4 opacity-0 animate-fade-in", className)}
         aria-label="AI is responding">
      {/* Bot avatar */}
      <ChatAvatar role="assistant" />
      
      {/* Typing indicator bubble */}
      <div className={cn(
        "rounded-2xl rounded-tl-none px-6 py-4 shadow-lg border", 
        MESSAGE.bot
      )}>
        <div className="flex items-center gap-2 h-6">
          {[0, 1, 2].map((i) => (
            <div 
              key={i}
              className={cn(
                "w-2.5 h-2.5 rounded-full bg-foreground/60 typing-dot-pulse",
                ANIMATION.duration.medium
              )}
              style={{ 
                animationDelay: `${i * 0.15}s`,
                animationFillMode: "both" 
              }}
            ></div>
          ))}
        </div>
      </div>
    </div>
  );
} 
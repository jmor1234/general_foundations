import { cn } from "@/lib/utils";
import { ChatAvatar } from "./ChatAvatar";
import { ANIMATION, MESSAGE } from "./constants";

interface MessageBubbleProps {
  message: { id: string; role: string; content: string };
  index: number;
}

/**
 * Individual message bubble with different styling for user vs AI
 * Features glass morphism design and smooth animations
 */
export function MessageBubble({ message, index }: MessageBubbleProps) {
  const isUser = message.role === "user";
  
  return (
    <div
      className={cn(
        "flex items-start gap-4 group opacity-0 message-transition",
        isUser ? "justify-end" : "justify-start"
      )}
      style={{ 
        animationDelay: ANIMATION.delay.staggered(index), 
        animationFillMode: "forwards" 
      }}
      aria-label={`${isUser ? "Your" : "AI"} message`}
    >
      {/* Avatar component with appropriate positioning */}
      <ChatAvatar 
        role={message.role} 
        className={cn(isUser && "order-last")}
      />
      
      {/* Message bubble */}
      <div className={cn(
        `rounded-2xl px-6 py-4 max-w-[80%] shadow-lg border transition-shadow`,
        isUser ? MESSAGE.user : MESSAGE.bot
      )}>
        {message.content}
      </div>
    </div>
  );
} 
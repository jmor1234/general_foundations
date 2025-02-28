// app/chat/_components/messages/MessageBubble.tsx
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./ChatAvatar";
import { ANIMATION, MESSAGE } from "../constants";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";

interface MessageBubbleProps {
  message: { id: string; role: string; content: string };
  index: number;
}

/**
 * Individual message bubble with different styling for user vs AI
 * Features glass morphism design, smooth animations, and markdown rendering
 */
export function MessageBubble({ message, index }: MessageBubbleProps) {
  const isUser = message.role === "user";
  
  return (
    <div
      className={cn(
        "flex items-start gap-3 group opacity-0 message-transition",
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
      
      {/* Message bubble with markdown rendering */}
      <div className={cn(
        `inline-block rounded-xl shadow-md border transition-shadow`,
        isUser ? 
          `px-3.5 py-1.5 max-w-[75%] ${MESSAGE.user}` : 
          `px-5 py-2.5 max-w-[80%] ${MESSAGE.bot}`
      )}>
        <div className="leading-tight">
          <MarkdownRenderer 
            content={message.content} 
            className={cn(
              "prose-p:!m-0 prose-headings:!m-0 prose-ul:!m-0 prose-ol:!m-0 !space-y-0",
              isUser && "text-primary-foreground text-sm"
            )}
          />
        </div>
      </div>
    </div>
  );
} 
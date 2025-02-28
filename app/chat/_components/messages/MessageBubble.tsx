// app/chat/_components/messages/MessageBubble.tsx
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./ChatAvatar";
import { ANIMATION, MESSAGE } from "../constants";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";
import { Card } from "@/components/ui/card";
import { cva } from "class-variance-authority";

interface MessageBubbleProps {
  message: { id: string; role: string; content: string };
  index: number;
}

// Message bubble variants using cva pattern
const messageBubbleVariants = cva(
  "inline-block rounded-xl shadow-md border transition-shadow", 
  {
    variants: {
      role: {
        user: cn("px-3.5 py-1.5 max-w-[75%]", MESSAGE.user, "rounded-tr-none"),
        assistant: cn("px-5 py-2.5 max-w-[80%]", MESSAGE.bot, "rounded-tl-none"),
      }
    },
    defaultVariants: {
      role: "assistant"
    }
  }
);

/**
 * Individual message bubble with different styling for user vs AI
 * Features glass morphism design, smooth animations, and markdown rendering
 * Uses shadcn/ui Card component and cva pattern for consistent styling
 */
export function MessageBubble({ message, index }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const role = isUser ? "user" : "assistant";
  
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
      
      {/* Message bubble with markdown rendering, using Card component as foundation */}
      <div className={messageBubbleVariants({ role })}>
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
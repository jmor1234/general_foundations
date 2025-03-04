// app/chat/_components/messages/MessageBubble.tsx
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./ChatAvatar";
import { ANIMATION, MESSAGE } from "../constants";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";
import { ReasoningDisplay } from "./ReasoningDisplay";
import { ExtendedMessage, ReasoningPart, TextPart } from "@/app/chat/types";
import { cva } from "class-variance-authority";

interface MessageBubbleProps {
  message: ExtendedMessage;
  index: number;
  isStreaming?: boolean;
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
 * Now supports displaying Claude's reasoning parts above the message
 */
export function MessageBubble({ message, index, isStreaming = false }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const role = isUser ? "user" : "assistant";
  
  // Extract reasoning parts if they exist
  const reasoningParts = !isUser && message.parts
    ? message.parts.filter(part => part.type === 'reasoning') as ReasoningPart[]
    : [];
  
  // Extract text parts if they exist
  const textParts = !isUser && message.parts
    ? message.parts.filter(part => part.type === 'text') as TextPart[]
    : [];
  
  // Use the main content or text parts content
  const displayContent = !isUser && textParts.length > 0 
    ? textParts.map(part => part.text).join('') 
    : message.content;
  
  return (
    <div className="flex flex-col gap-5">
      {/* Show reasoning components only for assistant messages */}
      {!isUser && reasoningParts.length > 0 && (
        <div className="ml-6 w-[90%] flex flex-col space-y-2">
          {reasoningParts.map((part, i) => (
            <ReasoningDisplay
              key={`reasoning-${message.id}-${i}`}
              reasoningPart={part}
              isStreaming={isStreaming}
              index={index}
            />
          ))}
        </div>
      )}
      
      {/* Regular message bubble */}
      <div
        className={cn(
          "flex items-start gap-3 group opacity-0 message-transition",
          isUser ? "justify-end" : "justify-start",
          !isUser && reasoningParts.length > 0 && "mt-1" // Add spacing when reasoning is present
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
        <div className={messageBubbleVariants({ role })}>
          <div className="leading-tight">
            <MarkdownRenderer 
              content={displayContent} 
              className={cn(
                "prose-p:!m-0 prose-headings:!m-0 prose-ul:!m-0 prose-ol:!m-0 !space-y-0",
                isUser && "text-primary-foreground text-sm"
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
} 
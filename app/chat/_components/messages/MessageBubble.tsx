// app/chat/_components/messages/MessageBubble.tsx
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./ChatAvatar";
import { ANIMATION, MESSAGE } from "../constants";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";
import { ReasoningDisplay } from "./ReasoningDisplay";
import { SourcesDisplay } from "./SourcesDisplay";
import { ExtendedMessage, ReasoningPart, TextPart } from "@/app/chat/types";
import { parseMessage, cleanSourceReferences } from "../utils/message-parser";
import { cva } from "class-variance-authority";
import { useMemo } from "react";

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
        user: cn("px-3.5 py-2 max-w-[75%]", MESSAGE.user, "rounded-tr-none"),
        assistant: cn("px-5 py-3 max-w-[85%]", MESSAGE.bot, "rounded-tl-none"),
      },
      contentType: {
        default: "",
        extended: cn("w-full max-w-[90%] px-6 py-4")
      }
    },
    defaultVariants: {
      role: "assistant",
      contentType: "default"
    }
  }
);

/**
 * Individual message bubble with different styling for user vs AI
 * Features glass morphism design, smooth animations, and markdown rendering
 * Supports displaying Claude's reasoning parts above the message
 * Now supports displaying source citations below AI messages
 */
export function MessageBubble({ message, index, isStreaming = false }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const role = isUser ? "user" : "assistant";
  
  // Extract reasoning parts if they exist
  const reasoningParts = !isUser && message.parts
    ? message.parts.filter(part => part.type === 'reasoning') as ReasoningPart[]
    : [];
  
  // Parse sources from AI messages
  const { content: parsedContent, sources } = useMemo(() => {
    if (isUser) return { content: message.content, sources: [] };
    
    // Extract text parts if they exist
    const textParts = message.parts
      ? message.parts.filter(part => part.type === 'text') as TextPart[]
      : [];
    
    // Start with either text parts content or main content
    const initialContent = textParts.length > 0 
      ? textParts.map(part => {
          // Safely ensure text is a string
          if (typeof part.text === 'string') {
            return part.text;
          }
          // Handle null or undefined
          if (part.text == null) {
            return '';
          }
          // For primitive types
          if (typeof part.text === 'number' || typeof part.text === 'boolean') {
            return String(part.text);
          }
          // For objects, prevent circular references
          if (typeof part.text === 'object') {
            return '[Complex content]';
          }
          return '';
        }).join('') 
      : message.content;
    
    // Parse sources and get cleaned content
    return parseMessage(initialContent);
  }, [isUser, message.content, message.parts]);
  
  // Clean content by removing citation references like [1]
  const displayContent = useMemo(() => {
    if (isUser) return message.content;
    return cleanSourceReferences(parsedContent);
  }, [isUser, parsedContent, message.content]);
  
  // Detect if this is extended content (like an article/essay)
  const isExtendedContent = useMemo(() => {
    if (isUser) return false;
    
    return displayContent.length > 250 && 
      (displayContent.includes('# ') || displayContent.includes('## '));
  }, [isUser, displayContent]);
  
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
          !isUser && reasoningParts.length > 0 && "mt-1", // Add spacing when reasoning is present
          isExtendedContent && "w-full justify-center" // Center extended content
        )}
        style={{ 
          animationDelay: ANIMATION.delay.staggered(index), 
          animationFillMode: "forwards" 
        }}
        aria-label={`${isUser ? "Your" : "AI"} message`}
      >
        {/* Avatar component with appropriate positioning */}
        {!isExtendedContent && (
          <ChatAvatar 
            role={message.role} 
            className={cn(isUser && "order-last")}
          />
        )}
        
        {/* Message bubble with enhanced markdown rendering */}
        <div className={messageBubbleVariants({ 
          role, 
          contentType: isExtendedContent ? "extended" : "default" 
        })}>
          {isExtendedContent && (
            <div className="flex items-center mb-3 pb-2 border-b border-border/20">
              <ChatAvatar role={message.role} className="mr-2 h-5 w-5" />
              <span className="text-sm text-muted-foreground">AI Assistant</span>
            </div>
          )}
          
          <div className={cn(
            "leading-tight",
            isExtendedContent && "leading-normal",
            "font-medium"
          )}>
            <MarkdownRenderer 
              content={displayContent} 
              variant={isUser ? 'user' : 'assistant'}
              density={isExtendedContent ? 'spacious' : 'compact'}
              className={cn(
                isUser ? "text-primary-foreground" : "text-foreground/90",
                "font-medium"
              )}
            />
          </div>
        </div>
      </div>
      
      {/* Source citations - only show for AI messages with sources */}
      {!isUser && sources.length > 0 && (
        <div className="ml-6 w-[90%] flex flex-col space-y-2 mt-3">
          <SourcesDisplay
            sources={sources}
            index={index}
          />
        </div>
      )}
    </div>
  );
} 
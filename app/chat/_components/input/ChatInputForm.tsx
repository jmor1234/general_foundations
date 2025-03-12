// app/chat/_components/input/ChatInputForm.tsx
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Send, RotateCcw } from "lucide-react";
import { FormEvent, ChangeEvent, KeyboardEvent, useRef, useEffect } from "react";
import { GLASS, ANIMATION } from "../constants";
import { cva } from "class-variance-authority";

/**
 * Props for the ChatInputForm component
 */
interface ChatInputFormProps {
  input: string;                                            // Current input value
  handleInputChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;  // Input change handler
  handleSubmit: (e: FormEvent) => void;                     // Form submit handler
  status: string;                                           // Current chat status
  resetChat?: () => void;                                   // Optional function to clear/reset the chat
}

// Send button styling based on active/inactive state
const sendButtonVariants = cva(
  "absolute right-3 top-1/2 -translate-y-1/2 rounded-full transition-all shadow-md w-12 h-12 border backdrop-blur-sm",
  {
    variants: {
      state: {
        active: "bg-gradient-to-br from-primary to-primary/90 text-primary-foreground border-primary/30 shadow-primary/30",
        inactive: "bg-gradient-to-br from-secondary/90 to-secondary/80 border-secondary/30 opacity-80"
      }
    },
    defaultVariants: {
      state: "inactive"
    }
  }
);

// Action button styling for reset/clear button
const actionButtonVariants = cva(
  "transition-all shadow-md border backdrop-blur-sm flex items-center justify-center",
  {
    variants: {
      state: {
        active: "bg-gradient-to-br from-secondary/90 to-secondary/80 text-secondary-foreground border-secondary/30 shadow-secondary/30 hover:bg-secondary/90",
        disabled: "bg-gradient-to-br from-secondary/60 to-secondary/50 border-secondary/20 opacity-60"
      }
    },
    defaultVariants: {
      state: "active"
    }
  }
);

/**
 * Custom hook to dynamically adjust textarea height based on content
 */
function useAutoResizeTextarea(content: string) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    
    // Reset height before measuring
    textarea.style.height = 'auto';
    
    // Set height based on content with min/max constraints
    const newHeight = Math.min(Math.max(textarea.scrollHeight, 80), 200);
    textarea.style.height = `${newHeight}px`;
  }, [content]);
  
  return textareaRef;
}

/**
 * Input form for sending chat messages
 * Features auto-resizing textarea and state-aware send button
 */
export function ChatInputForm({ input, handleInputChange, handleSubmit, status, resetChat }: ChatInputFormProps) {
  const isInputDisabled = status === "streaming" || status === "submitted";
  const isEmpty = !input.trim();
  const textareaRef = useAutoResizeTextarea(input);
  
  // Handle Enter key to submit (but allow Shift+Enter for new lines)
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !isInputDisabled && !isEmpty) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  };

  return (
    <Card className={cn(
      "border-t-0 border-0 p-5 sticky bottom-0 z-10 rounded-none shadow-none w-full", 
      GLASS.heavy,
      "transition-all duration-300"
    )}>
      <CardContent className="p-0 relative">
        {/* Background glow effect */}
        <div className={cn(
          "absolute inset-0 -z-10", 
          GLASS.glow, 
          "opacity-70 transition-opacity duration-500",
          input && "opacity-90"
        )}></div>
        
        <form 
          onSubmit={handleSubmit} 
          className="flex gap-3 relative"
          aria-label="Chat message form"
        >
          {/* New Chat/Clear Button */}
          {resetChat && (
            <>
              {/* Small screen icon-only button */}
              <Button
                type="button"
                size="icon"
                onClick={resetChat}
                className={cn(
                  actionButtonVariants({
                    state: isInputDisabled ? "disabled" : "active"
                  }),
                  "self-center flex-shrink-0 rounded-full w-10 h-10 sm:hidden"
                )}
                disabled={isInputDisabled}
                aria-label="New chat"
                title="Start a new chat"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              
              {/* Larger screen button with text */}
              <Button
                type="button"
                variant="secondary"
                onClick={resetChat}
                className={cn(
                  actionButtonVariants({
                    state: isInputDisabled ? "disabled" : "active"
                  }),
                  "self-center flex-shrink-0 hidden sm:flex items-center gap-2 px-4 py-2 h-10 rounded-full"
                )}
                disabled={isInputDisabled}
                aria-label="New chat"
                title="Start a new chat"
              >
                <RotateCcw className="h-4 w-4 mr-1" />
                <span>Clear/Start New Chat</span>
              </Button>
            </>
          )}
          
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={isInputDisabled ? "Wait for response..." : "Type a message... (Shift+Enter for new line)"}
            className={cn(
              "flex-1 transition-all rounded-2xl px-7 pr-16 py-6 shadow-md",
              "border-accent/20 bg-card/50 backdrop-blur-md",
              "min-h-[80px] max-h-[200px] resize-none overflow-hidden",
              "leading-relaxed",
              ANIMATION.duration.fast,
              "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary/40",
              "focus-visible:shadow-lg",
              "placeholder:text-muted-foreground/70"
            )}
            disabled={isInputDisabled}
            aria-label="Chat message input"
            aria-disabled={isInputDisabled}
            rows={1}
          />
          
          <Button 
            type="submit" 
            size="icon"
            className={sendButtonVariants({
              state: (!isEmpty && !isInputDisabled) ? "active" : "inactive"
            })}
            disabled={isInputDisabled || isEmpty}
            aria-label="Send message"
            title="Send message"
          >
            {status === "submitted" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
} 
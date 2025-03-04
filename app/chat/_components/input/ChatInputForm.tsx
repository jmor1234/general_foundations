// app/chat/_components/input/ChatInputForm.tsx
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Send } from "lucide-react";
import { FormEvent, ChangeEvent, KeyboardEvent, useRef, useEffect } from "react";
import { GLASS, ANIMATION } from "../constants";
import { cva } from "class-variance-authority";

interface ChatInputFormProps {
  input: string;
  handleInputChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  handleSubmit: (e: FormEvent) => void;
  status: string;
}

// Button variants using cva pattern
const sendButtonVariants = cva(
  "absolute right-3 top-1/2 -translate-y-1/2 rounded-full transition-all shadow-md w-12 h-12 border backdrop-blur-sm",
  {
    variants: {
      state: {
        active: "bg-gradient-to-br from-primary/90 to-primary/80 text-primary-foreground border-primary/30 shadow-primary/20",
        inactive: "bg-gradient-to-br from-secondary/90 to-secondary/80 border-secondary/30 opacity-80"
      }
    },
    defaultVariants: {
      state: "inactive"
    }
  }
);

/**
 * Chat input form with dynamic styling and states
 * Features glass morphism design, interactive send button, and multi-line input
 * Supports Shift+Enter for new lines and auto-resizing based on content
 * Uses shadcn/ui components and the cva pattern for consistent styling
 */
export function ChatInputForm({ input, handleInputChange, handleSubmit, status }: ChatInputFormProps) {
  const isInputDisabled = status === "streaming" || status === "submitted";
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isEmpty = !input.trim();
  
  // Handle key press events to allow Shift+Enter for new lines
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (but not when Shift is pressed)
    if (e.key === 'Enter' && !e.shiftKey && !isInputDisabled && !isEmpty) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  };

  // Auto-resize textarea based on content
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    
    // Reset height to auto for accurate measurement
    textarea.style.height = 'auto';
    
    // Throttle the height calculation slightly for performance
    requestAnimationFrame(() => {
      // Set new height based on scrollHeight, with min and max constraints
      const newHeight = Math.min(Math.max(textarea.scrollHeight, 80), 200);
      textarea.style.height = `${newHeight}px`;
    });
  }, [input]);
  
  return (
    <Card className={cn(
      "border-t-0 border-0 p-5 sticky bottom-0 z-10 rounded-none shadow-none w-full", 
      GLASS.heavy,
      "transition-all duration-300"
    )}>
      <CardContent className="p-0 relative">
        {/* Subtle glow effect */}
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
            aria-placeholder="Type your message here"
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
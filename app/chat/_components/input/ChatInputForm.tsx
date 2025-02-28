// app/chat/_components/input/ChatInputForm.tsx
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, Send } from "lucide-react";
import { FormEvent, ChangeEvent, KeyboardEvent, useRef, useEffect } from "react";
import { GLASS, ANIMATION } from "../constants";
import { GlassCard } from "../ui/GlassCard";

interface ChatInputFormProps {
  input: string;
  handleInputChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  handleSubmit: (e: FormEvent) => void;
  status: string;
}

/**
 * Chat input form with dynamic styling and states
 * Features glass morphism design, interactive send button, and multi-line input
 * Supports Shift+Enter for new lines and auto-resizing based on content
 */
export function ChatInputForm({ input, handleInputChange, handleSubmit, status }: ChatInputFormProps) {
  const isInputDisabled = status === "streaming" || status === "submitted";
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  // Handle key press events to allow Shift+Enter for new lines
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (but not when Shift is pressed)
    if (e.key === 'Enter' && !e.shiftKey && !isInputDisabled && input.trim()) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  };

  // Auto-resize textarea based on content
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    
    // Reset height to calculate actual content height
    textarea.style.height = 'auto';
    
    // Set new height based on scrollHeight, with min and max constraints
    const newHeight = Math.min(Math.max(textarea.scrollHeight, 60), 200);
    textarea.style.height = `${newHeight}px`;
  }, [input]);
  
  return (
    <div className={cn("border-t p-5 sticky bottom-0 z-10", GLASS.heavy)}>
      <div className="max-w-3xl mx-auto relative">
        {/* Subtle glow effect */}
        <div className={cn("absolute inset-0 -z-10", GLASS.glow)}></div>
        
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
              "flex-1 transition-all rounded-2xl px-6 pr-14 py-4 shadow-md border-accent/20 bg-card/50 backdrop-blur-md min-h-[60px] max-h-[200px] resize-none overflow-hidden",
              ANIMATION.duration.fast,
              "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary/40"
            )}
            disabled={isInputDisabled}
            aria-label="Chat message"
            aria-disabled={isInputDisabled}
            rows={1}
          />
          
          <Button 
            type="submit" 
            size="icon"
            className={cn(
              "absolute right-2 top-1/2 -translate-y-1/2 rounded-full transition-all shadow-md w-12 h-12 border backdrop-blur-sm",
              ANIMATION.duration.fast,
              input.trim() && !isInputDisabled 
                ? "bg-gradient-to-br from-primary/90 to-primary/80 text-primary-foreground border-primary/30 shadow-primary/20" 
                : "bg-gradient-to-br from-secondary/90 to-secondary/80 border-secondary/30"
            )}
            disabled={isInputDisabled || !input.trim()}
            aria-label="Send message"
          >
            {status === "submitted" ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
} 
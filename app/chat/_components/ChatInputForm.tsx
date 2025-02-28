import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Send } from "lucide-react";
import { FormEvent, ChangeEvent } from "react";
import { GLASS, ANIMATION } from "./constants";
import { GlassCard } from "./GlassCard";

interface ChatInputFormProps {
  input: string;
  handleInputChange: (e: ChangeEvent<HTMLInputElement>) => void;
  handleSubmit: (e: FormEvent) => void;
  status: string;
}

/**
 * Chat input form with dynamic styling and states
 * Features glass morphism design and interactive send button
 */
export function ChatInputForm({ input, handleInputChange, handleSubmit, status }: ChatInputFormProps) {
  const isInputDisabled = status === "streaming" || status === "submitted";
  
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
          <Input
            value={input}
            onChange={handleInputChange}
            placeholder={isInputDisabled ? "Wait for response..." : "Type a message..."}
            className={cn(
              "flex-1 transition-all rounded-full px-6 pr-14 py-6 h-auto shadow-md border-accent/20 bg-card/50 backdrop-blur-md",
              ANIMATION.duration.fast,
              "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary/40"
            )}
            disabled={isInputDisabled}
            aria-label="Chat message"
            aria-disabled={isInputDisabled}
            role="textbox"
            aria-autocomplete="list"
          />
          
          <Button 
            type="submit" 
            size="icon"
            className={cn(
              "absolute right-2 top-2 bottom-2 rounded-full transition-all shadow-md w-12 h-12 border backdrop-blur-sm",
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
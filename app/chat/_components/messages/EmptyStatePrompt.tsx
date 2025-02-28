import { Bot } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { ANIMATION, GLASS } from "../constants";

interface EmptyStatePromptProps {
  className?: string;
}

/**
 * Welcome message shown when the chat has no messages
 * Features centered layout, subtle animations, and accessibility improvements
 * Uses shadcn/ui Card component for consistency
 */
export function EmptyStatePrompt({ className }: EmptyStatePromptProps = {}) {
  return (
    <div 
      className={cn(
        "flex flex-col items-center justify-center h-[60vh] text-center space-y-5 opacity-0 animate-fade-in",
        className
      )}
      aria-label="Welcome to chat interface"
      role="status"
    >
      {/* Bot icon with subtle hover animation */}
      <div 
        className={cn(
          "p-6 rounded-full shadow-xl border border-primary/20",
          GLASS.light,
          "transform transition-transform hover:scale-105",
          ANIMATION.duration.medium
        )}
      >
        <Bot 
          className="h-12 w-12 text-primary transition-all hover:text-primary/90" 
          aria-hidden="true"
        />
      </div>
      
      <Card className={cn(
        "max-w-sm border-0 shadow-none bg-transparent",
        "py-0"
      )}>
        <CardContent className="px-6 py-2">
          <h2 className="text-2xl font-medium mb-3 tracking-tight">How can I help you today?</h2>
          <p className="text-muted-foreground text-lg">
            Send a message to start the conversation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
} 
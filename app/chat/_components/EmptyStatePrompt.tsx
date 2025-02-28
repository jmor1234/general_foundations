// app/chat/_components/EmptyStatePrompt.tsx
import { Bot } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassCard } from "./GlassCard";

interface EmptyStatePromptProps {
  className?: string;
}

/**
 * Welcome message shown when the chat has no messages
 * Features centered layout and subtle animations
 */
export function EmptyStatePrompt({ className }: EmptyStatePromptProps = {}) {
  return (
    <div 
      className={cn(
        "flex flex-col items-center justify-center h-[60vh] text-center space-y-5 opacity-0 animate-fade-in",
        className
      )}
      aria-label="Welcome to chat"
    >
      <GlassCard 
        intensity="light" 
        roundedFull
        className="p-6 shadow-xl shadow-primary/5 border border-primary/20"
      >
        <Bot className="h-12 w-12 text-primary" />
      </GlassCard>
      
      <div className="max-w-sm">
        <h2 className="text-2xl font-medium mb-3 tracking-tight">How can I help you today?</h2>
        <p className="text-muted-foreground text-lg">
          Send a message to start the conversation.
        </p>
      </div>
    </div>
  );
} 
"use client";

import { useRef, useEffect, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Loader2, Bot, User, ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Chat interface with modern glass morphism design
 * Features:
 * - Real-time message streaming with smooth transitions
 * - Auto-scrolling with manual override
 * - Minimal, clean animations
 * - Glass-like UI elements
 */
export default function ChatPage() {
  const { messages, input, handleInputChange, handleSubmit, status } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  
  // Simplified glass morphism styles
  const GLASS = {
    heavy: "backdrop-blur-xl bg-background/70 border-border/50",
    medium: "backdrop-blur-md bg-card/50 border-accent/20",
    light: "backdrop-blur-sm",
    glow: "bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-full blur-xl opacity-80",
  };
  
  // Check if should show scroll down button
  useEffect(() => {
    const checkScrollPosition = () => {
      if (!scrollAreaRef.current) return;
      
      const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
      const isScrollable = scrollHeight > clientHeight;
      const isScrolledUp = scrollHeight - scrollTop - clientHeight > 100;
      
      setShowScrollButton(isScrollable && isScrolledUp);
    };
    
    const scrollArea = scrollAreaRef.current;
    if (scrollArea) {
      scrollArea.addEventListener("scroll", checkScrollPosition);
      // Check initial position
      checkScrollPosition();
      
      return () => scrollArea.removeEventListener("scroll", checkScrollPosition);
    }
  }, [messages]);
  
  // Auto-scroll to the most recent message
  useEffect(() => {
    if (status !== "streaming") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, status]);

  const isInputDisabled = status === "streaming" || status === "submitted";
  
  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] max-w-4xl mx-auto pt-4 relative overflow-hidden">
      {/* Background decoration - minimal animated gradients */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div 
          className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary/5 rounded-full blur-3xl opacity-50 animate-pulse" 
          style={{ animationDuration: '15s' }}
        ></div>
        <div 
          className="absolute bottom-1/4 right-1/3 w-[400px] h-[400px] bg-accent/10 rounded-full blur-3xl opacity-60 animate-pulse" 
          style={{ animationDuration: '20s' }}
        ></div>
      </div>

      {/* Messages container with custom scrollbar */}
      <div 
        ref={scrollAreaRef}
        className="flex-1 overflow-y-auto px-4 pb-6 scroll-smooth relative chat-scrollable-container"
      >
        <div className="space-y-8 py-8">
          {/* Empty state with minimal animation */}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-5 opacity-0 animate-fade-in">
              <div className="rounded-full bg-primary/15 p-6 backdrop-blur-md shadow-xl shadow-primary/5 border border-primary/20">
                <Bot className="h-12 w-12 text-primary" />
              </div>
              <div className="max-w-sm">
                <h2 className="text-2xl font-medium mb-3 tracking-tight">How can I help you today?</h2>
                <p className="text-muted-foreground text-lg">
                  Send a message to start the conversation.
                </p>
              </div>
            </div>
          )}
          
          {/* Message bubbles with clean transitions */}
          {messages.map((message, index) => (
            <div
              key={message.id}
              className={cn(
                "flex items-start gap-4 group opacity-0 message-transition",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
              style={{ 
                animationDelay: `${index * 50}ms`, 
                animationFillMode: "forwards" 
              }}
            >
              {/* Avatar container */}
              <div className={cn(
                "flex items-center justify-center rounded-full w-10 h-10 shrink-0 shadow-md transition-shadow",
                message.role === "user" 
                  ? "order-last bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground border border-primary/30" 
                  : "bg-gradient-to-br from-accent/60 to-accent/40 shadow-accent/10 border border-accent/20"
              )}>
                {message.role === "user" ? <User size={18} /> : <Bot size={18} />}
              </div>
              
              {/* Message bubble */}
              <div className={cn(
                `rounded-2xl px-6 py-4 max-w-[80%] shadow-lg transition-shadow`,
                message.role === "user"
                  ? "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground rounded-tr-xl border border-primary/30"
                  : "bg-gradient-to-br from-accent/30 to-accent/10 rounded-tl-xl border border-accent/10"
              )}>
                {message.content}
              </div>
            </div>
          ))}
          
          {/* Typing indicator with simplified animation */}
          {status === "streaming" && (
            <div className="flex items-start gap-4 opacity-0 animate-fade-in">
              <div className="flex items-center justify-center rounded-full w-10 h-10 shrink-0 bg-gradient-to-br from-accent/60 to-accent/40 shadow-md border border-accent/20">
                <Bot size={18} />
              </div>
              <div className="bg-gradient-to-br from-accent/30 to-accent/10 rounded-2xl rounded-tl-xl px-6 py-4 shadow-lg border border-accent/10 backdrop-blur-sm">
                <div className="flex items-center gap-2 h-6">
                  <div className="w-2.5 h-2.5 rounded-full bg-foreground/60 animate-bounce" style={{ animationDuration: '1.3s' }}></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-foreground/60 animate-bounce" style={{ animationDuration: '1.3s', animationDelay: '0.2s' }}></div>
                  <div className="w-2.5 h-2.5 rounded-full bg-foreground/60 animate-bounce" style={{ animationDuration: '1.3s', animationDelay: '0.4s' }}></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
        
        {/* Scroll to bottom button with clean animation */}
        {showScrollButton && (
          <div className="absolute bottom-6 right-6 opacity-0 animate-fade-in">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    onClick={scrollToBottom}
                    size="icon"
                    variant="secondary"
                    className="rounded-full shadow-lg shadow-primary/10 h-12 w-12 transition-all duration-300 border border-accent/20 backdrop-blur-md bg-secondary/80"
                  >
                    <ArrowDown className="h-5 w-5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="rounded-full px-4 bg-popover/90 backdrop-blur-sm">Scroll to bottom</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}
      </div>
      
      {/* Input form with glass effect */}
      <div className="border-t backdrop-blur-xl bg-background/70 border-border/50 p-5 sticky bottom-0 z-10">
        <div className="max-w-3xl mx-auto relative">
          {/* Subtle glow effect */}
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-full blur-xl opacity-80"></div>
          
          <form onSubmit={handleSubmit} className="flex gap-3 relative">
            <Input
              value={input}
              onChange={handleInputChange}
              placeholder={isInputDisabled ? "Wait for response..." : "Type a message..."}
              className="flex-1 transition-all duration-300 rounded-full px-6 pr-14 py-6 h-auto focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary/40 shadow-md border-accent/20 bg-card/50 backdrop-blur-md"
              disabled={isInputDisabled}
              aria-label="Chat message"
            />
            
            <Button 
              type="submit" 
              size="icon"
              className={cn(
                "absolute right-2 top-2 bottom-2 rounded-full transition-all duration-300 shadow-md w-12 h-12 border backdrop-blur-sm",
                input.trim() && !isInputDisabled 
                  ? "bg-gradient-to-br from-primary/90 to-primary/80 text-primary-foreground border-primary/30 shadow-primary/20" 
                  : "bg-gradient-to-br from-secondary/90 to-secondary/80 border-secondary/30"
              )}
              disabled={isInputDisabled || !input.trim()}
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
    </div>
  );
}
"use client";

import { useRef, useEffect, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Loader2, Bot, User, ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export default function ChatPage() {
  const { messages, input, handleInputChange, handleSubmit, status } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  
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
    <div className="flex flex-col h-screen max-w-4xl mx-auto">
      {/* Messages container */}
      <div 
        ref={scrollAreaRef}
        className="flex-1 overflow-y-auto px-4 pb-6 scroll-smooth relative"
      >
        <div className="space-y-6 py-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="rounded-full bg-primary/10 p-4 backdrop-blur-sm">
                <Bot className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-medium mb-1">How can I help you today?</h2>
                <p className="text-muted-foreground">
                  Send a message to start the conversation.
                </p>
              </div>
            </div>
          )}
          
          {messages.map((message, index) => (
            <div
              key={message.id}
              style={{ animationDelay: `${index * 0.05}s` }}
              className={cn(
                "flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out group",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div className={cn(
                "flex items-center justify-center rounded-full w-8 h-8 shrink-0 transition-all",
                message.role === "user" 
                  ? "order-last bg-primary text-primary-foreground" 
                  : "bg-muted"
              )}>
                {message.role === "user" ? <User size={14} /> : <Bot size={14} />}
              </div>
              
              <div className={cn(
                "rounded-lg px-4 py-3 max-w-[80%] shadow-sm transition-all",
                message.role === "user"
                  ? "bg-primary text-primary-foreground rounded-tr-none"
                  : "bg-muted rounded-tl-none group-hover:bg-muted/90"
              )}>
                {message.content}
              </div>
            </div>
          ))}
          
          {status === "streaming" && (
            <div className="flex items-start gap-3 animate-in fade-in duration-300">
              <div className="flex items-center justify-center rounded-full w-8 h-8 shrink-0 bg-muted">
                <Bot size={14} />
              </div>
              <div className="bg-muted rounded-lg rounded-tl-none px-4 py-3 shadow-sm">
                <div className="flex items-center gap-1 h-5">
                  <div className="w-1.5 h-1.5 rounded-full bg-foreground/60 animate-bounce [animation-duration:1.1s]"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-foreground/60 animate-bounce [animation-duration:1.1s] [animation-delay:0.2s]"></div>
                  <div className="w-1.5 h-1.5 rounded-full bg-foreground/60 animate-bounce [animation-duration:1.1s] [animation-delay:0.4s]"></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
        
        {/* Scroll to bottom button */}
        {showScrollButton && (
          <div className="absolute bottom-4 right-4 animate-in fade-in zoom-in duration-200">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    onClick={scrollToBottom}
                    size="icon"
                    variant="secondary"
                    className="rounded-full shadow-md h-9 w-9"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Scroll to bottom</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}
      </div>
      
      {/* Input form */}
      <div className="border-t bg-background/60 backdrop-blur-sm p-4 animate-in fade-in slide-in-from-bottom-2 duration-500 sticky bottom-0 z-10">
        <form onSubmit={handleSubmit} className="flex gap-2 relative">
          <Input
            value={input}
            onChange={handleInputChange}
            placeholder={isInputDisabled ? "Wait for response..." : "Type a message..."}
            className="flex-1 transition-all duration-200 pr-12 focus-visible:ring-1 focus-visible:ring-primary"
            disabled={isInputDisabled}
            aria-label="Chat message"
          />
          
          <Button 
            type="submit" 
            size="icon"
            className={cn(
              "absolute right-1 top-1 bottom-1 rounded-full transition-all duration-300",
              input.trim() && !isInputDisabled 
                ? "bg-primary text-primary-foreground" 
                : "bg-secondary hover:bg-secondary/80"
            )}
            disabled={isInputDisabled || !input.trim()}
          >
            {status === "submitted" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
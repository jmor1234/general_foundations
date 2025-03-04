// app/chat/page.tsx
"use client";

import { useRef, useEffect, useState, ChangeEvent, useMemo } from "react";
import { useChat } from "@ai-sdk/react";
import {
  MessageBubble,
  TypingIndicator,
  EmptyStatePrompt,
  ChatInputForm,
  ScrollToBottomButton,
  ChatBackgroundEffects
} from "./_components";
import { Button } from "@/components/ui/button";
import { ChevronUp } from "lucide-react";

/**
 * Custom hook to manage scroll behavior in chat
 */
function useChatScroll(messagesLength: number) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  
  // Check if should show scroll button
  useEffect(() => {
    if (!scrollAreaRef.current) return;
    
    // Throttle scroll event for better performance
    let scrollTimeout: NodeJS.Timeout | null = null;
    
    const checkScrollPosition = () => {
      if (!scrollAreaRef.current) return;
      
      const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
      const isScrollable = scrollHeight > clientHeight;
      const isScrolledUp = scrollHeight - scrollTop - clientHeight > 20;
      
      setShowScrollButton(isScrollable && isScrolledUp);
    };
    
    const throttledCheckScroll = () => {
      if (scrollTimeout === null) {
        scrollTimeout = setTimeout(() => {
          checkScrollPosition();
          scrollTimeout = null;
        }, 100); // 100ms throttle
      }
    };
    
    const scrollArea = scrollAreaRef.current;
    scrollArea.addEventListener("scroll", throttledCheckScroll);
    
    // Check initial position
    checkScrollPosition();
    
    return () => {
      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollArea.removeEventListener("scroll", throttledCheckScroll);
    };
  }, []);
  
  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesLength]);
  
  // Scroll to bottom function
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  
  return { messagesEndRef, scrollAreaRef, showScrollButton, scrollToBottom };
}

/**
 * Custom hook to manage message visibility
 */
function useMessageVisibility(messages: any[]) {
  const [showPreviousMessages, setShowPreviousMessages] = useState(false);
  
  // Toggle visibility of previous messages
  const togglePreviousMessages = () => {
    setShowPreviousMessages(prev => !prev);
  };
  
  // Reset visibility when new messages arrive
  useEffect(() => {
    setShowPreviousMessages(false);
  }, [messages.length]);
  
  // Calculate visible messages
  const visibleMessages = useMemo(() => {
    if (messages.length === 0) return [];
    if (showPreviousMessages) return messages;
    
    // Find the index of the last user message
    const lastUserMessageIndex = messages
      .map((msg, i) => ({ role: msg.role, index: i }))
      .filter(msg => msg.role === 'user')
      .pop()?.index ?? 0;
    
    // Return only the last exchange
    return messages.slice(lastUserMessageIndex);
  }, [messages, showPreviousMessages]);
  
  // Check if there are previous messages
  const hasPreviousMessages = messages.length > visibleMessages.length;
  
  return { 
    visibleMessages, 
    hasPreviousMessages, 
    showPreviousMessages, 
    togglePreviousMessages 
  };
}

/**
 * Chat interface with modern glass morphism design
 * 
 * Features:
 * - Real-time message streaming with smooth transitions
 * - Top-anchored view showing only the latest exchange
 * - Previous messages hidden by default
 * - Glass-like UI elements
 * - Modular component architecture for maintainability
 * - Markdown rendering for rich text formatting
 * - Multi-line input with Shift+Enter support
 */
export default function ChatPage() {
  const { messages, input, handleSubmit, status, setInput } = useChat();
  const { 
    visibleMessages, 
    hasPreviousMessages, 
    showPreviousMessages, 
    togglePreviousMessages 
  } = useMessageVisibility(messages);
  
  const { 
    messagesEndRef, 
    scrollAreaRef, 
    showScrollButton, 
    scrollToBottom 
  } = useChatScroll(messages.length);
  
  // Custom input change handler
  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };
  
  // Prevent body scrolling
  useEffect(() => {
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, []);

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] w-full relative mt-14">
      {/* Background decoration */}
      <ChatBackgroundEffects />

      {/* Show previous messages button */}
      {hasPreviousMessages && (
        <div className="w-full flex justify-center py-2 relative z-10">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs flex items-center gap-1 rounded-full px-3 py-1 bg-muted/30 hover:bg-muted/50"
            onClick={togglePreviousMessages}
          >
            <ChevronUp className="h-3 w-3" />
            {showPreviousMessages ? "Hide previous messages" : "Show previous messages"}
          </Button>
        </div>
      )}

      {/* Messages container with custom scrollbar - now full width */}
      <div 
        ref={scrollAreaRef}
        className="flex-1 overflow-y-auto scroll-smooth relative chat-scrollable-container"
      >
        {/* Content container with max width */}
        <div className="max-w-4xl mx-auto px-4 pb-6">
          <div className="space-y-8 py-8">
            {/* Empty state with minimal animation */}
            {messages.length === 0 && <EmptyStatePrompt />}
            
            {/* Message bubbles with clean transitions */}
            {visibleMessages.map((message, index) => (
              <MessageBubble 
                key={message.id} 
                message={message} 
                index={index}
              />
            ))}
            
            {/* Typing indicator */}
            {status === "streaming" && <TypingIndicator />}
            
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>
      
      {/* Scroll to bottom button - moved outside the scroll area and positioned above input */}
      <div className="relative w-full flex justify-center my-1">
        <ScrollToBottomButton 
          onClick={scrollToBottom} 
          isVisible={showScrollButton} 
        />
      </div>
      
      {/* Input form with textarea support - contained in max width */}
      <div className="w-full">
        <div className="max-w-4xl mx-auto">
          <ChatInputForm 
            input={input}
            handleInputChange={handleInputChange}
            handleSubmit={handleSubmit}
            status={status}
          />
        </div>
      </div>
    </div>
  );
}
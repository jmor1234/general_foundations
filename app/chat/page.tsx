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
import { ExtendedMessage } from "./types";

/**
 * Custom hook to manage scroll behavior and visibility of scroll-to-bottom button
 */
function useChatScroll(messagesLength: number) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  
  // Track scroll position to show/hide scroll button
  useEffect(() => {
    if (!scrollAreaRef.current) return;
    
    let scrollTimeout: NodeJS.Timeout | null = null;
    
    const checkScrollPosition = () => {
      if (!scrollAreaRef.current) return;
      
      const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
      const isScrollable = scrollHeight > clientHeight;
      const isScrolledUp = scrollHeight - scrollTop - clientHeight > 20;
      
      setShowScrollButton(isScrollable && isScrolledUp);
    };
    
    // Throttle scroll event for better performance
    const throttledCheckScroll = () => {
      if (scrollTimeout === null) {
        scrollTimeout = setTimeout(() => {
          checkScrollPosition();
          scrollTimeout = null;
        }, 100);
      }
    };
    
    const scrollArea = scrollAreaRef.current;
    scrollArea.addEventListener("scroll", throttledCheckScroll);
    checkScrollPosition();
    
    return () => {
      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollArea.removeEventListener("scroll", throttledCheckScroll);
    };
  }, []);
  
  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesLength]);
  
  // Function to manually scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  
  return { messagesEndRef, scrollAreaRef, showScrollButton, scrollToBottom };
}

/**
 * Custom hook to manage which messages are visible to the user
 */
function useMessageVisibility(messages: ExtendedMessage[]) {
  const [showPreviousMessages, setShowPreviousMessages] = useState(false);
  
  // Toggle between showing all messages or just the latest exchange
  const togglePreviousMessages = () => {
    setShowPreviousMessages(prev => !prev);
  };
  
  // Reset to only show latest exchange when new messages arrive
  useEffect(() => {
    setShowPreviousMessages(false);
  }, [messages.length]);
  
  // Determine which messages should be visible based on current state
  const visibleMessages = useMemo(() => {
    if (messages.length === 0) return [];
    if (showPreviousMessages) return messages;
    
    // Find the last user message to show just the latest exchange
    const lastUserMessageIndex = messages
      .map((msg, i) => ({ role: msg.role, index: i }))
      .filter(msg => msg.role === 'user')
      .pop()?.index ?? 0;
    
    return messages.slice(lastUserMessageIndex);
  }, [messages, showPreviousMessages]);
  
  const hasPreviousMessages = messages.length > visibleMessages.length;
  
  return { 
    visibleMessages, 
    hasPreviousMessages, 
    showPreviousMessages, 
    togglePreviousMessages 
  };
}

/**
 * Chat interface with glass morphism design
 * Features message streaming, focused view of latest exchanges,
 * Claude's reasoning display, and smooth animations
 */
export default function ChatPage() {
  // Create a chat ID state to reset chat
  const [chatId, setChatId] = useState<string>(`chat-${Date.now()}`);
  
  const { messages, input, handleSubmit, status, setInput } = useChat({
    id: chatId
  });
  
  const typedMessages = messages as ExtendedMessage[];
  
  const { 
    visibleMessages, 
    hasPreviousMessages, 
    showPreviousMessages, 
    togglePreviousMessages 
  } = useMessageVisibility(typedMessages);
  
  const { 
    messagesEndRef, 
    scrollAreaRef, 
    showScrollButton, 
    scrollToBottom 
  } = useChatScroll(messages.length);
  
  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };
  
  // Function to clear chat and start a new one
  const resetChat = () => {
    // Generate a new unique chat ID to reset the conversation
    setChatId(`chat-${Date.now()}`);
    // Clear the input field
    setInput('');
  };
  
  // Prevent scrolling on the main body when chat is active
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

      {/* Toggle button for previous messages */}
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

      {/* Scrollable messages container */}
      <div 
        ref={scrollAreaRef}
        className="flex-1 overflow-y-auto scroll-smooth relative chat-scrollable-container"
      >
        <div className="max-w-4xl mx-auto px-4 pb-6">
          <div className="space-y-8 py-8">
            {messages.length === 0 && <EmptyStatePrompt />}
            
            {visibleMessages.map((message, index) => (
              <MessageBubble 
                key={message.id} 
                message={message} 
                index={index}
                isStreaming={
                  status === "streaming" && 
                  index === visibleMessages.length - 1 && 
                  message.role === "assistant"
                }
              />
            ))}
            
            {status === "streaming" && <TypingIndicator />}
            
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>
      
      {/* Scroll to bottom button */}
      <div className="relative w-full flex justify-center my-1">
        <ScrollToBottomButton 
          onClick={scrollToBottom} 
          isVisible={showScrollButton} 
        />
      </div>
      
      {/* Message input form */}
      <div className="w-full">
        <div className="max-w-4xl mx-auto">
          <ChatInputForm 
            input={input}
            handleInputChange={handleInputChange}
            handleSubmit={handleSubmit}
            status={status}
            resetChat={resetChat}
          />
        </div>
      </div>
    </div>
  );
}
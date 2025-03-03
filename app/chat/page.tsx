// app/chat/page.tsx
"use client";

import { useRef, useEffect, useState, ChangeEvent } from "react";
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
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showPreviousMessages, setShowPreviousMessages] = useState(false);
  
  // Custom input change handler for textarea
  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };
  
  // Toggle visibility of previous messages
  const togglePreviousMessages = () => {
    setShowPreviousMessages(!showPreviousMessages);
    // If hiding messages, scroll back to latest
    if (showPreviousMessages && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };
  
  // Determine which messages to show
  const getVisibleMessages = () => {
    if (messages.length === 0) return [];
    if (showPreviousMessages) return messages;
    
    // Find the index of the last user message
    let lastUserMessageIndex = messages.length - 1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserMessageIndex = i;
        break;
      }
    }
    
    // Return only the last exchange (user message and subsequent AI responses)
    return messages.slice(lastUserMessageIndex);
  };
  
  // Check if should show scroll down button
  useEffect(() => {
    const checkScrollPosition = () => {
      if (!scrollAreaRef.current) return;
      
      const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
      const isScrollable = scrollHeight > clientHeight;
      const isScrolledUp = scrollHeight - scrollTop - clientHeight > 20;
      
      setShowScrollButton(isScrollable && isScrolledUp);
    };
    
    const scrollArea = scrollAreaRef.current;
    if (scrollArea) {
      scrollArea.addEventListener("scroll", checkScrollPosition);
      // Check initial position
      checkScrollPosition();
      
      return () => scrollArea.removeEventListener("scroll", checkScrollPosition);
    }
  }, []);
  
  // Reset to only show latest message when a new message is sent
  useEffect(() => {
    // Hide previous messages when new exchange starts
    setShowPreviousMessages(false);
    
    // Scroll to the latest message
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length]);

  // Scroll to bottom function - called only when button is clicked
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  
  // Prevent body scrolling when chat component is mounted
  useEffect(() => {
    // Save the original overflow style
    const originalStyle = window.getComputedStyle(document.body).overflow;
    // Prevent scrolling on the body
    document.body.style.overflow = 'hidden';
    
    // Restore original style when component unmounts
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, []);

  // Get only the messages that should be visible
  const visibleMessages = getVisibleMessages();
  // Check if there are previous messages to show
  const hasPreviousMessages = messages.length > visibleMessages.length;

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
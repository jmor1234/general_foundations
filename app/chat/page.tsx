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

/**
 * Chat interface with modern glass morphism design
 * 
 * Features:
 * - Real-time message streaming with smooth transitions
 * - No auto-scrolling, with manual scroll button control
 * - Minimal, clean animations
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
  const [previousMessagesLength, setPreviousMessagesLength] = useState(0);
  
  // Custom input change handler for textarea
  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };
  
  // Check if should show scroll down button - now also checks for new messages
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
  
  // Check for new messages and show scroll button if needed
  useEffect(() => {
    if (messages.length > previousMessagesLength) {
      const scrollArea = scrollAreaRef.current;
      if (scrollArea) {
        const { scrollTop, scrollHeight, clientHeight } = scrollArea;
        const isScrolledUp = scrollHeight - scrollTop - clientHeight > 20;
        
        if (isScrolledUp) {
          setShowScrollButton(true);
        }
      }
      setPreviousMessagesLength(messages.length);
    }
  }, [messages, previousMessagesLength]);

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

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] w-full relative mt-14">
      {/* Background decoration */}
      <ChatBackgroundEffects />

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
            {messages.map((message, index) => (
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
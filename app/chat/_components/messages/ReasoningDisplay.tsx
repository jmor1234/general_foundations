import { useState, useEffect, useMemo, useRef } from "react";
import { ReasoningPart, ReasoningDetail } from "@/app/chat/types";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS, ANIMATION } from "../constants";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface ReasoningDisplayProps {
  reasoningPart: ReasoningPart;
  isStreaming: boolean;
  index: number;
}

/**
 * Displays Claude&apos;s reasoning process
 * Automatically expands while streaming and collapses when done
 * Respects user interaction to keep it open if manually toggled
 * Features refined glass morphism styling with shadcn/ui components
 */
export function ReasoningDisplay({ reasoningPart, isStreaming, index }: ReasoningDisplayProps) {
  // Start expanded while streaming, auto-collapse when done
  const [isOpen, setIsOpen] = useState(isStreaming);
  // Track if the user has manually interacted with the toggle
  const userInteractedRef = useRef(false);
  
  // Handle toggle button click
  const handleToggle = () => {
    userInteractedRef.current = true; // Mark that user has interacted
    setIsOpen(!isOpen);
  };
  
  // Auto-collapse when streaming ends, but only if user hasn't manually toggled
  useEffect(() => {
    // When streaming starts, always expand
    if (isStreaming) {
      setIsOpen(true);
      // Reset the user interaction flag when streaming starts
      userInteractedRef.current = false;
    }
    // When streaming ends, auto-collapse ONLY if user hasn't interacted with it
    else if (!userInteractedRef.current) {
      const timer = setTimeout(() => setIsOpen(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [isStreaming]);
  
  // Filter only text details (not redacted)
  const textDetails = useMemo(() => {
    return reasoningPart.details.filter(
      (detail: ReasoningDetail) => detail.type === 'text' && detail.text
    );
  }, [reasoningPart.details]);
  
  // Join all text details into a single string for rendering
  const reasoningText = useMemo(() => {
    try {
      // Safely convert each detail to string
      return textDetails.map((detail: ReasoningDetail) => {
        // Ensure text is a string
        if (typeof detail.text === 'string') {
          return detail.text;
        }
        // If it's already null or undefined
        if (detail.text == null) {
          return '';
        }
        // Try to safely convert non-string values
        try {
          // For primitive types like numbers
          if (typeof detail.text === 'number' || typeof detail.text === 'boolean') {
            return String(detail.text);
          }
          // For objects, avoid JSON.stringify which can cause circular reference errors
          if (typeof detail.text === 'object') {
            return '[Complex content]';
          }
          // Fallback
          return '';
        } catch (e) {
          console.error('Error converting reasoning detail to string:', e);
          return '';
        }
      }).join('\n\n');
    } catch (error) {
      console.error('Error processing reasoning details:', error);
      return '';
    }
  }, [textDetails]);
  
  return (
    <div className="relative w-full">
      {/* Subtle glow effect that appears on hover when collapsed */}
      {!isOpen && (
        <div className="absolute inset-0 -z-10 opacity-0 group-hover:opacity-40 transition-opacity duration-500 bg-gradient-to-r from-primary/5 via-secondary/10 to-primary/5 blur-xl rounded-xl" />
      )}
      
      <Card
        role="region"
        aria-label="Claude&apos;s reasoning process"
        className={cn(
          "reasoning-container opacity-0 w-full",
          "border border-primary/10",
          // Enhanced glass morphism with subtle gradient
          "bg-gradient-to-b from-secondary/10 to-background/30",
          "shadow-sm hover:shadow-md transition-all duration-300",
          GLASS.light,
          "rounded-xl",
          // Special styling when collapsed
          !isOpen && "hover:bg-secondary/15 group cursor-pointer"
        )}
        style={{ 
          animationDelay: ANIMATION.delay.staggered(index),
          animationFillMode: "forwards"
        }}
      >
        {/* Visual dots indicator in collapsed state */}
        {!isOpen && reasoningText.length > 0 && (
          <div className="absolute right-12 bottom-1/2 transform translate-y-1/2 hidden sm:flex space-x-1 opacity-40 group-hover:opacity-60 transition-opacity">
            {[...Array(Math.min(3, Math.ceil(reasoningText.length / 200)))].map((_, i) => (
              <div 
                key={i} 
                className={cn(
                  "w-1 h-1 rounded-full bg-primary/60",
                  i === 0 && "animate-pulse-slow"
                )}
              />
            ))}
          </div>
        )}
        
        <Collapsible open={isOpen} onOpenChange={handleToggle}>
          <CardHeader 
            className={cn(
              "flex flex-row items-center justify-between py-2 px-4",
              // Special padding and transition when collapsed
              !isOpen && "pb-2.5 pt-2.5 transition-padding duration-200"
            )}
            onClick={!isOpen ? handleToggle : undefined}
          >
            <div className="flex items-center gap-3">
              <Badge 
                variant="secondary" 
                className={cn(
                  "text-xs font-normal flex items-center gap-1.5 py-1 px-2.5",
                  "bg-secondary/20 hover:bg-secondary/30 border-primary/10",
                  "text-primary/90 hover:text-primary transition-colors",
                  GLASS.light,
                  "shadow-sm"
                )}
              >
                {isStreaming ? (
                  <Sparkles 
                    size={12} 
                    className="animate-pulse text-primary" 
                    strokeWidth={2.5}
                  />
                ) : (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary/30 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary/80"></span>
                  </span>
                )}
                Claude&apos;s thinking
              </Badge>
              
              {/* Content preview when collapsed */}
              {!isOpen && reasoningText.length > 0 && (
                <div className="hidden sm:flex items-center text-xs text-muted-foreground/70 transition-opacity group-hover:text-muted-foreground overflow-hidden">
                  <span className="line-clamp-1 max-w-[240px] transition-all duration-300 opacity-70 group-hover:opacity-90">
                    {reasoningText.split('\n')[0].substring(0, 60)}
                    {reasoningText.split('\n')[0].length > 60 ? "..." : ""}
                  </span>
                  {reasoningText.length > 150 && (
                    <span className="text-xs text-primary/50 ml-2 font-medium">
                      {Math.ceil(reasoningText.length / 150)}+ steps
                    </span>
                  )}
                </div>
              )}
            </div>
            
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-7 w-7 p-0 rounded-full",
                  "bg-secondary/10 hover:bg-secondary/20",
                  "border border-primary/10",
                  "transition-all duration-200",
                  "focus-visible:ring-1 focus-visible:ring-primary/30",
                  // Enhanced hover effect when collapsed
                  !isOpen && "group-hover:bg-secondary/30 group-hover:border-primary/20"
                )}
                aria-label={isOpen ? "Hide reasoning" : "Show reasoning"}
                aria-expanded={isOpen}
              >
                {isOpen ? 
                  <ChevronUp size={14} className="text-primary/70" /> : 
                  <ChevronDown size={14} className="text-primary/70 group-hover:text-primary" />
                }
              </Button>
            </CollapsibleTrigger>
          </CardHeader>
          
          <CollapsibleContent 
            id="reasoning-content"
            className={cn(
              "overflow-hidden",
              "transition-all duration-300 ease-in-out",
              "rounded-b-xl"
            )}
          >
            <CardContent className="p-4 pt-1 text-sm text-muted-foreground">
              {isStreaming && reasoningText.length === 0 ? (
                <div className="py-2 italic text-muted-foreground/70">Thinking...</div>
              ) : (
                <MarkdownRenderer 
                  content={reasoningText} 
                  variant="default"
                  density="compact"
                  className="text-muted-foreground/90 max-w-none"
                />
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
} 
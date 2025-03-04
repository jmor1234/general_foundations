import { Button } from "@/components/ui/button";
import { ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { GLASS, ANIMATION } from "../constants";
import { cn } from "@/lib/utils";
import React from "react";

/**
 * Props for the ScrollToBottomButton component
 */
interface ScrollToBottomButtonProps {
  onClick: () => void;   // Function to call when button is clicked
  isVisible: boolean;    // Whether the button should be visible
}

// Common button styling to avoid repetition
const BASE_BUTTON_CLASSES = cn(
  "rounded-full shadow-lg h-10 w-10 transition-all border backdrop-blur-sm",
  GLASS.light,
  "hover:bg-accent/20 hover:border-accent/30 active:scale-95"
);

/**
 * Button that appears when user has scrolled up in the chat
 * Provides a quick way to jump to the latest messages
 */
export const ScrollToBottomButton = React.memo(function ScrollToBottomButton({ 
  onClick, 
  isVisible 
}: ScrollToBottomButtonProps) {
  // Only render when visible to improve performance
  if (!isVisible) return null;
  
  return (
    <div 
      className={cn(
        "absolute top-0 transform -translate-y-1/2 transition-all z-20",
        ANIMATION.duration.medium
      )}
    >
      <TooltipProvider>
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <Button
              onClick={onClick}
              size="icon"
              variant="secondary"
              className={BASE_BUTTON_CLASSES}
              aria-label="Scroll to bottom of conversation"
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent 
            side="bottom"
            className="rounded-full px-4 bg-popover/90 backdrop-blur-sm"
          >
            Scroll to bottom
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
});

ScrollToBottomButton.displayName = "ScrollToBottomButton"; 
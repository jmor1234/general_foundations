import { Button } from "@/components/ui/button";
import { ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { GLASS, ANIMATION } from "../constants";
import { cn } from "@/lib/utils";
import React from "react";

interface ScrollToBottomButtonProps {
  onClick: () => void;
  isVisible: boolean;
}

// Define base classes to avoid repetition
const BASE_BUTTON_CLASSES = cn(
  "rounded-full shadow-lg h-10 w-10 transition-all border backdrop-blur-sm",
  GLASS.light,
  "hover:bg-accent/10 active:scale-95"
);

/**
 * Button that appears when there are unread messages below the visible area
 * Features smooth animation, improved accessibility, and tooltip
 * Positioned between messages container and input area
 */
export const ScrollToBottomButton = React.memo(function ScrollToBottomButton({ 
  onClick, 
  isVisible 
}: ScrollToBottomButtonProps) {
  // No need to render the button at all if it's not visible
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
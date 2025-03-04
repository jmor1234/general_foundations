import { Button } from "@/components/ui/button";
import { ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { GLASS, ANIMATION } from "../constants";
import { cn } from "@/lib/utils";
import { cva } from "class-variance-authority";
import React from "react";

interface ScrollToBottomButtonProps {
  onClick: () => void;
  isVisible: boolean;
}

// Button variants using cva
const scrollButtonVariants = cva(
  "rounded-full shadow-lg h-10 w-10 transition-all border backdrop-blur-sm", 
  {
    variants: {
      state: {
        visible: "opacity-100 translate-y-0",
        hidden: "opacity-0 translate-y-10 pointer-events-none"
      }
    },
    defaultVariants: {
      state: "hidden"
    }
  }
);

/**
 * Button that appears when there are unread messages below the visible area
 * Features smooth animation, improved accessibility, and tooltip
 * Uses cva pattern for state management
 * Positioned between messages container and input area
 * Memoized to prevent unnecessary re-renders
 */
export const ScrollToBottomButton = React.memo(function ScrollToBottomButton({ 
  onClick, 
  isVisible 
}: ScrollToBottomButtonProps) {
  return (
    <div 
      className={cn(
        "absolute top-0 transform -translate-y-1/2 transition-all duration-300 z-20",
        ANIMATION.duration.medium
      )}
      aria-hidden={!isVisible}
    >
      <TooltipProvider>
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <Button
              onClick={onClick}
              size="icon"
              variant="secondary"
              className={cn(
                scrollButtonVariants({
                  state: isVisible ? "visible" : "hidden"
                }),
                GLASS.light,
                "hover:bg-accent/10 active:scale-95"
              )}
              aria-label="Scroll to bottom of conversation"
              tabIndex={isVisible ? 0 : -1}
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
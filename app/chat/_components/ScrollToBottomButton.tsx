// app/chat/_components/ScrollToBottomButton.tsx
import { Button } from "@/components/ui/button";
import { ArrowDown } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { GLASS } from "./constants";
import { cn } from "@/lib/utils";

interface ScrollToBottomButtonProps {
  onClick: () => void;
  isVisible: boolean;
}

/**
 * Floating button that appears when user scrolls up
 * Features smooth animation and tooltip
 */
export function ScrollToBottomButton({ onClick, isVisible }: ScrollToBottomButtonProps) {
  if (!isVisible) return null;
  
  return (
    <div className="absolute bottom-6 right-6 opacity-0 animate-fade-in">
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={onClick}
              size="icon"
              variant="secondary"
              className={cn(
                "rounded-full shadow-lg h-12 w-12 transition-all duration-300 border",
                GLASS.light
              )}
              aria-label="Scroll to bottom"
            >
              <ArrowDown className="h-5 w-5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="rounded-full px-4 bg-popover/90 backdrop-blur-sm">
            Scroll to bottom
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
} 
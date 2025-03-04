import { useState } from "react";
import { cn } from "@/lib/utils";
import { Source } from "../utils/message-parser";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp, Link } from "lucide-react";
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

interface SourcesDisplayProps {
  sources: Source[];
  index: number;
}

/**
 * Displays source citations used by the AI in a collapsible panel
 * Styled with glass morphism to match the overall chat UI design
 */
export function SourcesDisplay({ sources, index }: SourcesDisplayProps) {
  // Start collapsed by default
  const [isOpen, setIsOpen] = useState(false);
  
  // Handle toggle button click
  const handleToggle = () => {
    setIsOpen(!isOpen);
  };
  
  // Ensure URLs have proper protocols
  const ensureExternalUrl = (url: string): string => {
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return `https://${url}`;
    }
    return url;
  };
  
  return (
    <div className="relative w-full">
      {/* Subtle glow effect that appears on hover when collapsed */}
      {!isOpen && (
        <div className="absolute inset-0 -z-10 opacity-0 group-hover:opacity-40 transition-opacity duration-500 bg-gradient-to-r from-primary/5 via-secondary/10 to-primary/5 blur-xl rounded-xl" />
      )}
      
      <Card
        role="region"
        aria-label="Source citations"
        className={cn(
          "sources-container opacity-0 w-full",
          "border border-primary/10",
          // Glass morphism with subtle gradient
          "bg-gradient-to-b from-background/40 to-background/20",
          "shadow-sm hover:shadow-md transition-all duration-300",
          GLASS.light,
          "rounded-xl",
          // Special styling when collapsed
          !isOpen && "hover:bg-primary/5 group cursor-pointer"
        )}
        style={{ 
          animationDelay: ANIMATION.delay.staggered(index),
          animationFillMode: "forwards"
        }}
      >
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
                variant="outline" 
                className={cn(
                  "text-xs font-normal flex items-center gap-1.5 py-1 px-2.5",
                  "bg-background/40 hover:bg-background/60 border-primary/10",
                  "text-primary/90 hover:text-primary transition-colors",
                  GLASS.light,
                  "shadow-sm"
                )}
              >
                <Link 
                  size={12} 
                  className="text-primary" 
                  strokeWidth={2.5}
                />
                Sources ({sources.length})
              </Badge>
              
              {/* Brief preview when collapsed */}
              {!isOpen && (
                <div className="hidden sm:flex items-center text-xs text-muted-foreground/70 transition-opacity group-hover:text-muted-foreground overflow-hidden">
                  <span className="line-clamp-1 max-w-[240px] transition-all duration-300 opacity-70 group-hover:opacity-90">
                    {sources.length === 1 
                      ? "1 citation" 
                      : `${sources.length} citations`}
                  </span>
                </div>
              )}
            </div>
            
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-7 w-7 p-0 rounded-full",
                  "bg-primary/5 hover:bg-primary/10",
                  "border border-primary/10",
                  "transition-all duration-200",
                  "focus-visible:ring-1 focus-visible:ring-primary/30",
                  // Enhanced hover effect when collapsed
                  !isOpen && "group-hover:bg-primary/15 group-hover:border-primary/20"
                )}
                aria-label={isOpen ? "Hide sources" : "Show sources"}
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
            id="sources-content"
            className={cn(
              "overflow-hidden",
              "transition-all duration-300 ease-in-out",
              "rounded-b-xl"
            )}
          >
            <CardContent className="p-4 pt-1 text-sm text-muted-foreground">
              <ul className="space-y-2.5">
                {sources.map((source) => (
                  <li key={source.number} className="flex items-start gap-2">
                    <span className="font-mono text-xs bg-muted/50 px-1.5 py-0.5 rounded mt-0.5">
                      {source.number}
                    </span>
                    <a 
                      href={ensureExternalUrl(source.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 underline underline-offset-2 transition-colors"
                    >
                      {source.title || source.url}
                    </a>
                  </li>
                ))}
              </ul>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
} 
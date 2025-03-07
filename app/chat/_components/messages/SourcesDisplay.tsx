import { useState, useMemo } from "react";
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

// Domain group type for TypeScript type checking
interface DomainGroups {
  [domain: string]: Source[];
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
  
  // Group sources by domain for better organization (optional enhancement)
  const domainGroups = useMemo<DomainGroups>(() => {
    const groups: DomainGroups = {};
    sources.forEach(source => {
      try {
        const url = new URL(ensureExternalUrl(source.url));
        const domain = url.hostname.replace('www.', '');
        
        if (!groups[domain]) {
          groups[domain] = [];
        }
        
        groups[domain].push(source);
      } catch (e) {
        if (!groups['Other']) {
          groups['Other'] = [];
        }
        groups['Other'].push(source);
      }
    });
    return groups;
  }, [sources]);
  
  const hasDomainGroups = Object.keys(domainGroups).length > 1;
  
  return (
    <div className="relative w-full group">
      {/* Enhanced hover effect */}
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
              !isOpen && "pb-2.5 pt-2.5 transition-padding duration-200",
              // Add border when open
              isOpen && "border-b border-border/10"
            )}
            onClick={!isOpen ? handleToggle : undefined}
          >
            <div className="flex flex-col gap-1.5 overflow-hidden">
              <Badge 
                variant="outline" 
                className={cn(
                  "text-xs font-normal flex items-center gap-1.5 py-1 px-2.5",
                  "bg-background/40 hover:bg-background/60 border-primary/10",
                  "text-primary/90 hover:text-primary transition-colors self-start",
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
              
              {/* Enhanced preview with first source */}
              {!isOpen && sources.length > 0 && (
                <div className="ml-2 text-xs text-muted-foreground truncate max-w-[85%] flex items-center gap-1.5">
                  <span className="font-mono bg-muted/30 px-1 py-0.5 rounded">1</span>
                  <span className="truncate">{sources[0]?.title || sources[0]?.url}</span>
                  {sources.length > 1 && 
                    <span className="text-xs opacity-60">+{sources.length - 1} more</span>
                  }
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
            <CardContent className="p-4 pt-2 text-sm text-muted-foreground">
              {hasDomainGroups ? (
                // Grouped by domain display
                <div className="space-y-4">
                  {Object.entries(domainGroups).map(([domain, domainSources]) => (
                    <div key={domain} className="space-y-2">
                      <div className="text-xs uppercase tracking-wide font-medium opacity-70 pl-1">
                        {domain}
                      </div>
                      <ul className="space-y-2">
                        {domainSources.map((source: Source) => (
                          <SourceItem 
                            key={source.number}
                            source={source}
                            ensureExternalUrl={ensureExternalUrl}
                          />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                // Standard list display
                <ul className="space-y-2.5">
                  {sources.map((source) => (
                    <SourceItem 
                      key={source.number}
                      source={source}
                      ensureExternalUrl={ensureExternalUrl}
                    />
                  ))}
                </ul>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}

// Extract source item into its own component for better organization
interface SourceItemProps {
  source: Source;
  ensureExternalUrl: (url: string) => string;
}

function SourceItem({ source, ensureExternalUrl }: SourceItemProps) {
  return (
    <li 
      className="group flex items-start gap-2 hover:bg-muted/20 p-1.5 -mx-1.5 rounded-md transition-colors"
      style={{
        animation: 'fadeIn 300ms both',
        animationDelay: `${source.number * 50}ms`,
      }}
    >
      <span className="font-mono text-xs bg-muted/50 px-1.5 py-0.5 rounded mt-0.5 text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary transition-colors">
        {source.number}
      </span>
      <div className="flex flex-col overflow-hidden">
        <a 
          href={ensureExternalUrl(source.url)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:text-primary/80 hover:underline underline-offset-2 transition-colors truncate"
          title={source.title || source.url}
        >
          {source.title || source.url}
        </a>
        {source.title && (
          <span className="text-xs text-muted-foreground truncate mt-0.5 max-w-md opacity-75">
            {source.url}
          </span>
        )}
      </div>
    </li>
  );
} 
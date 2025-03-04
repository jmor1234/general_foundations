// app/chat/_components/ui/MarkdownRenderer.tsx
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { cn } from "@/lib/utils";
import { GLASS, MARKDOWN, ANIMATION } from "../constants";
import { Copy } from 'lucide-react';
import { useState, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import type { Components } from 'react-markdown';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

// Markdown plugins only need to be initialized once
const remarkPlugins = [remarkGfm];
const rehypePlugins = [rehypeRaw, rehypeSanitize, rehypeHighlight];

/**
 * Renders markdown content with syntax highlighting and GitHub-flavored markdown
 * Features custom styling that maintains glass morphism design
 * Enhanced with copy functionality and improved code block styling
 */
export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  
  // Handle copy to clipboard - memoized to prevent recreation on each render
  const copyToClipboard = useCallback((text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }, []);

  // Use component tracking outside of render function to maintain consistency
  let codeBlockIndex = 0;

  // Memoize the components object to prevent recreation on every render
  const markdownComponents = useMemo<Components>(() => {
    // Reset codeBlockIndex at the start of each render cycle
    codeBlockIndex = 0;
    
    return {
      // Custom paragraph styling with no margin
      p: ({ children }) => {
        return <p className="my-1.5">{children}</p>;
      },
      
      // Override default components for custom styling
      code: ({ className, children, node, ...props }: any) => {
        const match = /language-(\w+)/.exec(className || '');
        const childrenAsString = String(children).replace(/\n$/, '');
        // Check if this is a code block (not inline)
        const isCodeBlock = node?.tagName === 'code' && 
                           node?.position?.start.line !== node?.position?.end.line;
        
        if (isCodeBlock && match) {
          const currentIndex = codeBlockIndex++;
          return (
            <div className={cn(
              "not-prose relative my-4", 
              GLASS.medium,
              "transition-all",
              ANIMATION.duration.fast,
              "hover:shadow-md"
            )}>
              <div className="flex justify-between items-center absolute top-2 right-2 left-2">
                <div className="text-xs text-muted-foreground font-mono px-2 py-1 rounded bg-muted/50">
                  {match[1]}
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                  onClick={() => copyToClipboard(childrenAsString, currentIndex)}
                  aria-label={`Copy code ${match[1]}`}
                >
                  <Copy size={14} className={copiedIndex === currentIndex ? "text-primary" : ""} />
                </Button>
              </div>
              <pre className="overflow-x-auto p-4 pt-10 rounded-lg text-sm scrollbar-thin">
                <code className={cn(className)} {...props}>
                  {children}
                </code>
              </pre>
            </div>
          );
        }
        return (
          <code className={cn(MARKDOWN.inlineCode, className)} {...props}>
            {children}
          </code>
        );
      },
      
      // Custom blockquote styling
      blockquote: ({ children }) => {
        return (
          <blockquote className={cn(
            "not-prose", 
            MARKDOWN.blockquote, 
            GLASS.light,
            "transition-all",
            ANIMATION.duration.fast,
            "hover:border-l-accent"
          )}>
            {children}
          </blockquote>
        );
      },
      
      // Custom link styling
      a: (props) => {
        return (
          <a 
            className={cn(
              MARKDOWN.link,
              "transition-all",
              ANIMATION.duration.fast
            )}
            target="_blank"
            rel="noopener noreferrer"
            {...props} 
          />
        );
      },
      
      // Ensure tables get proper styling
      table: ({ children }) => {
        return (
          <div className="overflow-x-auto my-4 rounded-lg shadow-sm">
            <table className="border-collapse w-full">
              {children}
            </table>
          </div>
        );
      },
      
      // Custom styling for table headers
      th: ({ children }) => {
        return (
          <th className={cn(
            "bg-muted/50 px-4 py-2 text-left font-medium",
            "first:rounded-tl-lg last:rounded-tr-lg"
          )}>
            {children}
          </th>
        );
      },
      
      // Custom styling for table cells
      td: ({ children }) => {
        return (
          <td className="border border-border/50 px-4 py-2">
            {children}
          </td>
        );
      }
    };
  }, [copiedIndex, copyToClipboard]);

  return (
    <div className={cn("prose prose-sm dark:prose-invert max-w-none break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className)}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
} 
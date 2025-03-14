// app/chat/_components/ui/MarkdownRenderer.tsx
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeSlug from 'rehype-slug';
import { cn } from "@/lib/utils";
import { GLASS, ANIMATION } from "../constants";
import { Copy, Check } from 'lucide-react';
import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { Components } from 'react-markdown';
import type { PluggableList } from 'unified';
import Image from 'next/image';

interface MarkdownRendererProps {
  content: string;
  variant?: 'default' | 'user' | 'assistant';
  density?: 'compact' | 'normal' | 'spacious';
  className?: string;
}

// Initialize markdown plugins once to prevent recreation
const remarkPlugins: PluggableList = [remarkGfm];
const rehypePlugins: PluggableList = [
  rehypeRaw, 
  rehypeSanitize, 
  [rehypeHighlight, { ignoreMissing: true }],
  rehypeSlug
];

/**
 * Renders code blocks with syntax highlighting and copy functionality
 * Enhanced with shadcn/ui components for better visual consistency
 */
function CodeBlock({ 
  className, 
  children, 
  language, 
  codeBlockIndex, 
  onCopy, 
  isCopied,
  variant
}: { 
  className?: string; 
  children: React.ReactNode; 
  language: string;
  codeBlockIndex: number;
  onCopy: (text: string, index: number) => void;
  isCopied: boolean;
  variant: 'default' | 'user' | 'assistant';
}) {
  // Safely convert children to string, handling objects and React elements
  const safelyStringifyChildren = (children: React.ReactNode): string => {
    try {
      // If it's already a string, just return it
      if (typeof children === 'string') return children.replace(/\n$/, '');
      
      // If it's a number or boolean, convert to string
      if (typeof children === 'number' || typeof children === 'boolean') 
        return String(children);
      
      // If it's an array, try to join elements as strings
      if (Array.isArray(children)) {
        return children
          .map(child => safelyStringifyChildren(child))
          .join('');
      }
      
      // For objects (including DOM elements or React elements), 
      // return a representation that won't cause errors
      if (children && typeof children === 'object') {
        // Check for React element-like objects with props and children
        // Use type predicates to narrow down the type
        const hasProps = (obj: object): obj is { props: unknown } => 
          'props' in obj;
        
        const hasChildrenProp = (obj: { props: unknown }): obj is { props: { children: React.ReactNode } } => 
          obj.props !== null && 
          typeof obj.props === 'object' && 
          'children' in (obj.props as object);
        
        if (hasProps(children) && hasChildrenProp(children)) {
          return safelyStringifyChildren(children.props.children);
        }
        
        // Check for toString method that gives meaningful output
        // Define a type for objects with toString method
        type WithToString = {
          toString(): string;
        };
        
        // Check if object has toString method
        const hasToString = (obj: object): obj is WithToString => 
          'toString' in obj && typeof (obj as WithToString).toString === 'function';
        
        if (hasToString(children)) {
          const stringValue = children.toString();
          // Only use toString if it doesn't return the default object representation
          if (stringValue !== '[object Object]') return stringValue;
        }
        
        // For security and to avoid circular references, don't try to JSON.stringify
        return '[Code content unavailable]';
      }
      
      // Fallback for null, undefined or other types
      return '';
    } catch (error) {
      console.error('Error stringifying code block content:', error);
      return '[Error processing code content]';
    }
  };

  const childrenAsString = safelyStringifyChildren(children);
  const isUserMessage = variant === 'user';
  
  return (
    <Card className={cn(
      "not-prose relative my-4",
      isUserMessage ? "bg-primary/30 border-primary/30" : "bg-card/50 border-accent/20",
      "transition-all shadow-sm",
      ANIMATION.duration.fast,
      "hover:shadow-md"
    )}>
      <div className="flex justify-between items-center py-2 px-3 border-b border-border/20">
        <Badge variant={isUserMessage ? "default" : "outline"} className="text-xs font-mono">
          {language}
        </Badge>
        <Button 
          variant="ghost" 
          size="icon" 
          className={cn(
            "h-6 w-6", 
            isUserMessage 
              ? "text-primary-foreground hover:text-primary-foreground/80" 
              : "text-muted-foreground hover:text-foreground"
          )}
          onClick={() => onCopy(childrenAsString, codeBlockIndex)}
          aria-label={`Copy code ${language}`}
        >
          {isCopied ? <Check size={14} /> : <Copy size={14} />}
        </Button>
      </div>
      <pre className={cn(
        "overflow-x-auto p-3 text-sm scrollbar-thin",
        isUserMessage && "text-primary-foreground/90"
      )}>
        <code className={cn(className)}>
          {childrenAsString}
        </code>
      </pre>
    </Card>
  );
}

/**
 * Enhanced markdown renderer with context-aware styling
 * Provides variant options for different message types
 * Supports different content density settings
 */
export function MarkdownRenderer({ 
  content, 
  variant = 'default',
  density = 'normal',
  className 
}: MarkdownRendererProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  
  // Handle copy to clipboard with visual feedback
  const copyToClipboard = useCallback((text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }, []);

  // Determine if content contains extended text like an article/essay
  const isExtendedContent = content.length > 250 && 
                            (content.includes('# ') || content.includes('## ')) &&
                            variant === 'assistant';

  // Adjust density based on content length for AI messages with extended content
  const effectiveDensity = isExtendedContent ? 'spacious' : density;

  // Define custom components for markdown rendering
  const markdownComponents: Components = {
    // Paragraphs with density-aware spacing
    p: ({ children }) => (
      <p className={cn(
        effectiveDensity === 'compact' ? "my-1.5" : 
        effectiveDensity === 'spacious' ? "my-4" : "my-2.5",
        isExtendedContent && "leading-7",
        "font-medium"
      )}>
        {children}
      </p>
    ),
    
    // Headings with proper hierarchy and spacing
    h1: ({ children }) => (
      <h1 className={cn(
        "text-2xl font-semibold tracking-tight",
        effectiveDensity === 'compact' ? "mt-3 mb-2" : 
        effectiveDensity === 'spacious' ? "mt-6 mb-3" : "mt-4 mb-2",
        isExtendedContent && "text-foreground/90"
      )}>
        {children}
      </h1>
    ),
    
    h2: ({ children }) => (
      <h2 className={cn(
        "text-xl font-medium",
        effectiveDensity === 'compact' ? "mt-3 mb-1.5" : 
        effectiveDensity === 'spacious' ? "mt-5 mb-2.5" : "mt-4 mb-2",
        isExtendedContent && "text-foreground/90"
      )}>
        {children}
      </h2>
    ),
    
    h3: ({ children }) => (
      <h3 className={cn(
        "text-lg font-medium",
        effectiveDensity === 'compact' ? "mt-2.5 mb-1" : 
        effectiveDensity === 'spacious' ? "mt-4 mb-2" : "mt-3 mb-1.5",
        isExtendedContent && "text-foreground/90"
      )}>
        {children}
      </h3>
    ),
    
    h4: ({ children }) => (
      <h4 className={cn(
        "text-base font-medium",
        effectiveDensity === 'compact' ? "mt-2 mb-1" : 
        effectiveDensity === 'spacious' ? "mt-3 mb-1.5" : "mt-2.5 mb-1",
        isExtendedContent && "text-foreground/90"
      )}>
        {children}
      </h4>
    ),
    
    // Lists with proper spacing and bullets
    ul: ({ children }) => (
      <ul className={cn(
        "list-disc pl-6",
        effectiveDensity === 'compact' ? "my-1.5" : 
        effectiveDensity === 'spacious' ? "my-4 pl-8" : "my-2.5",
        isExtendedContent && "pl-8",
        "font-medium"
      )}>
        {children}
      </ul>
    ),
    
    ol: ({ children }) => (
      <ol className={cn(
        "list-decimal pl-6",
        effectiveDensity === 'compact' ? "my-1.5" : 
        effectiveDensity === 'spacious' ? "my-4 pl-8" : "my-2.5",
        isExtendedContent && "pl-8",
        "font-medium"
      )}>
        {children}
      </ol>
    ),
    
    li: ({ children }) => (
      <li className={cn(
        effectiveDensity === 'compact' ? "mb-1" : 
        effectiveDensity === 'spacious' ? "mb-2.5" : "mb-1.5",
        variant === 'user' && "text-primary-foreground",
        isExtendedContent && "mb-2 leading-7",
        "font-medium"
      )}>
        {children}
      </li>
    ),
    
    // Handle both code blocks and inline code
    code: ({ className, children, node, ...props }: React.ComponentPropsWithRef<'code'> & {
      node?: {
        tagName?: string;
        position?: {
          start: { line: number };
          end: { line: number };
        };
      };
    }) => {
      const match = /language-(\w+)/.exec(className || '');
      const isCodeBlock = node?.tagName === 'code' && 
                          node?.position?.start.line !== node?.position?.end.line;
      
      // Initialize counter if needed
      if (!MarkdownRenderer.codeBlockIndex) {
        MarkdownRenderer.codeBlockIndex = 0;
      }
      
      if (isCodeBlock && match) {
        const index = MarkdownRenderer.codeBlockIndex++;
        return (
          <CodeBlock
            className={className}
            language={match[1]}
            codeBlockIndex={index}
            onCopy={copyToClipboard}
            isCopied={copiedIndex === index}
            variant={variant}
          >
            {children}
          </CodeBlock>
        );
      }
      
      // Inline code styling with variant support
      return (
        <code className={cn(
          "px-1.5 py-0.5 rounded font-mono text-sm",
          variant === 'user' 
            ? "bg-primary/40 text-primary-foreground/90" 
            : "bg-muted/50 text-foreground/90",
          className
        )} {...props}>
          {children}
        </code>
      );
    },
    
    // Blockquote with left border accent
    blockquote: ({ children }) => (
      <blockquote className={cn(
        "not-prose border-l-4 pl-4 py-1 italic",
        effectiveDensity === 'compact' ? "my-2" : 
        effectiveDensity === 'spacious' ? "my-4 py-2" : "my-3",
        variant === 'user' 
          ? "border-primary/40 text-primary-foreground/90" 
          : "border-accent hover:border-accent/80",
        GLASS.light,
        "transition-all",
        ANIMATION.duration.fast
      )}>
        {children}
      </blockquote>
    ),
    
    // Links with hover effect
    a: ({ children, href, ...props }) => (
      <a 
        className={cn(
          "underline underline-offset-2 transition-colors",
          variant === 'user' 
            ? "text-primary-foreground hover:text-primary-foreground/80" 
            : "text-primary hover:text-primary/80",
          ANIMATION.duration.fast
        )}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        {...props} 
      >
        {children}
      </a>
    ),
    
    // Tables with overflow handling
    table: ({ children }) => (
      <div className={cn(
        "overflow-x-auto",
        effectiveDensity === 'compact' ? "my-2" : 
        effectiveDensity === 'spacious' ? "my-5" : "my-3",
        "rounded-lg shadow-sm"
      )}>
        <table className="border-collapse w-full">
          {children}
        </table>
      </div>
    ),
    
    // Table headers with rounded corners
    th: ({ children }) => (
      <th className={cn(
        "px-3 py-2 text-left font-medium",
        variant === 'user' 
          ? "bg-primary/30 text-primary-foreground" 
          : "bg-muted/50",
        "first:rounded-tl-lg last:rounded-tr-lg"
      )}>
        {children}
      </th>
    ),
    
    // Table cells with borders
    td: ({ children }) => (
      <td className={cn(
        "px-3 py-2",
        variant === 'user' 
          ? "border border-primary/30 text-primary-foreground" 
          : "border border-border/50"
      )}>
        {children}
      </td>
    ),
    
    // Images with proper sizing and rounded corners
    img: ({ src, alt }) => {
      if (!src) return null;
      
      try {
        // Validate and normalize the URL
        const imageUrl = String(src);
        
        return (
          <Image 
            src={imageUrl}
            alt={alt ? String(alt) : ''}
            className={cn(
              "max-w-full h-auto rounded-lg",
              effectiveDensity === 'compact' ? "my-2" : 
              effectiveDensity === 'spacious' ? "my-4" : "my-3"
            )}
            style={{ objectFit: 'contain' }}
            width={0}
            height={0}
            sizes="100vw"
            quality={80}
            unoptimized
          />
        );
      } catch (error) {
        console.error("Failed to render image:", error);
        return null;
      }
    },
    
    // Horizontal rule
    hr: () => (
      <hr className={cn(
        "border-t",
        variant === 'user' ? "border-primary/30" : "border-border",
        effectiveDensity === 'compact' ? "my-3" : 
        effectiveDensity === 'spacious' ? "my-6" : "my-4"
      )} />
    )
  };

  // Reset code block counter before each render
  MarkdownRenderer.codeBlockIndex = 0;

  return (
    <div 
      className={cn(
        "markdown-renderer prose prose-sm dark:prose-invert max-w-none break-words",
        // Set minimum base line height to ensure consistent spacing
        isExtendedContent ? "leading-relaxed" : "leading-normal",
        // Ensure first and last elements have no margin
        "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        // Set font size based on variant
        variant === 'user' && "text-sm",
        // Apply variant-specific classes
        variant === 'assistant' && "text-foreground",
        // Apply extended content classes
        isExtendedContent && "prose-headings:text-foreground/90 text-foreground/80 prose-strong:text-foreground/90",
        // Apply font-medium to enhance readability
        "font-medium",
        className
      )}
      data-variant={variant}
      data-density={effectiveDensity}
      data-extended={isExtendedContent ? "true" : "false"}
    >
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

// Static counter to track code blocks across renders
MarkdownRenderer.codeBlockIndex = 0; 
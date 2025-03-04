// app/chat/_components/ui/MarkdownRenderer.tsx
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { cn } from "@/lib/utils";
import { GLASS, MARKDOWN, ANIMATION } from "../constants";
import { Copy } from 'lucide-react';
import { useState, useCallback } from 'react';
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
 * Renders a code block with syntax highlighting and copy functionality
 */
function CodeBlock({ 
  className, 
  children, 
  language, 
  codeBlockIndex, 
  onCopy, 
  isCopied 
}: { 
  className?: string; 
  children: string; 
  language: string;
  codeBlockIndex: number;
  onCopy: (text: string, index: number) => void;
  isCopied: boolean;
}) {
  const childrenAsString = String(children).replace(/\n$/, '');
  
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
          {language}
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-6 w-6 text-muted-foreground hover:text-foreground"
          onClick={() => onCopy(childrenAsString, codeBlockIndex)}
          aria-label={`Copy code ${language}`}
        >
          <Copy size={14} className={isCopied ? "text-primary" : ""} />
        </Button>
      </div>
      <pre className="overflow-x-auto p-4 pt-10 rounded-lg text-sm scrollbar-thin">
        <code className={cn(className)}>
          {children}
        </code>
      </pre>
    </div>
  );
}

/**
 * Renders markdown content with syntax highlighting and GitHub-flavored markdown
 * Features custom styling that maintains glass morphism design
 * Enhanced with copy functionality and improved code block styling
 */
export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  
  // Handle copy to clipboard
  const copyToClipboard = useCallback((text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }, []);

  // Create markdown components object
  const markdownComponents: Components = {
    // Custom paragraph styling with no margin
    p: ({ children }) => <p className="my-1.5">{children}</p>,
    
    // Code block and inline code rendering
    code: ({ className, children, node, ...props }: any) => {
      const match = /language-(\w+)/.exec(className || '');
      // Determine if this is a code block or inline code
      const isCodeBlock = node?.tagName === 'code' && 
                          node?.position?.start.line !== node?.position?.end.line;
      
      // Static counter for code blocks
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
          >
            {String(children).replace(/\n$/, '')}
          </CodeBlock>
        );
      }
      
      // Inline code
      return (
        <code className={cn(MARKDOWN.inlineCode, className)} {...props}>
          {children}
        </code>
      );
    },
    
    // Custom blockquote styling
    blockquote: ({ children }) => (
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
    ),
    
    // Custom link styling
    a: (props) => (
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
    ),
    
    // Table styling
    table: ({ children }) => (
      <div className="overflow-x-auto my-4 rounded-lg shadow-sm">
        <table className="border-collapse w-full">
          {children}
        </table>
      </div>
    ),
    
    // Table header styling
    th: ({ children }) => (
      <th className={cn(
        "bg-muted/50 px-4 py-2 text-left font-medium",
        "first:rounded-tl-lg last:rounded-tr-lg"
      )}>
        {children}
      </th>
    ),
    
    // Table cell styling
    td: ({ children }) => (
      <td className="border border-border/50 px-4 py-2">
        {children}
      </td>
    )
  };

  // Reset code block counter before rendering
  MarkdownRenderer.codeBlockIndex = 0;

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

// Static property to track code block indices
MarkdownRenderer.codeBlockIndex = 0; 
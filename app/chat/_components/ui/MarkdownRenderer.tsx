// app/chat/_components/ui/MarkdownRenderer.tsx
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { cn } from "@/lib/utils";
import { GLASS, MARKDOWN } from "../constants";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * Renders markdown content with syntax highlighting and GitHub-flavored markdown
 * Features custom styling that maintains glass morphism design
 */
export function MarkdownRenderer({ content, className }: MarkdownRendererProps) {
  return (
    <div className={cn("prose prose-sm dark:prose-invert max-w-none break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, rehypeSanitize, rehypeHighlight]}
        components={{
          // Custom paragraph styling with no margin
          p({ children }) {
            return <p className="my-1.5">{children}</p>;
          },
          // Override default components for custom styling
          code({ className, children, node, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            // Check if this is a code block (not inline)
            const isCodeBlock = node?.tagName === 'code' && 
                               node?.position?.start.line !== node?.position?.end.line;
            
            return isCodeBlock && match ? (
              <div className={cn("not-prose relative my-4", GLASS.medium)}>
                <div className="absolute top-2 right-2 text-xs text-muted-foreground font-mono px-2 py-1 rounded bg-muted/50">
                  {match[1]}
                </div>
                <pre className="overflow-x-auto p-4 rounded-lg text-sm">
                  <code className={cn(className)} {...props}>
                    {children}
                  </code>
                </pre>
              </div>
            ) : (
              <code className={cn(MARKDOWN.inlineCode, className)} {...props}>
                {children}
              </code>
            );
          },
          // Custom blockquote styling
          blockquote({ children }) {
            return (
              <blockquote className={cn("not-prose", MARKDOWN.blockquote, GLASS.light)}>
                {children}
              </blockquote>
            );
          },
          // Custom link styling
          a(props) {
            return (
              <a 
                className={MARKDOWN.link}
                target="_blank"
                rel="noopener noreferrer"
                {...props} 
              />
            );
          },
          // Ensure tables get proper styling
          table({ children }) {
            return (
              <div className="overflow-x-auto my-4">
                <table className="border-collapse w-full">
                  {children}
                </table>
              </div>
            );
          },
          // Custom styling for table headers
          th({ children }) {
            return (
              <th className="bg-muted/50 px-4 py-2 text-left font-medium">
                {children}
              </th>
            );
          },
          // Custom styling for table cells
          td({ children }) {
            return (
              <td className="border border-border/50 px-4 py-2">
                {children}
              </td>
            );
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
} 
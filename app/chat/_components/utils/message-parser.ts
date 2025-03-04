export interface Source {
  number: number;
  url: string;
  title?: string | undefined;
}

export interface ParsedMessage {
  content: string;
  sources: Source[];
}

/**
 * Parses a message content string to extract source citations
 * and clean the content of source tags.
 */
export function parseMessage(content: string): ParsedMessage {
  if (!content) {
    return { content: "", sources: [] };
  }

  let sources: Source[] = [];
  let cleanedContent = content;

  try {
    // Extract content between <sources> tags
    const sourcesRegex = /<sources>([\s\S]*?)<\/sources>/g;
    
    // Extract sources if present
    const sourcesMatch = sourcesRegex.exec(content);
    if (sourcesMatch) {
      const sourcesContent = sourcesMatch[1];
      sources = sourcesContent
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.startsWith('-'))
        .map((line, index) => {
          const content = line.substring(1).trim();
          const urlMatch = content.match(/(https?:\/\/[^\s]+)(?:\s+(.*))?/);
          
          return {
            number: index + 1,
            url: urlMatch ? urlMatch[1] : content,
            ...(urlMatch && urlMatch[2] ? { title: urlMatch[2].trim() } : {})
          };
        });
      
      // Remove sources section from content
      cleanedContent = content.replace(sourcesRegex, '').trim();
    }

    return { content: cleanedContent, sources };
  } catch (error) {
    console.error('Error parsing message:', error);
    try {
      // Even in error case, try to remove sources tag
      const sourcesRegex = /<sources>[\s\S]*?<\/sources>/g;
      const cleanedContent = content.replace(sourcesRegex, '').trim();
      return { content: cleanedContent, sources: [] };
    } catch {
      // If that fails too, just return original content
      return { content: content.trim(), sources: [] };
    }
  }
}

/**
 * Further cleans the content by removing citation references like [1], [2]
 */
export function cleanSourceReferences(content: string): string {
  // Handle numbered references like [1], [2] at the end of sentences
  return content
    .replace(/\s*\[\d+\](?:,\s*\[\d+\])*\s*(?=\.|$)/g, '.') // Remove citation numbers
    .trim();
} 
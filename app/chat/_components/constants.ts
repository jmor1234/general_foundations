// app/chat/_components/constants.ts
/**
 * Shared constants for the chat interface
 * Centralizes styling values for consistency
 */

// Glass morphism style presets
export const GLASS = {
  light: "backdrop-blur-sm bg-background/30 border-accent/10 border",
  medium: "backdrop-blur-md bg-card/50 border-accent/20 border shadow-sm",
  heavy: "backdrop-blur-xl bg-background/70 border-border/50 border shadow-md",
  glow: "bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-full blur-xl opacity-80"
};

// Avatar style presets
export const AVATAR = {
  user: "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground border-primary/30",
  bot: "bg-gradient-to-br from-accent/60 to-accent/40 border-accent/20"
};

// Message bubble style presets
export const MESSAGE = {
  user: "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground rounded-tr-none border-primary/30",
  bot: "bg-gradient-to-br from-accent/30 to-accent/10 rounded-tl-none border-accent/10"
};

// Markdown specific style presets
export const MARKDOWN = {
  codeBlock: "bg-muted/30 rounded-lg p-4 overflow-x-auto font-mono text-sm",
  inlineCode: "bg-muted/50 px-1.5 py-0.5 rounded text-foreground/90 font-mono text-sm",
  blockquote: "border-l-4 border-accent pl-4 py-1 italic",
  link: "text-primary underline underline-offset-2 hover:text-primary/80 transition-colors",
};

// Animation timing constants
export const ANIMATION = {
  duration: {
    fast: "duration-300",
    medium: "duration-500",
    slow: "duration-700"
  },
  delay: {
    staggered: (index: number) => `${index * 50}ms`
  }
}; 
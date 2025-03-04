// app/chat/_components/constants.ts
/**
 * Shared constants for the chat interface
 * Centralizes styling values for consistency
 */

type GlassStyle = {
  light: string;
  medium: string;
  heavy: string;
  glow: string;
};

type StylePreset = {
  user: string;
  bot: string;
};

type MarkdownStyle = {
  codeBlock: string;
  inlineCode: string;
  blockquote: string;
  link: string;
};

type AnimationConfig = {
  duration: {
    fast: string;
    medium: string;
    slow: string;
  };
  delay: {
    staggered: (index: number) => string;
  }
};

// Glass morphism style presets
export const GLASS: GlassStyle = {
  light: "backdrop-blur-sm bg-background/30 border-accent/10 border",
  medium: "backdrop-blur-md bg-card/50 border-accent/20 border shadow-sm",
  heavy: "backdrop-blur-xl bg-background/30 shadow-none",
  glow: "bg-gradient-to-r from-primary/5 via-accent/5 to-primary/5 rounded-full blur-xl opacity-80"
};

// Component-specific style presets
export const STYLES = {
  // Avatar style presets
  AVATAR: {
    user: "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground border-primary/30",
    bot: "bg-gradient-to-br from-accent/60 to-accent/40 border-accent/20"
  } as StylePreset,

  // Message bubble style presets
  MESSAGE: {
    user: "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground rounded-tr-none border-primary/30",
    bot: "bg-gradient-to-br from-accent/30 to-accent/10 rounded-tl-none border-accent/10"
  } as StylePreset
};

// For backward compatibility
export const AVATAR = STYLES.AVATAR;
export const MESSAGE = STYLES.MESSAGE;

// Markdown specific style presets
export const MARKDOWN: MarkdownStyle = {
  codeBlock: "bg-muted/30 rounded-lg p-4 overflow-x-auto font-mono text-sm",
  inlineCode: "bg-muted/50 px-1.5 py-0.5 rounded text-foreground/90 font-mono text-sm",
  blockquote: "border-l-4 border-accent pl-4 py-1 italic",
  link: "text-primary underline underline-offset-2 hover:text-primary/80 transition-colors",
};

// Animation timing constants
export const ANIMATION: AnimationConfig = {
  duration: {
    fast: "duration-300",
    medium: "duration-500",
    slow: "duration-700"
  },
  delay: {
    staggered: (index: number) => `${index * 50}ms`
  }
}; 
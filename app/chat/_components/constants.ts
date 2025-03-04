// app/chat/_components/constants.ts
/**
 * Shared styling constants for the chat interface
 * These values ensure consistent styling throughout all components
 */

/**
 * Glass morphism effect variants with different intensities
 */
type GlassStyle = {
  light: string;   // Minimal blur with transparency
  medium: string;  // Moderate blur with border
  heavy: string;   // Maximum blur for backgrounds
  glow: string;    // Decorative glow effect
};

/**
 * Style variants for user vs. bot elements
 */
type StylePreset = {
  user: string;  // User message/avatar styling
  bot: string;   // Bot message/avatar styling
};

/**
 * Style presets for different markdown elements
 */
type MarkdownStyle = {
  codeBlock: string;   // Code block containers
  inlineCode: string;  // Inline code elements
  blockquote: string;  // Quote blocks
  link: string;        // Hyperlinks
};

/**
 * Animation timing and delay configurations
 */
type AnimationConfig = {
  duration: {
    fast: string;    // Quick transitions (300ms)
    medium: string;  // Standard transitions (500ms)
    slow: string;    // Slow transitions (700ms)
  };
  delay: {
    staggered: (index: number) => string;  // Sequential delays based on index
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
  // Avatar styling presets
  AVATAR: {
    user: "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground border-primary/30",
    bot: "bg-gradient-to-br from-accent/60 to-accent/40 border-accent/20"
  } as StylePreset,

  // Message bubble styling presets
  MESSAGE: {
    user: "bg-gradient-to-br from-primary/90 to-primary/70 text-primary-foreground rounded-tr-none border-primary/30",
    bot: "bg-gradient-to-br from-accent/30 to-accent/10 rounded-tl-none border-accent/10"
  } as StylePreset
};

// Legacy exports for backward compatibility
export const AVATAR = STYLES.AVATAR;
export const MESSAGE = STYLES.MESSAGE;

// Markdown element styling presets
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
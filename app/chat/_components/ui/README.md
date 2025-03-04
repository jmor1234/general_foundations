# Markdown Rendering System

This folder contains components for rendering Markdown content in the chat interface, with special attention to maintaining a consistent, clean, and visually appealing presentation.

## Components

### MarkdownRenderer

The core component for rendering Markdown content with advanced features:

- **Context-aware styling**: Different styles for user messages vs AI messages
- **Content density options**: Compact, normal, and spacious layouts
- **Enhanced code blocks**: Syntax highlighting and copy functionality
- **Optimized typography**: Consistent spacing and readability
- **Extended content detection**: Special handling for long-form content like articles and essays

## Usage

```tsx
import { MarkdownRenderer } from "../ui/MarkdownRenderer";

// Basic usage
<MarkdownRenderer content={markdownString} />

// Context-aware styling for user messages
<MarkdownRenderer 
  content={markdownString}
  variant="user"
  density="compact"
/>

// Context-aware styling for AI messages
<MarkdownRenderer 
  content={markdownString}
  variant="assistant"
  density="normal"
/>

// Extended content is detected automatically
// The component will adjust spacing and typography for better readability
<MarkdownRenderer 
  content={longFormContent} // Essays, articles, or documentation
  variant="assistant"
/>
```

## Features

### Variants

- **default**: Standard styling
- **user**: Optimized for user messages (primary color scheme)
- **assistant**: Optimized for AI responses (accent color scheme)

### Density Options

- **compact**: Minimal margins, ideal for chat bubbles
- **normal**: Balanced spacing for general content
- **spacious**: Generous spacing for detailed content

### Extended Content Detection

The component automatically detects extended content (like essays or articles) based on:

- Content length (> 250 characters)
- Presence of markdown headings (# or ##)
- Message type (assistant only)

When extended content is detected, the component:

- Increases spacing between elements
- Improves typography for better readability
- Enhances visual hierarchy with better heading styles
- Adds subtle dividers between sections
- Improves list styling and indentation

### Enhanced Elements

- **Code blocks**: Syntax highlighting, language labels, and copy functionality
- **Lists**: Proper indentation and bullets
- **Tables**: Responsive design with proper overflow handling
- **Blockquotes**: Styled with accent borders
- **Links**: Proper styling with hover effects

## CSS Variables

The system uses CSS variables for customization, defined in `app/styles/markdown.css`:

```css
.markdown-renderer {
  --md-text-base-size: 1rem;
  --md-spacing-block: 1rem;
  --md-spacing-inline: 0;
  --md-heading-weight: 500;
  --md-text-weight: 400;
  --md-list-indent: 1.5rem;
  --md-block-radius: 0.5rem;
  --md-line-height: 1.6;
}
```

These variables are automatically adjusted based on the variant, density props, and content type.

## Message Bubble Integration

The `MessageBubble` component:

- Uses different styling for standard vs extended content
- Adjusts bubble width and padding for better readability
- Centers extended content for improved focus
- Adds a subtle header with the AI avatar for extended content

## Design Principles

This implementation follows the frontend UI/UX goals:

1. **Minimalistic, clean, and efficient**: Removes unnecessary complexity
2. **Warm, inviting, and soft**: Uses appropriate spacing and typography
3. **Smooth, fluid experience**: Includes subtle transitions and animations
4. **Modern and sleek aesthetic**: Incorporates glass-like styling
5. **Free from clutter**: Maintains clear hierarchy and readability 
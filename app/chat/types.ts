// app/chat/types.ts
export interface ReasoningDetail {
  type: 'text' | 'redacted';
  text?: string;
  data?: string;
  signature?: string;
}

export interface ReasoningPart {
  type: 'reasoning';
  reasoning: string;
  details: ReasoningDetail[];
}

export interface TextPart {
  type: 'text';
  text: string;
}

export type MessagePart = TextPart | ReasoningPart;

export interface ExtendedMessage {
  id: string;
  role: string;
  content: string;
  parts?: MessagePart[];
} 
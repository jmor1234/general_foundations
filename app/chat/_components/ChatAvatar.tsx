// app/chat/_components/ChatAvatar.tsx
import { cn } from "@/lib/utils";
import { AVATAR } from "./constants";
import { Bot, User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface ChatAvatarProps {
  role: string;
  className?: string;
  iconSize?: number;
}

/**
 * Specialized avatar component for chat participants
 * Features different styling for user vs AI
 */
export function ChatAvatar({ role, className, iconSize = 18 }: ChatAvatarProps) {
  const isUser = role === "user";
  
  return (
    <Avatar 
      className={cn(
        "w-10 h-10 shadow-md border flex items-center justify-center",
        isUser ? AVATAR.user : AVATAR.bot,
        className
      )}
    >
      <AvatarFallback className="flex items-center justify-center bg-transparent">
        {isUser ? <User size={iconSize} /> : <Bot size={iconSize} />}
      </AvatarFallback>
    </Avatar>
  );
} 
"use client";

import Link from "next/link";
import { ModeToggle } from "./mode-toggle";
import { cn } from "@/lib/utils";
import { Bot, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  className?: string;
}

export function Header({ className }: HeaderProps) {
  return (
    <header className={cn(
      "border-b bg-background/60 backdrop-blur-sm sticky top-0 z-10",
      className
    )}>
      <div className="container mx-auto flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Link href="/" className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            <span className="font-semibold text-sm sm:text-base">AI Chat Assistant</span>
          </Link>
        </div>
        <nav className="flex items-center gap-2 sm:gap-4">
          <Button variant="ghost" size="sm" className="text-sm h-8 px-2 sm:px-3" asChild>
            <Link href="/chat" className="flex items-center gap-1 sm:gap-2">
              <MessageSquare className="h-4 w-4" />
              <span>Chat</span>
            </Link>
          </Button>
          <ModeToggle />
        </nav>
      </div>
    </header>
  );
}

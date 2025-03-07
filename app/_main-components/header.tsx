"use client";

import Link from "next/link";
import Image from "next/image";
import { ModeToggle } from "./mode-toggle";
import { cn } from "@/lib/utils";
import { Bot, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  className?: string;
}

/**
 * Application header with glass morphism styling
 * Consistent with the chat interface design language
 */
export function Header({ className }: HeaderProps) {
  // Glass morphism constants for consistency with chat interface
  const GLASS = {
    header: "backdrop-blur-xl bg-background/70 border-border/50",
    logo: "backdrop-blur-md bg-primary/10",
    nav: "hover:bg-accent/10 hover:text-accent-foreground",
  };
  
  // Animation constants
  const ANIMATION = {
    hover: "transition-all duration-300",
    glow: "absolute left-4 top-1/2 -translate-y-1/2 w-40 h-8 bg-primary/5 rounded-full blur-lg -z-10",
  };

  return (
    <header className={cn(
      `border-b ${GLASS.header} sticky top-0 z-50`,
      className
    )}>
      <div className="container mx-auto flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8 relative">
        {/* Subtle glow behind logo */}
        <div className={ANIMATION.glow}></div>
        
        <div className="flex items-center gap-2">
          <Link href="/" className={`flex items-center gap-2 ${ANIMATION.hover} hover:opacity-80`}>
            <div className={`rounded-full ${GLASS.logo} p-1.5`}>
              <Image 
                src="/vercel.svg" 
                alt="Vercel logo"
                width={20}
                height={20}
                className="invert dark:invert-0"
              />
            </div>
            <span className="font-medium text-sm sm:text-base">Claude 3.7 with thinking and contextual Exa Search</span>
          </Link>
        </div>
        <nav className="flex items-center gap-2 sm:gap-4">
          <Button 
            variant="ghost" 
            size="sm" 
            className={`text-sm h-8 px-2 sm:px-4 rounded-full ${ANIMATION.hover} ${GLASS.nav}`} 
            asChild
          >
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

"use client";

import { Logo } from "./Logo";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-bg/80 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <a href="#top" aria-label="Employee X home">
          <Logo />
        </a>
        <nav className="hidden items-center gap-8 md:flex">
          <a
            href="#team"
            className="text-sm text-muted hover:text-white transition-colors"
          >
            The Team
          </a>
          <a
            href="#team"
            className="text-sm text-muted hover:text-white transition-colors"
          >
            Pricing
          </a>
          <a
            href="#faq"
            className="text-sm text-muted hover:text-white transition-colors"
          >
            FAQ
          </a>
          <a href="#team" className="btn-primary text-sm">
            Get Started
          </a>
        </nav>
        <a href="#team" className="btn-primary text-sm md:hidden">
          Get Started
        </a>
      </div>
    </header>
  );
}

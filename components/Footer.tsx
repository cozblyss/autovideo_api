import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="py-14">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-muted">
            Your AI Workforce. Built for Construction.
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm text-muted md:items-end">
          <a
            className="hover:text-white transition-colors"
            href="mailto:hello@employeex.ai"
          >
            hello@employeex.ai
          </a>
          <a
            className="hover:text-white transition-colors"
            href="/upgrade"
          >
            Upgrade an existing order
          </a>
          <p className="text-xs">© 2025 Employee X. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

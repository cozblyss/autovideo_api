"use client";

import { useState } from "react";
import { Reveal } from "./Reveal";

const FAQS = [
  {
    q: "Do I need technical experience to set up Employee X?",
    a: "No. Every package includes a step-by-step Setup Quickstart that walks you through everything from zero to live in a single session. If you get stuck, your Technical Support Agent handles most issues. For initial setup, a phone number is included in your confirmation email.",
  },
  {
    q: "What platforms do I need to run Employee X?",
    a: "Employee X agents run inside Claude Cowork — Anthropic's desktop agentic tool — which is available on Mac and Windows. Some agents also use Bland AI or Vapi for voice functionality. Full platform requirements are listed in the Setup Quickstart included with your purchase.",
  },
  {
    q: "Does this work outside the United States?",
    a: "Yes. Every package includes a Market Adaptation Guide that walks you through configuring Employee X for any geography — any country, any state or province, any construction market. The methodology is universal. The sources are adapted to your market.",
  },
  {
    q: "What is the Technical Support Agent?",
    a: "Every purchase includes a pre-configured AI support agent that knows the entire Employee X system. When something needs adjusting, tweaking, or fixing — ask it. It diagnoses issues, rewrites prompt sections, guides you through adding new verticals, and handles most support questions without any human involvement.",
  },
  {
    q: "Can I upgrade later?",
    a: "Yes. Upgrade anytime by paying the difference only. If you purchased Scout at $499 and want Outreach, you pay $500 — not $999. Visit the upgrade page or use the link in your confirmation email.",
  },
  {
    q: "What is the refund policy?",
    a: "30-day money-back guarantee. If Employee X does not find qualified leads in your market within 30 days of setup, email hello@employeex.ai for a full refund.",
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  return (
    <section id="faq" className="border-b border-border/60 py-20 md:py-28">
      <div className="mx-auto max-w-3xl px-6">
        <Reveal>
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-accent">
            FAQ
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
            Answers, before you ask.
          </h2>
        </Reveal>

        <div className="mt-10 space-y-3">
          {FAQS.map((item, i) => {
            const open = i === openIndex;
            return (
              <Reveal key={item.q} delay={i * 60}>
                <div className="card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(open ? null : i)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-medium text-white hover:bg-white/[0.02]"
                  >
                    <span>{item.q}</span>
                    <span
                      aria-hidden
                      className={`shrink-0 text-muted transition-transform ${open ? "rotate-180 text-accent" : ""}`}
                    >
                      ▾
                    </span>
                  </button>
                  {open ? (
                    <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

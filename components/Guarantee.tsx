import { Reveal } from "./Reveal";

export function Guarantee() {
  return (
    <section className="border-b border-border/60 py-20 md:py-28">
      <div className="mx-auto max-w-4xl px-6 text-center">
        <Reveal>
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-amber">
            The terms
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="text-balance text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            30-Day Money-Back Guarantee
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-muted">
            Set up your Employee X agent, run it for 30 days, and if it does
            not find a single qualified lead in your market — email us and we
            will refund you in full. No questions asked. We offer this because
            we have never seen it fail.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

import { Reveal } from "./Reveal";

export function Hero() {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-border/60"
    >
      <div className="grid-bg absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-5xl px-6 pb-24 pt-24 sm:pt-32 md:pb-32 md:pt-40">
        <Reveal>
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" />
            AI workforce for construction
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h1 className="text-balance text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
            Your AI Workforce.
            <br />
            <span className="text-accent">Built for Construction.</span>
          </h1>
        </Reveal>
        <Reveal delay={160}>
          <p className="mt-8 max-w-3xl text-pretty text-lg leading-relaxed text-muted md:text-xl">
            There are platforms that contractors have relied on for decades to
            find project leads. By the time a project appears on those
            platforms, the shortlist is already forming, the links are often
            broken, and hundreds of competitors saw the same listing this
            morning. Employee X finds projects before they go public — then
            handles the outreach, the networking, and the reputation building.
            Autonomously.
          </p>
        </Reveal>
        <Reveal delay={240}>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a href="#team" className="btn-primary text-base">
              Meet The Team
            </a>
            <a href="#solution" className="btn-secondary text-base">
              How it works
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

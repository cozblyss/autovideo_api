import { Reveal } from "./Reveal";

export function Solution() {
  return (
    <section
      id="solution"
      className="relative border-b border-border/60 py-20 md:py-28"
    >
      <div className="mx-auto max-w-5xl px-6">
        <Reveal>
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-accent">
            The new way
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="text-balance text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            Employee X finds the project before the platform does.
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="mt-6 max-w-3xl text-pretty text-lg leading-relaxed text-muted">
            Every Employee X agent monitors early-stage signals — permits,
            license applications, regulatory filings, lease signings, and
            industry announcements — that appear weeks or months before a
            project becomes a public bid. By the time it hits the old
            platforms, you've already made contact.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-4">
          {[
            { label: "Permits", desc: "Building & demolition filings" },
            { label: "Licenses", desc: "New trade & GC applications" },
            { label: "Filings", desc: "Regulatory & zoning notices" },
            { label: "Signals", desc: "Leases & announcements" },
          ].map((s, i) => (
            <Reveal key={s.label} delay={i * 80}>
              <div className="card p-5">
                <p className="text-sm font-medium uppercase tracking-[0.14em] text-accent">
                  {s.label}
                </p>
                <p className="mt-2 text-sm text-muted">{s.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

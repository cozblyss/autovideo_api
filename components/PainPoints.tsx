import { Reveal } from "./Reveal";

const POINTS = [
  {
    title: "Always Late",
    body: "By the time a project hits the old platforms, the GC shortlist is already forming.",
  },
  {
    title: "Broken Links",
    body: "Half the bid documents are missing, expired, or already closed.",
  },
  {
    title: "Everyone Knows",
    body: "The same lead goes to thousands of contractors simultaneously. You're not competing for work — you're competing for a chance to bid.",
  },
];

export function PainPoints() {
  return (
    <section className="border-b border-border/60 py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-amber">
            The old way
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
            Lead aggregators were built for a different era.
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {POINTS.map((p, i) => (
            <Reveal key={p.title} delay={i * 100}>
              <div className="card h-full p-6">
                <p className="text-sm font-medium uppercase tracking-[0.14em] text-amber">
                  {p.title}
                </p>
                <p className="mt-3 text-base leading-relaxed text-white/90">
                  {p.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
